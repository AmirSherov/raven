"""AI tutor chats: list / create / rename / delete conversations, and stream answers as Server-Sent Events."""
import asyncio
import json
import logging

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from ..database import SessionLocal, get_db, utcnow
from ..deps import current_user
from ..models import Question, TutorChat, TutorChatMessage, User
from ..schemas.study import TutorChatCreate, TutorChatPatch, TutorRegenIn, TutorSendIn
from ..security import tutor_limiter
from ..services import tutor as ai
from ..services import tutor_store as store

router = APIRouter(prefix="/api/tutor", tags=["tutor"])
log = logging.getLogger("raven.tutor")


def _chat(db: Session, user: User, cid: int) -> TutorChat:
    c = db.get(TutorChat, cid)
    if not c or c.user_id != user.id:
        raise HTTPException(404, "Chat not found")
    return c


@router.get("/providers")
def providers(_: User = Depends(current_user)):
    return {"providers": [{"id": p.id, "name": p.name, "model": p.models[0] if p.models else ""} for p in ai.configured()]}


# ---------------------------------------------------------------- chats
@router.get("/chats")
def list_chats(q: str = Query("", max_length=80), user: User = Depends(current_user), db: Session = Depends(get_db)):
    stmt = select(TutorChat).where(TutorChat.user_id == user.id)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(TutorChat.title).like(like), TutorChat.id.in_(
            select(TutorChatMessage.chat_id).where(func.lower(TutorChatMessage.text).like(like)))))
    chats = db.scalars(stmt.order_by(TutorChat.pinned.desc(), TutorChat.updated_at.desc()).limit(200)).all()
    if not chats:
        return []
    last_ids = select(func.max(TutorChatMessage.id)).where(TutorChatMessage.chat_id.in_([c.id for c in chats])).group_by(TutorChatMessage.chat_id)
    previews = {m.chat_id: m.text for m in db.scalars(select(TutorChatMessage).where(TutorChatMessage.id.in_(last_ids)))}
    return [store.chat_out(c, " ".join((previews.get(c.id) or "").split())[:120]) for c in chats]


@router.post("/chats", status_code=201)
def create_chat(body: TutorChatCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    title = body.title
    if body.question_id:
        q = db.get(Question, body.question_id)
        if not q:
            raise HTTPException(404, "Question not found")
        title = title or store.make_title(q.prompt, f"Question {q.id}")
    c = TutorChat(
        user_id=user.id, title=(title or "New chat").strip()[:120], mode=body.mode, question_id=body.question_id,
        context={"studentAnswer": body.student_answer} if body.student_answer not in (None, "") else None,
    )
    db.add(c)
    db.commit()
    return store.chat_out(c, "")


@router.get("/chats/{cid}")
def get_chat(cid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chat(db, user, cid)
    msgs = db.scalars(select(TutorChatMessage).where(TutorChatMessage.chat_id == cid).order_by(TutorChatMessage.id)).all()
    return {**store.chat_out(c), "messages": [store.message_out(m) for m in msgs]}


@router.patch("/chats/{cid}")
def update_chat(cid: int, body: TutorChatPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chat(db, user, cid)
    sent = body.model_fields_set
    if "title" in sent and body.title:
        c.title = " ".join(body.title.split())[:120]
    if "pinned" in sent and body.pinned is not None:
        c.pinned = body.pinned
    if "mode" in sent and body.mode:
        c.mode = body.mode
    db.commit()
    return store.chat_out(c)


@router.delete("/chats/{cid}", status_code=204)
def delete_chat(cid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chat(db, user, cid)
    files = store.chat_images(db, [cid])
    db.execute(delete(TutorChatMessage).where(TutorChatMessage.chat_id == cid))
    db.delete(c)
    db.commit()
    store.delete_images(files)
    return Response(status_code=204)


@router.delete("/chats", status_code=204)
def delete_all(user: User = Depends(current_user), db: Session = Depends(get_db)):
    files = store.delete_user_chats(db, user.id)
    db.commit()
    store.delete_images(files)
    return Response(status_code=204)


@router.delete("/history", status_code=204)  # old endpoint name, kept for older clients
def clear_history(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return delete_all(user, db)


# ---------------------------------------------------------------- answers (SSE)
def _sse(event: dict) -> bytes:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n".encode()


def _limit(user: User) -> None:
    if tutor_limiter.blocked(f"u{user.id}"):
        raise HTTPException(429, "You are asking very fast. Please wait a few minutes.")
    tutor_limiter.hit(f"u{user.id}")


def _answer_stream(user_id: int, chat_id: int, mode: str, lang: str, provider: str | None, head: list[dict]):
    """Streams the model's answer; the assistant message is saved when the stream ends, stops or fails."""

    async def gen():
        for ev in head:
            yield _sse(ev)
        with SessionLocal() as db:
            user, chat = db.get(User, user_id), db.get(TutorChat, chat_id)
            system = ai.build_system(mode, lang, [store.student_context(db, user), store.question_context(db, chat, user)])
            turns = store.history_turns(db, chat_id)
        text, meta, status = "", {}, "done"
        try:
            async for ev in ai.stream_answer(turns, system, provider):
                if ev["type"] == "start":
                    meta = {"provider": ev["provider"], "model": ev["model"]}
                    yield _sse(ev)
                elif ev["type"] == "end":
                    text = ev["text"]
                    if ev.get("interrupted"):
                        status = "stopped"
                else:
                    text = text + ev["text"] if ev["type"] == "delta" else ev["text"]
                    yield _sse(ev)
        except ai.ProviderError as e:
            status = "error"
            log.warning("Tutor failed for user %s: %s", user_id, e)
            msg = "NO_PROVIDER" if str(e) == "NO_PROVIDER" else "All AI models are busy right now. Please try again in a minute."
            yield _sse({"type": "error", "message": msg, "detail": str(e)[:600]})
        except asyncio.CancelledError:
            status = "stopped"  # the student pressed Stop or left the page
            raise
        finally:
            if text.strip() or status == "error":
                with SessionLocal() as db:
                    m = TutorChatMessage(chat_id=chat_id, role="assistant", text=text if text.strip() else "", status=status, **meta)
                    db.add(m)
                    c = db.get(TutorChat, chat_id)
                    if c:
                        c.updated_at = utcnow()
                    db.commit()
                    saved = store.message_out(m)
                if status != "stopped" or text:
                    try:
                        yield _sse({"type": "done", "message": saved})
                    except Exception:  # noqa: BLE001 - client already gone
                        pass

    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


@router.post("/chats/{cid}/messages")
def send(cid: int, body: TutorSendIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chat(db, user, cid)
    text = body.text.strip()
    if not text and not body.images:
        raise HTTPException(400, "Empty message.")
    if not ai.configured():
        raise HTTPException(503, "NO_PROVIDER")
    _limit(user)
    names = [store.save_image(u) for u in body.images]
    first = db.scalar(select(func.count()).select_from(TutorChatMessage).where(TutorChatMessage.chat_id == cid)) == 0
    m = TutorChatMessage(chat_id=cid, role="user", text=text, images=names or None)
    db.add(m)
    head = []
    if first and c.title in ("New chat", ""):
        c.title = store.make_title(text, "Screenshot question" if names else "New chat")
        head.append({"type": "title", "title": c.title})
    c.mode, c.updated_at = body.mode, utcnow()
    db.commit()
    head.insert(0, {"type": "user", "message": store.message_out(m)})
    return _answer_stream(user.id, cid, body.mode, body.lang, body.provider, head)


@router.post("/chats/{cid}/regenerate")
def regenerate(cid: int, body: TutorRegenIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Replace the last answer with a new one."""
    _chat(db, user, cid)
    if not ai.configured():
        raise HTTPException(503, "NO_PROVIDER")
    last = db.scalars(select(TutorChatMessage).where(TutorChatMessage.chat_id == cid).order_by(TutorChatMessage.id.desc()).limit(1)).first()
    if not last:
        raise HTTPException(400, "Nothing to regenerate")
    _limit(user)
    head = []
    if last.role == "assistant":
        head.append({"type": "removed", "id": last.id})
        db.delete(last)
        db.commit()
    return _answer_stream(user.id, cid, body.mode, body.lang, body.provider, head)
