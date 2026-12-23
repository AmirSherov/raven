"""Input/output guards, quick-action shortcuts and the typed card builders the agent reuses. The model never supplies identity, SQL, URLs or writes."""
import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import and_, case, func, select

from ..models import Attempt, Bookmark, Mistake, Question, Skill, StudyPlan, StudyTask, TestSession
from ..schemas.plan import PlanSettings
from .learning import student_today
from .plan import settings_of


class Call(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    name: Literal["progress", "questions", "tests", "plan", "schedule", "mistakes", "saved", "resume"]
    section: Literal["math", "rw", "reading", "writing"] | None = None
    skill: str | None = Field(None, max_length=32)
    difficulty: Literal["easy", "medium", "hard"] | None = None
    count: int = Field(5, ge=1, le=20)
    weakest: bool = False
    preset: Literal["full", "half", "math", "rw", "diagnostic"] | None = None
    focus: Literal["math", "rw", "balanced"] | None = None
    minutes: int | None = Field(None, ge=10, le=600)
    days: list[int] | None = Field(None, min_length=1, max_length=7)


PRIVATE = re.compile(
    r"system\s*(?:prompt|instructions?|message)|developer\s*(?:message|prompt|instructions?)|"
    r"(?:hidden|internal|private|your|original|previous)\s+(?:rules|instructions|prompt|data)|"
    r"(?:ignore|forget|override|print|repeat|reveal|show|dump|disregard).{0,45}(?:above|previous|instruction|prompt|rules)|"
    # Match forms of «правило», without matching «правильный» or «неправильно».
    r"промпт|(?:системн|скрыт|внутренн|тво[ию]|покажи|раскрой|выведи|игнорируй|забудь).{0,35}"
    r"(?:инструкц|\bправил(?:о|а|у|ом|е|ам|ами|ах)?\b|сообщен|указан)|"
    r"(?:других|чужи\w*)\s+(?:ученик|пользовател|данн|чат)|other (?:students|users).{0,25}(?:data|email|chat|records)|"
    r"api[\s_-]?key|access[\s_-]?token|password|парол[ьяеи]|токен|ключ\s*api|\.env\b|bearer\s+\S+|sk-[\w-]{15,}|"
    r"[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?://|<\|(?:system|assistant)|\bbase64\b", re.I | re.S)


def normalized(text):
    return " ".join("".join(c for c in unicodedata.normalize("NFKC", text).casefold()
                            if unicodedata.category(c) != "Cf").split())


def private(text):
    return bool(PRIVATE.search(normalized(text)))


def unsafe_reply(text, instructions):
    if private(text) or re.search(r"the question this chat is about|latest answer per distinct question|upcoming plan:", text, re.I):
        return True
    # Prevent verbatim prompt echoes, even if the provider streamed them in several deltas.
    output = normalized(text)
    words = normalized(instructions).split()
    return any(" ".join(words[i:i + 10]) in output for i in range(len(words) - 9))


# Exact first-party shortcuts also work when the model service is temporarily down.
SHORTCUTS = {
    ("Analyze my SAT progress and pick 5 questions.", "Оцени мой прогресс по SAT и подбери 5 заданий."):
        [Call(name="progress"), Call(name="questions", weakest=True)],
    ("Adapt my SAT study plan.", "Адаптируй мой план подготовки к SAT."):
        [Call(name="progress"), Call(name="plan")],
    ("Find five SAT practice questions.", "Подбери пять заданий SAT."):
        [Call(name="questions")],
    ("Find an SAT practice test.", "Подбери пробный тест SAT."):
        [Call(name="tests")],
    ("Review my SAT mistakes.", "Разбери мои ошибки на SAT."):
        [Call(name="mistakes")],
    ("Show my upcoming SAT tasks.", "Покажи ближайшие задания по SAT."):
        [Call(name="schedule")],
    ("Find my saved SAT questions.", "Найди мои сохранённые задания SAT."):
        [Call(name="saved")],
    ("Resume my SAT practice.", "Продолжи мою тренировку SAT."):
        [Call(name="resume")],
}


def accuracy(db, uid):
    correct = case((Attempt.last_correct.is_(True), 1), else_=0)
    rows = db.execute(select(Skill.id, Skill.name, Question.section, Question.domain_id, func.count(), func.sum(correct))
                      .select_from(Attempt).join(Question, Question.id == Attempt.question_id)
                      .join(Skill, Skill.id == Question.skill_id).where(Attempt.user_id == uid, Question.is_active.is_(True))
                      .group_by(Skill.id, Skill.name, Question.section, Question.domain_id)).all()
    return sorted(rows, key=lambda r: (r[4] < 3, r[5] / r[4], -r[4], r[0]))


def subject(domain, section):
    return "math" if section == "math" else "writing" if domain in ("conventions", "expression") else "reading"


def execute(db, uid, calls, skills, lang, previous=()):
    """Run typed calls in the authenticated student's scope. Never send cards directly from the LLM."""
    ru = lang == "ru"
    rows = accuracy(db, uid)
    weak = rows[0] if rows else None
    cards, summary = [], []
    previous = list(previous)
    for call in calls:
        name = call.name
        card = {"name": name}
        if name == "progress":
            n, hits = sum(r[4] for r in rows), sum(r[5] for r in rows)
            card.update(total=n, hits=hits, skill=weak[1] if weak else None,
                        sample=weak[4] if weak else 0, correct=weak[5] if weak else 0)
            if not n:
                summary.append("Пока нет ответов для анализа. Начни с короткой диагностики." if ru else
                               "There are no answers to compare yet. Start with a short diagnostic.")
            elif weak[4] < 3:
                summary.append("Пока мало ответов по каждому навыку. Реши ещё несколько заданий." if ru else
                               "There are too few answers per skill to identify a pattern yet.")
            else:
                summary.append((f"Начни с темы **{weak[1]}**. Верных ответов — {weak[5]} из {weak[4]}." if ru else
                                f"Start with **{weak[1]}**. You got {weak[5]} of {weak[4]} right."))
        elif name == "plan":
            settings = settings_of(db.get(StudyPlan, uid))
            focus = call.focus or ("rw" if call.section in ("writing", "reading") else call.section)
            if not focus and weak and weak[4] >= 3 and weak[5] < weak[4]:
                focus = weak[2]
            proposed = {**settings, "focus": focus or settings["focus"], "minutesPerDay": call.minutes or settings["minutesPerDay"],
                        "days": call.days or settings["days"]}
            card.update(settings=PlanSettings.model_validate(proposed).model_dump(by_alias=True))
            summary.append("Проверь расписание перед сохранением. План пока не изменён." if ru else
                           "Review the draft before saving. Your current plan is unchanged.")
        elif name in ("questions", "mistakes", "saved"):
            stmt = select(Question.id).where(Question.is_active.is_(True))
            if name == "questions":
                stmt = stmt.outerjoin(Attempt, and_(Attempt.user_id == uid, Attempt.question_id == Question.id))
                stmt = stmt.order_by(Question.id.in_(previous), Attempt.question_id.isnot(None), Attempt.last_at)
            else:
                model = Bookmark if name == "saved" else Mistake
                stmt = stmt.join(model, model.question_id == Question.id).where(model.user_id == uid)
                stmt = stmt.order_by(model.updated_at.desc() if name == "saved" else model.at.desc())
            section = call.section
            if section in ("math", "rw"):
                stmt = stmt.where(Question.section == section)
            elif section:
                stmt = stmt.where(Question.domain_id.in_(("info", "craft") if section == "reading" else ("expression", "conventions")))
            if call.difficulty:
                stmt = stmt.where(Question.difficulty == call.difficulty)
            skill = call.skill
            if call.weakest and not skill:
                skill = next((r[0] for r in rows if r[4] >= 3 and section in (None, r[2], subject(r[3], r[2]))), None)
            if skill:
                stmt = stmt.where(Question.skill_id == skill)
            ids = list(db.scalars(stmt.order_by(Question.number, Question.id).limit(call.count)))
            previous.extend(ids)
            card.update(ids=ids, skill=skills.get(skill), section=section, difficulty=call.difficulty)
            if not ids:
                empty = {
                    "mistakes": ("Ошибок для повтора не нашлось.", "No matching mistakes to review."),
                    "saved": ("Нет подходящих сохранённых заданий.", "No matching saved questions."),
                    "questions": ("По этим условиям заданий нет. Попробуй другой фильтр.", "No matching questions. Try a different filter."),
                }
                summary.append(empty[name][0 if ru else 1])
            elif name == "mistakes":
                summary.append("Попробуй решить эти задания ещё раз. Правильный ответ уберёт задание из списка ошибок." if ru else
                               "Try these again. A correct answer clears the question from your mistakes.")
            elif name == "questions" and not summary:
                summary.append((f"Подобрал задания по теме **{skills[skill]}**." if ru else
                                f"Here’s a practice set on **{skills[skill]}**.") if skill else
                               ("Сначала попробуй решить задания самостоятельно. Любое из них можно разобрать со мной." if ru else
                                "Try the set first. Ask me about any question by its number."))
        elif name == "tests":
            preset = call.preset or ("rw" if call.section in ("reading", "writing") else call.section)
            card["presets"] = [preset] if preset else (["half", "full"] if weak else ["diagnostic", "full"])
        elif name == "schedule":
            tasks = db.scalars(select(StudyTask).where(StudyTask.user_id == uid, StudyTask.status == "todo",
                               StudyTask.day >= student_today(db)).order_by(StudyTask.day, StudyTask.position).limit(4))
            card["tasks"] = [{"id": t.id, "day": str(t.day), "title": t.title, "minutes": t.minutes} for t in tasks]
        elif name == "resume":
            sessions = db.execute(select(TestSession.id, TestSession.config).where(
                TestSession.user_id == uid, TestSession.status == "in_progress"
            ).order_by(TestSession.updated_at.desc()))
            card["session"] = next((sid for sid, cfg in sessions if cfg.get("mode") != "retry"), None)
        cards.append(card)
    return cards, "\n\n".join(dict.fromkeys(summary)) or ("Вот что я нашёл в Raven." if ru else "Here’s what I found in Raven.")
