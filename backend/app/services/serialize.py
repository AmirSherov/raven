"""Database rows → the JSON shapes the frontend store works with."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import ActivityDay, Attempt, Bookmark, Mistake, TestSession, User
from ..schemas.auth import ProfileOut, UserOut
from ..schemas.base import ms

SESSION_LIMIT = 200


def user_out(user: User) -> dict:
    p = user.profile
    return UserOut(
        id=user.id, email=user.email, name=user.name, role=user.role,
        avatar_url=f"/media/avatars/{user.avatar}" if user.avatar else None,
        created_at=user.created_at,
        profile=ProfileOut(goal=p.goal, exam_date=p.exam_date, region=p.region, lang=p.lang, theme=p.theme, daily_goal=p.daily_goal or 20, onboarded=p.onboarded_at is not None),
    ).model_dump(by_alias=True, mode="json")


def session_out(s: TestSession) -> dict:
    items = s.items
    return {
        "id": s.id, "config": s.config, "qids": [i.question_id for i in items],
        "answers": {i.question_id: i.answer for i in items if i.answer is not None},
        "flagged": [i.question_id for i in items if i.flagged],
        "eliminated": {i.question_id: i.eliminated for i in items if i.eliminated},
        "times": {i.question_id: i.time_spent for i in items if i.time_spent},
        "current": s.current, "elapsed": s.elapsed, "status": s.status, "stage": s.stage, "score": s.score,
        "startedAt": ms(s.started_at), "updatedAt": ms(s.updated_at), "finishedAt": ms(s.finished_at),
    }


def full_state(db: Session, user: User) -> dict:
    attempts = {
        a.question_id: {"count": a.count, "correctCount": a.correct_count, "last": a.last_correct, "lastAt": ms(a.last_at)}
        for a in db.scalars(select(Attempt).where(Attempt.user_id == user.id))
    }
    mistakes = {m.question_id: {"response": m.response, "at": ms(m.at)} for m in db.scalars(select(Mistake).where(Mistake.user_id == user.id))}
    activity = [d.isoformat() for d in db.scalars(select(ActivityDay.day).where(ActivityDay.user_id == user.id).order_by(ActivityDay.day.desc()).limit(400))][::-1]
    sessions = db.scalars(
        select(TestSession).where(TestSession.user_id == user.id).order_by(TestSession.updated_at.desc()).limit(SESSION_LIMIT)
    ).unique().all()
    bookmarks = {b.question_id: {"note": b.note, "at": ms(b.created_at)} for b in db.scalars(select(Bookmark).where(Bookmark.user_id == user.id))}
    return {
        "user": user_out(user), "attempts": attempts, "bookmarks": bookmarks, "mistakes": mistakes, "activity": activity,
        "sessions": [session_out(s) for s in sessions],
    }
