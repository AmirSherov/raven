"""Adaptive study plan.

Given the student's availability (study weekdays, minutes per day, intensity, test cadence, focus) and what the
database knows about them (accuracy per skill, open mistakes, exam date), lay out dated tasks until the exam:

* skill sets — the weakest skills first, at a difficulty one notch above what the student handles;
* mistake reviews — every other study day while open mistakes pile up;
* practice tests — on the chosen cadence, plus a final full test about a week before the exam;
* a light check-in in the last days before the exam.

The plan is rebuilt from "today" whenever the settings change and once a day (on first open), so finished work,
new mistakes and accuracy changes steer the following days. Finished tasks are never touched; unfinished tasks
from past days are marked "missed".
"""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import Integer, cast, delete, func, select
from sqlalchemy.orm import Session

from ..database import utcnow
from ..models import Attempt, Domain, Mistake, Question, Review, Skill, StudyPlan, StudyTask, User
from ..schemas.base import ms

DEFAULTS = {"days": [0, 1, 2, 3, 4, 5], "minutesPerDay": 45, "intensity": "steady", "testEvery": 2, "focus": "balanced", "reminderTime": "18:00"}
SET_SIZE = {"light": 8, "steady": 12, "intense": 15}
MIN_PER_Q = {"rw": 1.2, "math": 1.6}
MAX_WEEKS = 26
FULL_TEST_MIN, HALF_TEST_MIN = 134, 67


def settings_of(plan: StudyPlan | None) -> dict:
    return {**DEFAULTS, **((plan.settings or {}) if plan else {})}


def _skill_rows(db: Session) -> list[tuple[str, str, str]]:
    """(skill_id, section, name) for every skill that has active questions."""
    active = set(db.scalars(select(Question.skill_id).where(Question.is_active).distinct()))
    rows = db.execute(select(Skill.id, Domain.section, Skill.name).join(Domain, Domain.id == Skill.domain_id).order_by(Domain.position, Skill.position)).all()
    return [(i, sec, n) for i, sec, n in rows if i in active]


def _stats(db: Session, uid: int) -> tuple[dict[str, tuple[int, int]], dict[str, int]]:
    acc = {s: (int(n), int(k or 0)) for s, n, k in db.execute(
        select(Question.skill_id, func.count(), func.sum(cast(Attempt.last_correct, Integer)))
        .select_from(Attempt).join(Question, Question.id == Attempt.question_id).where(Attempt.user_id == uid).group_by(Question.skill_id))}
    mist = dict(db.execute(
        select(Question.skill_id, func.count()).select_from(Mistake).join(Question, Question.id == Mistake.question_id)
        .where(Mistake.user_id == uid).group_by(Question.skill_id)).all())
    return acc, mist


def _difficulty(n: int, k: int) -> str:
    if n < 4:
        return "all"
    p = k / n
    return "easy" if p < 0.4 else "medium" if p < 0.75 else "hard"


def build(db: Session, user: User, plan: StudyPlan, today: date) -> int:
    """(Re)generate tasks from ``today``, the student's own calendar date. Returns the number created. Does not commit."""
    st = settings_of(plan)
    # Past unfinished work becomes "missed"; future unfinished work is replaced.
    for t in db.scalars(select(StudyTask).where(StudyTask.user_id == user.id, StudyTask.day < today, StudyTask.status == "todo")):
        t.status = "missed"
    db.execute(delete(StudyTask).where(StudyTask.user_id == user.id, StudyTask.day >= today, StudyTask.status == "todo"))
    # Work already finished today (or ahead) counts against that day's budget, so a rebuild never doubles the load.
    done_ahead: dict[date, dict] = {}
    for t in db.scalars(select(StudyTask).where(StudyTask.user_id == user.id, StudyTask.day >= today)):
        e = done_ahead.setdefault(t.day, {"minutes": 0, "kinds": set(), "skills": set(), "positions": 0})
        e["minutes"] += t.minutes
        e["kinds"].add(t.kind)
        if t.skill:
            e["skills"].add(t.skill)
        e["positions"] = max(e["positions"], t.position + 1)

    exam = user.profile.exam_date if user.profile else None
    end = exam - timedelta(days=1) if exam and exam > today else today + timedelta(weeks=12)
    end = min(end, today + timedelta(weeks=MAX_WEEKS))
    days = sorted({int(d) for d in st["days"] if 0 <= int(d) <= 6}) or DEFAULTS["days"]
    minutes = max(10, min(600, int(st["minutesPerDay"])))
    size = SET_SIZE.get(st["intensity"], 12)
    test_every = max(1, int(st.get("testEvery") or 2))
    focus = st.get("focus", "balanced")

    skills = _skill_rows(db)
    if not skills:
        return 0
    acc, mist = _stats(db, user.id)
    # Mistakes that are still open plus fixed ones that are due to come back.
    missed = select(Mistake.question_id).where(Mistake.user_id == user.id)
    open_mistakes = sum(mist.values()) + (db.scalar(select(func.count()).select_from(Review).where(
        Review.user_id == user.id, Review.due_at <= utcnow() + timedelta(days=1), Review.question_id.not_in(missed))) or 0)
    names = {i: n for i, _, n in skills}
    section_of = {i: s for i, s, _ in skills}

    def base_priority(sid: str) -> float:
        n, k = acc.get(sid, (0, 0))
        p = (1 - (k + 3) / (n + 5)) + 0.15 * min(mist.get(sid, 0), 5) / 5 + (0.2 if n == 0 else 0)
        if focus in ("rw", "math") and section_of[sid] == focus:
            p *= 1.35
        return p

    prio = {sid: base_priority(sid) for sid, _, _ in skills}
    study_dates = [today + timedelta(days=i) for i in range((end - today).days + 1) if (today + timedelta(days=i)).weekday() in days]
    final_test = None
    if exam and exam > today:
        candidates = [d for d in study_dates if 4 <= (exam - d).days <= 9]
        final_test = candidates[-1] if candidates else None

    created = 0
    last_section = None
    review_turn = 0
    for d in study_dates:
        to_exam = (exam - d).days if exam else 999
        week_idx = (d - today).days // 7
        last_of_week = d.weekday() == days[-1]
        tasks: list[dict] = []
        prior = done_ahead.get(d, {"minutes": 0, "kinds": set(), "skills": set(), "positions": 0})
        if "test" in prior["kinds"] or prior["minutes"] >= minutes:
            continue
        cadence = last_of_week and week_idx % test_every == test_every - 1 and to_exam > 3 and (final_test is None or (final_test - d).days > 3)
        if d == final_test or cadence:
            full = minutes >= 100 or d == final_test
            tasks.append({"kind": "test", "section": None, "count": 98 if full else 49, "minutes": FULL_TEST_MIN if full else HALF_TEST_MIN,
                          "title": "Full practice test" if full else "Half practice test"})
        elif final_test and d > final_test or to_exam <= 2:
            tasks.append({"kind": "checkin", "section": None, "count": 10, "minutes": 15, "title": "Light check-in"})
        else:
            budget = minutes - prior["minutes"]
            if open_mistakes >= 5 and review_turn % 2 == 0 and "review" not in prior["kinds"]:
                n = min(10, open_mistakes)
                tasks.append({"kind": "review", "section": None, "count": n, "minutes": round(n * 1.5), "title": "Mistake review"})
                budget -= round(n * 1.5)
            review_turn += 1
            used_today: set[str] = set(prior["skills"])
            while budget > 8 or not (any(t["kind"] == "skill" for t in tasks) or prior["skills"]):
                pool = [s for s in prio if s not in used_today]
                if not pool:
                    break
                if focus == "balanced" and last_section:
                    other = [s for s in pool if section_of[s] != last_section]
                    pool = other or pool
                sid = max(pool, key=lambda s: prio[s])
                sec = section_of[sid]
                count = min(size, max(5, int(budget / MIN_PER_Q[sec]))) if budget > 8 else 5
                mins = max(5, round(count * MIN_PER_Q[sec]))
                n, k = acc.get(sid, (0, 0))
                tasks.append({"kind": "skill", "section": sec, "skill": sid, "difficulty": _difficulty(n, k), "count": count, "minutes": mins, "title": names[sid]})
                used_today.add(sid)
                prio[sid] *= 0.55  # give other skills a turn
                last_section = sec
                budget -= mins
            for s in prio:  # skipped skills slowly regain urgency
                prio[s] = min(base_priority(s) * 1.0, prio[s] + 0.04)
        for pos, t in enumerate(tasks, start=prior["positions"]):
            db.add(StudyTask(user_id=user.id, day=d, position=pos, status="todo", **{k: t.get(k) for k in ("kind", "section", "skill", "difficulty", "count", "minutes", "title")}))
            created += 1
    plan.generated_on = today
    return created


def ensure_fresh(db: Session, user: User, plan: StudyPlan, today: date) -> bool:
    """Rebuild once per day so the plan follows the student's latest results. Returns True when rebuilt."""
    if plan.generated_on and plan.generated_on >= today:  # ">": another device is already in the next day
        return False
    build(db, user, plan, today)
    return True


def task_out(t: StudyTask) -> dict:
    return {
        "id": t.id, "day": t.day.isoformat(), "position": t.position, "kind": t.kind, "section": t.section, "skill": t.skill,
        "difficulty": t.difficulty, "count": t.count, "minutes": t.minutes, "title": t.title, "status": t.status,
        "sessionId": t.session_id, "result": t.result, "doneAt": ms(t.done_at),
    }


def complete_from_session(db: Session, user: User, task_id, session_id: str, correct: int, count: int) -> None:
    """A finished practice session that was launched from the plan checks its task off."""
    if not isinstance(task_id, int):
        return
    t = db.get(StudyTask, task_id)
    if not t or t.user_id != user.id or t.status == "done":
        return
    t.status, t.session_id, t.done_at = "done", session_id, utcnow()
    t.result = {"correct": correct, "count": count}


def dashboard(tasks, today):
    """Calendar projection, including empty weeks and overdue workload."""
    monday = today - timedelta(days=today.weekday())
    last = max((task.day for task in tasks), default=monday)
    weeks = []
    for i in range(max(1, min(30, (last - monday).days // 7 + 1))):
        start = monday + timedelta(days=i * 7)
        end = start + timedelta(days=6)
        items = [t for t in tasks if start <= t.day <= end]
        done = [t for t in items if t.status == "done"]
        weeks.append({
            "i": i, "from": start.isoformat(), "to": end.isoformat(), "ids": [t.id for t in items],
            "done": len(done), "pct": int(100 * len(done) / len(items) + .5) if items else 0,
            "questions": sum(t.count for t in items), "minutes": sum(t.minutes for t in items),
            "answered": sum((t.result or {}).get("count", t.count) for t in done),
        })
    missed = sum(t.status == "missed" and t.day >= today - timedelta(days=7) for t in tasks)
    focus = next((t.id for t in tasks if t.status == "todo" and t.day >= today), None)
    return dict(weeks=weeks, focus=focus, missed=missed,
                health="Recovery mode" if missed >= 4 else "Slightly behind" if missed else "On track")
