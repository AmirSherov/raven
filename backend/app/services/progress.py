from datetime import date, timedelta

from sqlalchemy.orm import Session

from ..database import utcnow
from ..models import ActivityDay, Attempt, Mistake, Question, Review
from .grading import is_correct, normalize_response


# Days until a missed question returns: after the miss, then after each successful recall. The last one retires it.
REVIEW_DAYS = (1, 3, 7, 21)


def schedule_review(db: Session, user_id: int, q: Question, ok: bool, missed_before: bool) -> None:
    now = utcnow()
    r = db.get(Review, (user_id, q.id))
    if not ok:
        stage = 0
    elif r is None:
        if not missed_before:
            return
        stage = 1
    elif r.stage == 0 or r.due_at <= now + timedelta(hours=20):  # due today, even if later in the day
        stage = r.stage + 1
    else:
        return  # answered again before the review was due: too early to count as remembering
    if stage >= len(REVIEW_DAYS):
        db.delete(r)
        return
    if r is None:
        r = Review(user_id=user_id, question_id=q.id)
        db.add(r)
    r.stage, r.due_at = stage, now + timedelta(days=REVIEW_DAYS[stage])


def mark_active(db: Session, user_id: int) -> None:
    today = utcnow().date()
    if db.get(ActivityDay, (user_id, today)) is None:
        db.add(ActivityDay(user_id=user_id, day=today))


def record_answer(db: Session, user_id: int, q: Question, response, review: bool = True) -> bool:
    """Update the attempts/mistakes ledger. Returns whether the answer was correct. Does not commit.

    ``review=False`` keeps reserved exam questions out of the spaced-repetition queue.
    """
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
    if review:
        schedule_review(db, user_id, q, ok, m is not None)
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
