from datetime import date

from sqlalchemy.orm import Session

from ..database import utcnow
from ..models import ActivityDay, Attempt, Mistake, Question
from .grading import is_correct, normalize_response


def mark_active(db: Session, user_id: int) -> None:
    today = utcnow().date()
    if db.get(ActivityDay, (user_id, today)) is None:
        db.add(ActivityDay(user_id=user_id, day=today))


def record_answer(db: Session, user_id: int, q: Question, response) -> bool:
    """Update the attempts/mistakes ledger. Returns whether the answer was correct. Does not commit."""
    resp = normalize_response(q, response)
    ok = is_correct(q, resp)
    now = utcnow()
    a = db.get(Attempt, (user_id, q.id))
    if a is None:
        a = Attempt(user_id=user_id, question_id=q.id, count=0, correct_count=0)
        db.add(a)
    a.count = (a.count or 0) + 1
    a.correct_count = (a.correct_count or 0) + (1 if ok else 0)
    a.last_correct, a.last_at = ok, now
    m = db.get(Mistake, (user_id, q.id))
    if ok:
        if m is not None:
            db.delete(m)
    elif m is None:
        db.add(Mistake(user_id=user_id, question_id=q.id, response=resp, at=now))
    else:
        m.response, m.at = resp, now
    mark_active(db, user_id)
    return ok


def parse_day(s: str) -> date | None:
    try:
        return date.fromisoformat(s[:10])
    except (ValueError, TypeError):
        return None
