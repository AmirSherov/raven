import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from ..database import get_db, utcnow
from ..schemas.base import ms
from ..deps import current_user
from ..models import Assignment, Group, GroupMember, Attempt, Mistake, Bookmark, Question, SessionQuestion, TestSession, User
from ..schemas.study import BookmarkIn, AnswerIn, AnswerOut, SessionCreate, SessionFinish, SessionPatch, SessionQuestionPatch
from ..services.grading import is_correct, normalize_response, score_session
from ..services.progress import mark_active, record_answer
from ..services.serialize import SESSION_LIMIT, session_detail
from ..services.questions import catalog
from ..services.practice import pick, ledger
from ..services import adaptive, exam_followup
from ..services.sessions import new_session_id
from ..services.plan import complete_from_session
from ..services.homework import assigned_to, record_attempt, reveal_answers

router = APIRouter(prefix="/api", tags=["study"])


def get_session_or_404(db: Session, user: User, sid: str) -> TestSession:
    s = db.get(TestSession, sid)
    if not s or s.user_id != user.id:
        raise HTTPException(404, "Session not found")
    return s


@router.post("/progress/answer", response_model=AnswerOut, response_model_exclude_none=True)
def answer(body: AnswerIn, ledger: bool = False, user: User = Depends(current_user), db: Session = Depends(get_db)):
    q = db.get(Question, body.question_id)
    if not q or not q.is_active:
        raise HTTPException(404, "Question not found")
    ok = record_answer(db, user.id, q, body.response)
    result = {"correct": ok}
    if ledger:
        db.flush()
        a = db.get(Attempt, (user.id, q.id))
        result["attempt"] = {"count": a.count, "correctCount": a.correct_count, "last": ok, "lastAt": ms(a.last_at)}
        if not ok:
            mistake = db.get(Mistake, (user.id, q.id))
            result["mistake"] = {"response": mistake.response, "at": ms(mistake.at)}
    db.commit()
    return result


@router.post("/sessions", status_code=201)
def create_session(body: SessionCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if len(json.dumps(body.config)) > 4000:
        raise HTTPException(422, "Config is too large")
    bank, forms = catalog(db)
    body.config.pop("examId", None)
    if body.selection and body.selection.kind == "exam":
        qids = exam_followup.practice(db, user.id, body.selection.exam_id, bank, ledger(db, user.id), body.selection.count)
        if qids is None:
            raise HTTPException(404, "Exam result not found")
        body.config["examId"] = body.selection.exam_id
    elif body.selection:
        qids = pick(bank, forms, ledger(db, user.id), body.selection)
    else:
        qids = list(dict.fromkeys(body.qids))
    if "assignmentId" in body.config or body.config.get("mode") == "homework":
        aid = body.config.get("assignmentId")
        assignment = db.get(Assignment, aid) if type(aid) is int else None
        if (not assignment or not assignment.practice or not assigned_to(assignment, user.id)
                or not db.get(GroupMember, (assignment.group_id, user.id))
                or db.get(Group, assignment.group_id).is_archived):
            raise HTTPException(404, "Assignment not found")
        qids = assignment.practice["qids"]
        if any(q not in bank for q in qids):
            raise HTTPException(409, "Assignment needs an update")
        minutes = assignment.practice.get("minutes")
        body.config = dict(mode="homework", assignmentId=aid, groupId=assignment.group_id,
                           title=assignment.title, minutes=minutes, timed=bool(minutes),
                           reveal=reveal_answers(assignment))
        if assignment.practice.get("kind") in ("full", "half"):
            body.config["section"] = "full"
    qids = [q for q in qids if q in bank]
    if not qids:
        raise HTTPException(422, "No valid questions")
    for key in ("adaptive", "routes"):  # decided here, never by the client
        body.config.pop(key, None)
    if body.config.get("section") == "full" and adaptive.eligible(body.selection, [bank[q]["section"] for q in qids]):
        # Module 2 is dealt later: remember the filters it must respect.
        f = body.selection.filters
        body.config.update(adaptive=True, source=f.source, region=f.region)
    if body.auto_minutes and body.config.get("mode") != "homework":
        body.config["minutes"] = max(1, (sum(16 if bank[q]["section"] == "math" else 12 for q in qids) + 5) // 10)
    sid = body.id or new_session_id()
    existing = db.get(TestSession, sid)
    if existing:  # a retried request must not create a duplicate
        if existing.user_id != user.id:
            raise HTTPException(409, "Session id already in use")
        return session_detail(db, existing)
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
    return session_detail(db, s)


@router.get("/sessions/{sid}")
def read_session(sid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return session_detail(db, get_session_or_404(db, user, sid))


@router.patch("/sessions/{sid}")
def patch_session(sid: str, body: SessionPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = get_session_or_404(db, user, sid)
    sent = body.model_fields_set
    if body.module_state and s.status == "in_progress":
        if body.module_state.m >= len(s.items):
            raise HTTPException(422, "Invalid module")
        s.module_state = body.module_state.model_dump(exclude_none=True)
    if body.highlights is not None:
        ids = {i.question_id for i in s.items}
        if (not ids.issuperset(body.highlights) or len(json.dumps(body.highlights)) > 64000
                or any(not 0 <= a < b <= 100000 for ranges in body.highlights.values() for a, b in ranges)):
            raise HTTPException(422, "Invalid highlights")
        s.highlights = body.highlights
    if "current" in sent and body.current is not None:
        s.current = min(body.current, max(len(s.items) - 1, 0))
    if "elapsed" in sent and body.elapsed is not None and s.status == "in_progress":
        s.elapsed = body.elapsed
    if "stage" in sent and body.stage is not None:
        s.stage = body.stage
    s.updated_at = utcnow()
    db.commit()
    return {"ok": True}


@router.post("/sessions/{sid}/modules/{index}/finish")
def finish_module(sid: str, index: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Closes a first module of an adaptive test and opens the second one that matches the result."""
    s = get_session_or_404(db, user, sid)
    bank, forms = catalog(db)
    try:
        adaptive.route(db, s, index, bank, forms, ledger(db, user.id))
    except adaptive.NotRoutable as e:
        raise HTTPException(409, str(e))
    db.commit()
    return session_detail(db, s)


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
        if adaptive.locked(s, item):
            raise HTTPException(409, "This module is already finished")
        q = db.get(Question, qid)
        item.answer = normalize_response(q, body.answer)
    if "flagged" in sent and body.flagged is not None:
        item.flagged = body.flagged
    if "eliminated" in sent and body.eliminated is not None:
        item.eliminated = sorted(set(i for i in body.eliminated if 0 <= i < 8)) or None
    if "time_spent" in sent and body.time_spent is not None:
        item.time_spent = max(item.time_spent or 0, body.time_spent)  # cumulative: never goes back
    s.updated_at = utcnow()
    db.commit()
    return {"ok": True}


@router.post("/sessions/{sid}/finish")
def finish_session(sid: str, body: SessionFinish | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Grades the session on the server, updates the student's ledger, and stores the score."""
    s = get_session_or_404(db, user, sid)
    body = body or SessionFinish()
    # Claim the finish once, including concurrent submissions from different tabs.
    changed = db.execute(update(TestSession).where(
        TestSession.id == sid, TestSession.user_id == user.id,
        TestSession.status == "in_progress",
    ).values(status="done"))
    if not changed.rowcount:
        db.refresh(s)
        return session_detail(db, s)
    if body.stage:
        s.stage = body.stage
    if body.elapsed is not None:
        s.elapsed = body.elapsed
    qs = {q.id: q for q in db.scalars(select(Question).where(Question.id.in_([i.question_id for i in s.items])))}
    pairs = [(qs[i.question_id], i.answer) for i in s.items if i.question_id in qs]
    for q, resp in pairs:
        record_answer(db, user.id, q, resp)
    if s.config.get("mode") != "retry":  # mistake reviews update the ledger only
        s.score = score_session(pairs)
    s.status, s.finished_at, s.updated_at = "done", utcnow(), utcnow()
    record_attempt(db, user, s)
    if isinstance(s.config, dict) and s.config.get("planTaskId") is not None:
        complete_from_session(db, user, s.config.get("planTaskId"), s.id, sum(1 for q, r in pairs if is_correct(q, r)), len(pairs))
    db.commit()
    return session_detail(db, s)


# =====================================================================  bookmarks
@router.get("/bookmarks")
def list_bookmarks(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {b.question_id: {"note": b.note, "at": ms(b.created_at)} for b in db.scalars(select(Bookmark).where(Bookmark.user_id == user.id))}


@router.put("/bookmarks/{qid}")
def save_bookmark(qid: str, body: BookmarkIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not db.get(Question, qid):
        raise HTTPException(404, "Question not found")
    b = db.get(Bookmark, (user.id, qid))
    if not b:
        if (db.scalar(select(func.count()).select_from(Bookmark).where(Bookmark.user_id == user.id)) or 0) >= 2000:
            raise HTTPException(400, "You have too many saved questions")
        b = Bookmark(user_id=user.id, question_id=qid)
        db.add(b)
    b.note = body.note.strip()
    db.commit()
    return {"note": b.note, "at": ms(b.created_at)}


@router.delete("/bookmarks/{qid}", status_code=204)
def delete_bookmark(qid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.execute(delete(Bookmark).where(Bookmark.user_id == user.id, Bookmark.question_id == qid))
    db.commit()
    return Response(status_code=204)


@router.delete("/sessions/{sid}", status_code=204)
def delete_session(sid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    s = get_session_or_404(db, user, sid)
    db.delete(s)
    db.commit()
    return Response(status_code=204)
