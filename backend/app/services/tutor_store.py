"""Storage side of the tutor: screenshots on disk, chat history, and the context given to the model."""
import base64
import io
import re
import secrets
from datetime import date

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Attempt, Mistake, Question, Skill, TutorChat, TutorChatMessage, TutorMessage, User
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


def image_url(name: str) -> str:
    return f"/media/tutor/{name}"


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
        "id": m.id, "role": m.role, "text": m.text, "images": [image_url(n) for n in (m.images or [])],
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
def history_turns(db: Session, chat_id: int):
    from .tutor import Turn

    rows = list(reversed(db.scalars(
        select(TutorChatMessage).where(TutorChatMessage.chat_id == chat_id, TutorChatMessage.status != "error")
        .order_by(TutorChatMessage.id.desc()).limit(HISTORY_MESSAGES)
    ).all()))
    turns, with_images = [], 0
    for m in reversed(rows):  # newest first, so only the latest screenshots are attached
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


def question_context(db: Session, chat: TutorChat, user: User) -> str | None:
    if not chat.question_id:
        return None
    q = db.get(Question, chat.question_id)
    if not q:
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
    lines.append(f"Correct answer: {_letter(q, q.answer)}")
    if q.explanation:
        lines.append("Official explanation (use it, but explain in your own words): " + q.explanation)
    given = (chat.context or {}).get("studentAnswer")
    if given in (None, ""):
        mistake = db.get(Mistake, (user.id, q.id))
        given = mistake.response if mistake else None
    if given not in (None, ""):
        ok = str(given).strip() == str(q.answer).strip()
        lines.append(f"The student answered: {_letter(q, given)} ({'correct' if ok else 'incorrect'}).")
    lines.append("Do not ask the student to paste the question: you already have it.")
    return "\n".join(lines)


def student_context(db: Session, user: User) -> str:
    p = user.profile
    bits = [f"STUDENT: {user.name}. Goal score: {p.goal}."]
    if p.exam_date:
        days = (p.exam_date - date.today()).days
        if days >= 0:
            bits.append(f"SAT in {days} days ({p.exam_date.isoformat()}).")
    rows = db.execute(
        select(Skill.name, func.sum(Attempt.count), func.sum(Attempt.correct_count))
        .join(Question, Question.id == Attempt.question_id).join(Skill, Skill.id == Question.skill_id)
        .where(Attempt.user_id == user.id).group_by(Skill.name).having(func.sum(Attempt.count) >= 3)
    ).all()
    if rows:
        weak = sorted(((n, round(100 * int(c) / int(a))) for n, a, c in rows), key=lambda x: x[1])[:3]
        bits.append("Weakest skills so far: " + ", ".join(f"{n} ({pct}%)" for n, pct in weak) + ".")
    bits.append("Use this to personalise advice when relevant; do not recite it.")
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
