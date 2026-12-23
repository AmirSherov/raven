import json
from datetime import datetime, timezone

from fastapi import APIRouter, Request, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..database import get_db, utcnow
from ..deps import current_user
from ..models import StudyTask, ActivityDay, Attempt, Group, Mistake, Question, Review, SessionQuestion, TestSession, TutorMessage, User
from ..schemas.auth import DeleteAccountIn, ProfileUpdate, UserOut
from ..schemas.study import LegacyImport
from ..security import verify_password
from ..services.avatars import delete_avatar_file, save_avatar
from ..services.grading import score_session
from ..services.progress import parse_day
from ..services.serialize import full_state, user_out
from ..services.sessions import new_session_id
from ..services.tutor_store import delete_images, delete_user_chats

router = APIRouter(prefix="/api/me", tags=["me"])


@router.get("", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user_out(user)


@router.get("/state")
def state(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Everything the app needs after sign-in: profile, attempts, mistakes, sessions, activity, tutor chat."""
    from ..services.exams import active
    lock = active(db, user.id)
    if lock:
        return {"user": user_out(user), "activeExam": {"id": lock[0].id, "status": lock[1].status}}
    return full_state(db, user, request.headers.get("x-timezone", "UTC")[:80])


@router.patch("", response_model=UserOut)
def update_me(body: ProfileUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    sent = body.model_fields_set
    if "name" in sent and body.name is not None:
        user.name = " ".join(body.name.split()) or user.name
    p = user.profile
    for field in ("goal", "region", "lang", "daily_goal", "tutor_context", "score_collapsed"):
        if field in sent and getattr(body, field) is not None:
            setattr(p, field, getattr(body, field))
    if "exam_date" in sent:
        p.exam_date = body.exam_date
    if "onboarding_draft" in sent:
        draft = body.onboarding_draft
        p.onboarding_draft = draft.model_dump(mode="json", by_alias=True) if draft else None
    if body.onboarded:
        p.onboarding_draft = None
    if "tutor_mode" in sent:
        p.tutor_mode = body.tutor_mode
    if "tutor_provider" in sent:
        p.tutor_provider = body.tutor_provider
    if "theme" in sent:
        p.theme = body.theme
    if "onboarded" in sent and body.onboarded is not None:
        p.onboarded_at = (p.onboarded_at or utcnow()) if body.onboarded else None
    db.commit()
    return user_out(user)


@router.post("/avatar", response_model=UserOut)
async def upload_avatar(file: UploadFile = File(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    name = await save_avatar(user.id, file)
    old, user.avatar = user.avatar, name
    db.commit()
    delete_avatar_file(old)
    return user_out(user)


@router.delete("/avatar", response_model=UserOut)
def remove_avatar(user: User = Depends(current_user), db: Session = Depends(get_db)):
    old, user.avatar = user.avatar, None
    db.commit()
    delete_avatar_file(old)
    return user_out(user)


def wipe_progress(db: Session, user_id: int) -> None:
    db.execute(delete(SessionQuestion).where(SessionQuestion.session_id.in_(select(TestSession.id).where(TestSession.user_id == user_id))))
    for model in (TestSession, Attempt, Mistake, Review, ActivityDay, TutorMessage, StudyTask):
        db.execute(delete(model).where(model.user_id == user_id))
    delete_images(delete_user_chats(db, user_id))


@router.delete("/progress", status_code=204)
def reset_progress(user: User = Depends(current_user), db: Session = Depends(get_db)):
    wipe_progress(db, user.id)
    db.commit()
    return Response(status_code=204)


@router.post("/delete", status_code=204)
def delete_account(body: DeleteAccountIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "Password is incorrect")
    if user.is_admin and db.scalar(select(func.count(User.id)).where(User.role == "admin", User.is_active)) <= 1:
        raise HTTPException(400, "You are the only administrator")
    if db.scalar(select(func.count(Group.id)).where(Group.teacher_id == user.id)):
        raise HTTPException(400, "You still own groups. Ask an administrator to reassign or delete them first.")
    wipe_progress(db, user.id)
    avatar = user.avatar
    db.delete(user)
    db.commit()
    delete_avatar_file(avatar)
    return Response(status_code=204)


@router.post("/import")
def import_legacy(body: LegacyImport, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """One-time import of progress saved in this browser by the old offline version."""
    if db.scalar(select(func.count()).select_from(Attempt).where(Attempt.user_id == user.id)) or db.scalar(
        select(func.count()).select_from(TestSession).where(TestSession.user_id == user.id)
    ):
        raise HTTPException(409, "This account already has progress")
    bank = {q.id: q for q in db.scalars(select(Question))}
    known = set(bank)
    to_dt = lambda v: datetime.fromtimestamp(v / 1000, tz=timezone.utc) if isinstance(v, (int, float)) else utcnow()  # noqa: E731
    n_attempts = 0
    for qid, a in list(body.attempts.items())[:5000]:
        if qid in known and isinstance(a, dict):
            db.add(Attempt(user_id=user.id, question_id=qid, count=int(a.get("count") or 0), correct_count=int(a.get("correctCount") or 0), last_correct=bool(a.get("last")), last_at=to_dt(a.get("lastAt"))))
            n_attempts += 1
    for qid, m in list(body.mistakes.items())[:5000]:
        if qid in known and isinstance(m, dict):
            r = m.get("response")
            db.add(Mistake(user_id=user.id, question_id=qid, response=None if r in (None, "") else str(r)[:32], at=to_dt(m.get("at"))))
    for d in {parse_day(x) for x in body.activity[-400:]} - {None}:
        db.add(ActivityDay(user_id=user.id, day=d))
    n_sessions = 0
    for s in body.sessions[:200]:
        qids = [q for q in dict.fromkeys(s.get("qids") or []) if q in known]
        if not qids or not isinstance(s.get("config"), dict) or len(json.dumps(s["config"])) > 4000:
            continue
        answers, flagged, elim = s.get("answers") or {}, set(s.get("flagged") or []), s.get("eliminated") or {}
        sess = TestSession(
            id=new_session_id(), user_id=user.id, config=s["config"], status="done" if s.get("status") == "done" else "in_progress",
            stage=s.get("stage") if s.get("stage") in ("retry", "checked", "explained") else None,
            current=min(int(s.get("current") or 0), len(qids) - 1), elapsed=int(s.get("elapsed") or 0),
            score=s.get("score") if isinstance(s.get("score"), dict) else None,
            started_at=to_dt(s.get("startedAt")), updated_at=to_dt(s.get("updatedAt")),
            finished_at=to_dt(s.get("finishedAt")) if s.get("finishedAt") else None,
        )
        sess.items = [
            SessionQuestion(
                question_id=q, position=i, answer=None if answers.get(q) in (None, "") else str(answers[q])[:32],
                flagged=q in flagged, eliminated=[int(x) for x in elim.get(q, []) if isinstance(x, int)] or None,
            )
            for i, q in enumerate(qids)
        ]
        if sess.score:  # old clients scored on another scale
            sess.score = score_session((bank[i.question_id], i.answer) for i in sess.items)
        db.add(sess)
        n_sessions += 1
    p = body.profile or {}
    if isinstance(p.get("goal"), int) and 400 <= p["goal"] <= 1600:
        user.profile.goal = p["goal"]
    if p.get("region") in ("US", "Asia", "all"):
        user.profile.region = p["region"]
    if p.get("lang") in ("en", "ru"):
        user.profile.lang = p["lang"]
    if p.get("theme") in ("light", "dark"):
        user.profile.theme = p["theme"]
    if isinstance(p.get("examDate"), str) and parse_day(p["examDate"]):
        user.profile.exam_date = parse_day(p["examDate"])
    if isinstance(p.get("name"), str) and p["name"].strip() and p["name"] != "Student" and user.name in ("", "Student"):
        user.name = p["name"].strip()[:60]
    db.commit()
    return {"attempts": n_attempts, "sessions": n_sessions}
