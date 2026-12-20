import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..database import get_db, utcnow
from ..deps import current_user
from ..models import Question, SessionQuestion, TestSession, User
from ..schemas.study import AnswerIn, AnswerOut, SessionCreate, SessionFinish, SessionPatch, SessionQuestionPatch
from ..services.grading import normalize_response, score_session
from ..services.progress import mark_active, record_answer
from ..services.serialize import SESSION_LIMIT, session_out
from ..services.sessions import new_session_id

router = APIRouter(prefix="/api", tags=["study"])


def get_session_or_404(db: Session, user: User, sid: str) -> TestSession:
    s = db.get(TestSession, sid)
    if not s or s.user_id != user.id:
        raise HTTPException(404, "Session not found")
    return s


@router.post("/progress/answer", response_model=AnswerOut)
def answer(body: AnswerIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    q = db.get(Question, body.question_id)
    if not q or not q.is_active:
        raise HTTPException(404, "Question not found")
    ok = record_answer(db, user.id, q, body.response)
    db.commit()
    return {"correct": ok}


@router.post("/sessions", status_code=201)
def create_session(body: SessionCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if len(json.dumps(body.config)) > 4000:
        raise HTTPException(422, "Config is too large")
    qids = list(dict.fromkeys(body.qids))
    found = set(db.scalars(select(Question.id).where(Question.id.in_(qids), Question.is_active)))
    qids = [q for q in qids if q in found]
    if not qids:
        raise HTTPException(422, "No valid questions")
    sid = body.id or new_session_id()
    existing = db.get(TestSession, sid)
    if existing:  # a retried request must not create a duplicate
        if existing.user_id != user.id:
            raise HTTPException(409, "Session id already in use")
        return session_out(existing)
    s = TestSession(id=sid, user_id=user.id, config=body.config)
    s.items = [SessionQuestion(question_id=q, position=i) for i, q in enumerate(qids)]
    db.add(s)
    mark_active(db, user.id)
    # Keep history bounded: drop finished sessions beyond the newest SESSION_LIMIT.
    old = db.scalars(
        select(TestSession.id).where(TestSession.user_id == user.id, TestSession.status == "done")
        .order_by(TestSession.updated_at.desc()).offset(SESSION_LIMIT)
    ).all()
    if old:
        db.execute(delete(SessionQuestion).where(SessionQuestion.session_id.in_(old)))
        db.execute(delete(TestSession).where(TestSession.id.in_(old)))
    db.commit()
    return session_out(s)


@router.get("/sessions/{sid}")
def read_session(sid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return session_out(get_session_or_404(db, user, sid))


@router.patch("/sessions/{sid}")
def patch_session(sid: str, body: SessionPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = get_session_or_404(db, user, sid)
    sent = body.model_fields_set
    if "current" in sent and body.current is not None:
        s.current = min(body.current, max(len(s.items) - 1, 0))
    if "elapsed" in sent and body.elapsed is not None and s.status == "in_progress":
        s.elapsed = body.elapsed
    if "stage" in sent and body.stage is not None:
        s.stage = body.stage
    s.updated_at = utcnow()
    db.commit()
    return {"ok": True}


@router.put("/sessions/{sid}/questions/{qid}")
def patch_session_question(sid: str, qid: str, body: SessionQuestionPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = get_session_or_404(db, user, sid)
    item = db.get(SessionQuestion, (sid, qid))
    if not item:
        raise HTTPException(404, "Question is not part of this session")
    if s.status != "in_progress":
        raise HTTPException(409, "This test is already finished")
    sent = body.model_fields_set
    if "answer" in sent:
        q = db.get(Question, qid)
        item.answer = normalize_response(q, body.answer)
    if "flagged" in sent and body.flagged is not None:
        item.flagged = body.flagged
    if "eliminated" in sent and body.eliminated is not None:
        item.eliminated = sorted(set(i for i in body.eliminated if 0 <= i < 8)) or None
    s.updated_at = utcnow()
    db.commit()
    return {"ok": True}


@router.post("/sessions/{sid}/finish")
def finish_session(sid: str, body: SessionFinish | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Grades the session on the server, updates the student's ledger, and stores the score."""
    s = get_session_or_404(db, user, sid)
    body = body or SessionFinish()
    if body.stage:
        s.stage = body.stage
    if s.status == "done":
        db.commit()
        return session_out(s)
    if body.elapsed is not None:
        s.elapsed = body.elapsed
    qs = {q.id: q for q in db.scalars(select(Question).where(Question.id.in_([i.question_id for i in s.items])))}
    pairs = [(qs[i.question_id], i.answer) for i in s.items if i.question_id in qs]
    for q, resp in pairs:
        record_answer(db, user.id, q, resp)
    if s.config.get("mode") != "retry":  # mistake reviews update the ledger only
        s.score = score_session(pairs)
    s.status, s.finished_at, s.updated_at = "done", utcnow(), utcnow()
    db.commit()
    return session_out(s)


@router.delete("/sessions/{sid}", status_code=204)
def delete_session(sid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = get_session_or_404(db, user, sid)
    db.delete(s)
    db.commit()
    return Response(status_code=204)
