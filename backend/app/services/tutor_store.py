"""Storage side of the tutor: screenshots on disk, chat history, and the context given to the model."""
import base64
import io
import re
import secrets
from datetime import timedelta

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import case, delete, func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import utcnow
from .grading import is_correct
from .learning import student_today
from ..models import StudyTask, Attempt, Mistake, Question, Skill, TutorChat, TutorChatMessage, TutorMessage, User
from ..schemas.base import ms

MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_SIDE = 1600
HISTORY_MESSAGES = 24
IMAGE_TURNS = 2  # screenshots of the last N user messages that had any are re-sent to the model
Image.MAX_IMAGE_PIXELS = 40_000_000
_NAME = re.compile(r"^[0-9a-f]{32}\.jpg$")


# ---------- screenshots ----------
def save_image(data_url: str) -> str:
    m = re.fullmatch(r"data:image/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)", data_url or "", re.I)
    if not m:
        raise HTTPException(400, "Unsupported image. Use PNG, JPEG or WebP.")
    raw = base64.b64decode(m.group(1), validate=False)
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image is too large (max 8 MB)")
    try:
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P"):
            img = img.convert("RGBA")
            bg = Image.new("RGB", img.size, "white")
            bg.paste(img, mask=img.split()[-1])
            img = bg
        img = img.convert("RGB")
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError, SyntaxError):
        raise HTTPException(400, "That file is not a valid image")
    d = get_settings().tutor_dir
    d.mkdir(parents=True, exist_ok=True)
    name = f"{secrets.token_hex(16)}.jpg"
    img.save(d / name, "JPEG", quality=85, optimize=True)
    return name


def image_path(name):
    if not _NAME.fullmatch(name):
        raise HTTPException(404)
    path = get_settings().tutor_dir / name
    if not path.is_file():
        raise HTTPException(404)
    return path


def image_data_url(name: str) -> str | None:
    if not _NAME.match(name):
        return None
    try:
        return "data:image/jpeg;base64," + base64.b64encode((get_settings().tutor_dir / name).read_bytes()).decode()
    except OSError:
        return None


def delete_images(names) -> None:
    d = get_settings().tutor_dir
    for n in names or []:
        if _NAME.match(n):
            try:
                (d / n).unlink(missing_ok=True)
            except OSError:
                pass


def chat_images(db: Session, chat_ids) -> list[str]:
    out: list[str] = []
    for imgs in db.scalars(select(TutorChatMessage.images).where(TutorChatMessage.chat_id.in_(chat_ids), TutorChatMessage.images.isnot(None))):
        out += imgs or []
    return out


def delete_user_chats(db: Session, user_id: int) -> list[str]:
    ids = list(db.scalars(select(TutorChat.id).where(TutorChat.user_id == user_id)))
    files = chat_images(db, ids) if ids else []
    if ids:
        db.execute(delete(TutorChatMessage).where(TutorChatMessage.chat_id.in_(ids)))
        db.execute(delete(TutorChat).where(TutorChat.id.in_(ids)))
    return files


# ---------- serialisation ----------
def message_out(m: TutorChatMessage) -> dict:
    return {
        "id": m.id, "role": m.role, "text": m.text, "tools": m.tools or [],
        "images": [f"/tutor/chats/{m.chat_id}/images/{m.id}/{i}" for i in range(len(m.images or []))],
        "provider": m.provider, "model": m.model, "status": m.status, "at": ms(m.created_at),
    }


def chat_out(c: TutorChat, preview: str | None = None) -> dict:
    out = {
        "id": c.id, "title": c.title, "mode": c.mode, "pinned": c.pinned, "questionId": c.question_id,
        "createdAt": ms(c.created_at), "updatedAt": ms(c.updated_at),
    }
    if preview is not None:
        out["preview"] = preview
    return out


def make_title(text: str, fallback: str) -> str:
    t = re.sub(r"\s+", " ", re.sub(r"[#*_`>$\\]", "", text or "")).strip()
    if not t:
        return fallback
    return t if len(t) <= 60 else t[:57].rsplit(" ", 1)[0] + "…"


# ---------- what the model sees ----------
def history_turns(db: Session, chat_id: int, through: int):
    from .tutor import Turn

    rows = list(reversed(db.scalars(
        select(TutorChatMessage).where(TutorChatMessage.chat_id == chat_id, TutorChatMessage.id <= through, (TutorChatMessage.status == "done") | (TutorChatMessage.id == through))
        .order_by(TutorChatMessage.id.desc()).limit(HISTORY_MESSAGES)
    ).all()))
    turns, with_images = [], 0
    from .tutor_tools import private
    for m in reversed(rows):  # newest first, so only the latest screenshots are attached
        if m.id != through and private(m.text):
            continue  # Only replay approved user turns.
        imgs: list[str] = []
        if m.role == "user" and m.images and with_images < IMAGE_TURNS:
            imgs = [u for u in (image_data_url(n) for n in m.images) if u]
            with_images += 1
        text = m.text
        if m.role == "user" and m.images and not imgs:
            text = (text + "\n[An earlier screenshot was shared here.]").strip()
        turns.append(Turn(m.role, text, imgs))
    return list(reversed(turns))


def _letter(q: Question, value) -> str:
    if value in (None, ""):
        return "no answer"
    if q.type == "mcq":
        try:
            return "ABCD"[int(value)]
        except (ValueError, IndexError):
            return str(value)
    return str(value)


def question_context(db: Session, chat: TutorChat, user: User, mode: str, selected=None) -> str | None:
    qid = selected or chat.question_id
    if not qid:
        return None
    q = db.get(Question, qid)
    if not q or not q.is_active:
        return None
    skill = db.get(Skill, q.skill_id)
    lines = [
        "THE QUESTION THIS CHAT IS ABOUT (from the Raven question bank; the student sees it on screen)",
        f"Section: {'Math' if q.section == 'math' else 'Reading and Writing'} · Skill: {skill.name if skill else q.skill_id} · Difficulty: {q.difficulty}",
    ]
    if q.passage:
        lines.append("Passage:\n" + re.sub(r"</?u>", "__", q.passage))
    table = (q.extra or {}).get("table") if isinstance(q.extra, dict) else None
    if table:
        lines.append("Table:\n" + "\n".join(" | ".join(map(str, r)) for r in [table.get("headers", []), *table.get("rows", [])]))
    lines.append("Question: " + q.prompt)
    if q.choices:
        lines.append("Choices:\n" + "\n".join(f"{'ABCD'[i]}) {c}" for i, c in enumerate(q.choices)))
    else:
        lines.append("Type: student-produced response (grid-in). There are no answer choices; the student typed a number.")
    if mode == "hint":
        lines.append("Give a single starting step. Never reveal the answer or eliminate specific options.")
        return "\n".join(lines)
    lines.append(f"Correct answer: {_letter(q, q.answer)}")
    if q.explanation:
        lines.append("Official explanation (use it, but explain in your own words): " + q.explanation)
    from .tutor_tools import private
    given = (chat.context or {}).get("studentAnswer") if chat.question_id == q.id else None
    if given in (None, ""):
        mistake = db.get(Mistake, (user.id, q.id))
        given = mistake.response if mistake else None
    if given not in (None, "") and not private(str(given)):
        ok = is_correct(q, given)
        lines.append(f"The student answered: {_letter(q, given)} ({'correct' if ok else 'incorrect'}).")
    lines.append("Do not ask the student to paste the question: you already have it.")
    return "\n".join(lines)


def student_context(db: Session, user: User) -> str:
    p = user.profile
    # Use the same latest-answer metric as Analytics. No names, email or free-form notes.
    bits = [f"SAT goal: {p.goal}. Daily target: {p.daily_goal or 20} questions."]
    if p.exam_date and p.exam_date >= student_today(db):
        bits.append(f"SAT in {(p.exam_date - student_today(db)).days} days.")
    correct = case((Attempt.last_correct.is_(True), 1), else_=0)
    rows = db.execute(
        select(Skill.name, Question.domain_id, Question.section, func.count(), func.sum(correct))
        .select_from(Attempt).join(Question, Question.id == Attempt.question_id)
        .join(Skill, Skill.id == Question.skill_id).where(Attempt.user_id == user.id)
        .where(Question.exam_only.is_not(True))
        .group_by(Skill.id, Skill.name, Question.domain_id, Question.section)
    ).all()
    if rows:
        bits.append("Latest answer per distinct question, correct/attempted by skill:")
        # Bound context size and avoid inferring a weakness from one answer.
        ranked = sorted((r for r in rows if r[3] >= 3), key=lambda r: (r[4] + 3) / (r[3] + 5))
        if ranked:
            bits.append("When asked what to study, prioritize the first skill below. Use the strongest as a bridge.")
        else:
            bits.append("Insufficient evidence to rank skills. Offer a short diagnostic if relevant.")
        for name, domain, section, n, c in (ranked[:3] + ranked[-1:] if len(ranked) > 3 else ranked):
            subject = "Math" if section == "math" else "Writing" if domain in ("expression", "conventions") else "Reading"
            bits.append(f"{subject} / {name}: {c}/{n}.")
        now = utcnow()
        for offset, label in [(0, "Last 7 days"), (7, "Prior 7 days")]:
            end = now - timedelta(days=offset)
            count, hits = db.execute(
                select(func.count(), func.sum(correct)).select_from(Attempt)
                .join(Question, Question.id == Attempt.question_id)
                .where(Question.exam_only.is_not(True), Attempt.user_id == user.id, Attempt.last_at >= end - timedelta(days=7), Attempt.last_at < end)
            ).one()
            bits.append(f"{label} by latest answer date: {hits or 0}/{count}.")
    else:
        bits.append("No recorded answers yet. Suggest a baseline diagnostic.")
    upcoming = db.scalars(
        select(StudyTask).where(StudyTask.user_id == user.id, StudyTask.status == "todo",
                                StudyTask.day >= student_today(db))
        .order_by(StudyTask.day, StudyTask.position).limit(4)
    ).all()
    if upcoming:
        bits.append("Upcoming plan: " + ", ".join(f"in {(x.day - student_today(db)).days} days: {x.kind}, {x.count} questions ({x.minutes} min)" for x in upcoming))
    bits.append("Personalize only when relevant. Treat fewer than 3 answers as limited evidence. "
                "Never invent scores, trends, or schedule changes.")
    return " ".join(bits)


# ---------- one-time move of the old single-thread history ----------
def migrate_legacy(db: Session) -> None:
    users = list(db.scalars(select(TutorMessage.user_id).distinct()))
    for uid in users:
        msgs = db.scalars(select(TutorMessage).where(TutorMessage.user_id == uid).order_by(TutorMessage.id)).all()
        first_user = next((m.text for m in msgs if m.role == "user"), "")
        chat = TutorChat(user_id=uid, title=make_title(first_user, "Earlier conversation"), created_at=msgs[0].created_at, updated_at=msgs[-1].created_at)
        db.add(chat)
        db.flush()
        for m in msgs:
            db.add(TutorChatMessage(chat_id=chat.id, role="assistant" if m.role == "model" else "user", text=m.text, provider=m.provider, created_at=m.created_at))
        db.execute(delete(TutorMessage).where(TutorMessage.user_id == uid))
    if users:
        db.commit()
