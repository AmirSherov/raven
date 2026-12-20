import os
import secrets
import sqlite3
import tempfile
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import FileResponse
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session
from starlette.background import BackgroundTask

from ..config import get_settings
from ..database import engine, get_db, utcnow
from ..deps import admin_user
from ..models.exam import Exam, ExamItem
from ..models import ActivityDay, Assignment, Attempt, Group, Question, RefreshToken, SessionQuestion, Skill, StudentProfile, TestSession, User, WaitlistEntry
from ..schemas.admin import AdminPasswordReset, AdminUserCreate, AdminUserPatch, QuestionIn
from ..schemas.base import ms
from ..security import hash_password
from ..services.avatars import delete_avatar_file
from ..services.serialize import user_out
from .me import wipe_progress

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(admin_user)])


# ---------- overview ----------
@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    now = utcnow()
    week = now - timedelta(days=7)
    count = lambda stmt: db.scalar(stmt) or 0  # noqa: E731
    users_total = count(select(func.count(User.id)))
    per_day = {
        d: n for d, n in db.execute(
            select(func.date(User.created_at), func.count()).where(User.created_at >= now - timedelta(days=13)).group_by(func.date(User.created_at))
        )
    }
    signups = [{"day": (now - timedelta(days=i)).date().isoformat(), "count": per_day.get((now - timedelta(days=i)).date().isoformat(), 0)} for i in range(13, -1, -1)]
    totals = db.execute(select(func.coalesce(func.sum(Attempt.count), 0), func.coalesce(func.sum(Attempt.correct_count), 0))).one()
    weakest = db.execute(
        select(Question.skill_id, func.sum(Attempt.count), func.sum(Attempt.correct_count))
        .join(Attempt, Attempt.question_id == Question.id).group_by(Question.skill_id).having(func.sum(Attempt.count) >= 5)
    ).all()
    skills = sorted(
        ({"skill": s, "answers": int(a), "accuracy": round(100 * int(c) / int(a))} for s, a, c in weakest), key=lambda r: r["accuracy"]
    )
    avg_total = db.scalar(select(func.avg(func.json_extract(TestSession.score, "$.total"))).where(TestSession.status == "done", TestSession.score.isnot(None))) if get_settings().is_sqlite else None
    return {
        "users": {
            "total": users_total, "active": count(select(func.count(User.id)).where(User.is_active)),
            "admins": count(select(func.count(User.id)).where(User.role == "admin")),
            "newThisWeek": count(select(func.count(User.id)).where(User.created_at >= week)),
            "activeThisWeek": count(select(func.count(func.distinct(ActivityDay.user_id))).where(ActivityDay.day >= week.date())),
        },
        "questions": {
            "total": count(select(func.count(Question.id))), "active": count(select(func.count(Question.id)).where(Question.is_active)),
            "rw": count(select(func.count(Question.id)).where(Question.section == "rw", Question.is_active)),
            "math": count(select(func.count(Question.id)).where(Question.section == "math", Question.is_active)),
        },
        "activity": {
            "answers": int(totals[0]), "accuracy": round(100 * int(totals[1]) / int(totals[0])) if totals[0] else None,
            "testsFinished": count(select(func.count(TestSession.id)).where(TestSession.status == "done", TestSession.score.isnot(None))),
            "testsInProgress": count(select(func.count(TestSession.id)).where(TestSession.status == "in_progress")),
            "avgScore": round(avg_total) if avg_total else None,
        },
        "signups": signups, "weakestSkills": skills[:6],
        "waitlist": count(select(func.count(WaitlistEntry.id))),
    }


# ---------- users ----------
def user_row(db: Session, u: User) -> dict:
    out = user_out(u)
    out.update(
        isActive=u.is_active, lastLoginAt=ms(u.last_login_at),
        answers=db.scalar(select(func.coalesce(func.sum(Attempt.count), 0)).where(Attempt.user_id == u.id)) or 0,
        testsDone=db.scalar(select(func.count(TestSession.id)).where(TestSession.user_id == u.id, TestSession.status == "done", TestSession.score.isnot(None))) or 0,
    )
    return out


@router.get("/users")
def list_users(q: str = "", role: str = "", page: int = Query(1, ge=1), size: int = Query(25, ge=1, le=100), db: Session = Depends(get_db)):
    stmt = select(User)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(User.email).like(like), func.lower(User.name).like(like)))
    if role in ("student", "admin"):
        stmt = stmt.where(User.role == role)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(User.created_at.desc()).offset((page - 1) * size).limit(size)).unique().all()
    return {"total": total, "page": page, "size": size, "items": [user_row(db, u) for u in rows]}


@router.post("/users", status_code=201)
def create_user(body: AdminUserCreate, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists")
    u = User(email=email, name=" ".join(body.name.split()), password_hash=hash_password(body.password), role=body.role, profile=StudentProfile())
    db.add(u)
    db.commit()
    return user_row(db, u)


def _user_or_404(db: Session, uid: int) -> User:
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "User not found")
    return u


def _other_active_admins(db: Session, uid: int) -> int:
    return db.scalar(select(func.count(User.id)).where(User.role == "admin", User.is_active, User.id != uid)) or 0


@router.get("/users/{uid}")
def user_detail(uid: int, db: Session = Depends(get_db)):
    u = _user_or_404(db, uid)
    out = user_row(db, u)
    best = [s.score["total"] for s in db.scalars(select(TestSession).where(TestSession.user_id == uid, TestSession.status == "done", TestSession.score.isnot(None)).order_by(TestSession.finished_at)) if s.score]
    t = db.execute(select(func.coalesce(func.sum(Attempt.count), 0), func.coalesce(func.sum(Attempt.correct_count), 0), func.count()).where(Attempt.user_id == uid)).one()
    out["progress"] = {
        "answers": int(t[0]), "accuracy": round(100 * int(t[1]) / int(t[0])) if t[0] else None, "questionsSeen": int(t[2]),
        "scores": best, "bestScore": max(best) if best else None, "latestScore": best[-1] if best else None,
        "daysActive": db.scalar(select(func.count()).select_from(ActivityDay).where(ActivityDay.user_id == uid)) or 0,
        "sessionsOpen": db.scalar(select(func.count(TestSession.id)).where(TestSession.user_id == uid, TestSession.status == "in_progress")) or 0,
    }
    return out


@router.patch("/users/{uid}")
def update_user(uid: int, body: AdminUserPatch, me: User = Depends(admin_user), db: Session = Depends(get_db)):
    u = _user_or_404(db, uid)
    sent = body.model_fields_set
    losing_admin = u.is_admin and u.is_active and (
        ("role" in sent and body.role != "admin") or ("is_active" in sent and body.is_active is False)
    )
    if losing_admin and _other_active_admins(db, uid) == 0:
        raise HTTPException(400, "At least one active administrator is required")
    if "name" in sent and body.name:
        u.name = " ".join(body.name.split())
    if "role" in sent and body.role:
        u.role = body.role
    if "is_active" in sent and body.is_active is not None:
        u.is_active = body.is_active
        if not body.is_active:
            db.execute(delete(RefreshToken).where(RefreshToken.user_id == uid))
    db.commit()
    return user_row(db, u)


@router.post("/users/{uid}/reset-password", status_code=204)
def reset_password(uid: int, body: AdminPasswordReset, db: Session = Depends(get_db)):
    u = _user_or_404(db, uid)
    u.password_hash = hash_password(body.new_password)
    db.execute(delete(RefreshToken).where(RefreshToken.user_id == uid))
    db.commit()
    return Response(status_code=204)


@router.post("/users/{uid}/reset-progress", status_code=204)
def reset_user_progress(uid: int, db: Session = Depends(get_db)):
    _user_or_404(db, uid)
    wipe_progress(db, uid)
    db.commit()
    return Response(status_code=204)


@router.delete("/users/{uid}", status_code=204)
def delete_user(uid: int, me: User = Depends(admin_user), db: Session = Depends(get_db)):
    u = _user_or_404(db, uid)
    if u.id == me.id:
        raise HTTPException(400, "You cannot delete your own account here")
    if u.is_admin and u.is_active and _other_active_admins(db, uid) == 0:
        raise HTTPException(400, "At least one active administrator is required")
    if db.scalar(select(func.count(Group.id)).where(Group.teacher_id == uid)):
        raise HTTPException(409, "This teacher still owns groups. Reassign or delete them first.")
    wipe_progress(db, uid)
    avatar = u.avatar
    db.delete(u)
    db.commit()
    delete_avatar_file(avatar)
    return Response(status_code=204)


# ---------- questions ----------
def admin_question(q: Question) -> dict:
    return {
        "id": q.id, "number": q.number, "skill": q.skill_id, "domain": q.domain_id, "section": q.section, "difficulty": q.difficulty,
        "region": q.region, "source": q.source, "type": q.type, "passage": q.passage, "prompt": q.prompt, "choices": q.choices,
        "answer": q.answer, "explanation": q.explanation, "extra": q.extra, "examOnly": bool(q.exam_only), "isActive": q.is_active, "updatedAt": ms(q.updated_at),
    }


@router.get("/questions")
def list_questions(
    q: str = "", section: str = "", skill: str = "", difficulty: str = "", source: str = "", active: str = "",
    page: int = Query(1, ge=1), size: int = Query(25, ge=1, le=100), db: Session = Depends(get_db),
):
    stmt = select(Question)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(Question.id).like(like), func.lower(Question.prompt).like(like), func.lower(func.coalesce(Question.passage, "")).like(like)))
    for col, val in ((Question.section, section), (Question.skill_id, skill), (Question.difficulty, difficulty), (Question.source, source)):
        if val and val != "all":
            stmt = stmt.where(col == val)
    if active in ("true", "false"):
        stmt = stmt.where(Question.is_active == (active == "true"))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Question.skill_id, Question.number, Question.id).offset((page - 1) * size).limit(size)).all()
    return {"total": total, "page": page, "size": size, "items": [admin_question(r) for r in rows]}


def validate_pool_change(db, ids, reserve):
    if not ids:
        return
    if reserve:
        assigned = any(set((spec or {}).get("qids", [])) & ids for spec in db.scalars(select(Assignment.practice)))
        if assigned or db.scalar(select(SessionQuestion.question_id).where(SessionQuestion.question_id.in_(ids)).limit(1)):
            raise HTTPException(409, "Questions already used in practice cannot be reserved")
    elif db.scalar(select(ExamItem.exam_id).join(Exam).where(
        ExamItem.question_id.in_(ids), Exam.status.in_(("running","paused"))).limit(1)):
        raise HTTPException(409, "A live exam uses these questions")


@router.post("/questions/pool")
def change_pool(ids: list[str], reserve: bool = True, db: Session = Depends(get_db)):
    if not 1 <= len(ids) <= 500:
        raise HTTPException(422,"Select 1–500 questions")
    rows = db.scalars(select(Question).where(Question.id.in_(ids))).all()
    changed = {q.id for q in rows if bool(q.exam_only) != reserve}
    validate_pool_change(db, changed, reserve)
    for q in rows:
        q.exam_only = reserve
    db.commit()
    return {"changed":len(changed)}


def _apply_question(db: Session, q: Question, body: QuestionIn) -> None:
    skill = db.get(Skill, body.skill)
    if not skill:
        raise HTTPException(422, f"Unknown skill '{body.skill}'")
    q.skill_id, q.domain_id, q.section = skill.id, skill.domain_id, skill.domain.section
    q.difficulty, q.region, q.source, q.type = body.difficulty, body.region, body.source, body.type
    q.passage, q.prompt, q.choices, q.answer = (body.passage or None), body.prompt, body.choices, str(body.answer)
    if body.exam_only is not None:
        if bool(q.exam_only) != body.exam_only:
            validate_pool_change(db, {q.id}, body.exam_only)
        q.exam_only = body.exam_only
    q.explanation, q.extra, q.is_active = body.explanation, body.extra, body.is_active


@router.post("/questions", status_code=201)
def create_question(body: QuestionIn, db: Session = Depends(get_db)):
    qid = body.id or f"c-{secrets.token_hex(4)}"
    if db.get(Question, qid):
        raise HTTPException(409, f"Question id '{qid}' already exists")
    q = Question(id=qid, number=(db.scalar(select(func.max(Question.number)).where(Question.skill_id == body.skill)) or 0) + 1)
    _apply_question(db, q, body)
    db.add(q)
    db.commit()
    return admin_question(q)


@router.put("/questions/{qid}")
def update_question(qid: str, body: QuestionIn, db: Session = Depends(get_db)):
    q = db.get(Question, qid)
    if not q:
        raise HTTPException(404, "Question not found")
    _apply_question(db, q, body)
    q.updated_at = utcnow()
    db.commit()
    return admin_question(q)


@router.delete("/questions/{qid}", status_code=204)
def delete_question(qid: str, db: Session = Depends(get_db)):
    q = db.get(Question, qid)
    if not q:
        raise HTTPException(404, "Question not found")
    used = db.scalar(select(func.count()).select_from(Attempt).where(Attempt.question_id == qid)) or db.scalar(
        select(func.count()).select_from(SessionQuestion).where(SessionQuestion.question_id == qid)
    )
    if used or db.scalar(select(ExamItem.exam_id).where(ExamItem.question_id == qid).limit(1)):
        raise HTTPException(409, "Students have answered this question. Deactivate it instead of deleting.")
    db.delete(q)
    db.commit()
    return Response(status_code=204)


@router.get("/skills")
def skills(db: Session = Depends(get_db)):
    return [{"id": s.id, "name": s.name, "domain": s.domain_id, "section": s.domain.section} for s in db.scalars(select(Skill).order_by(Skill.domain_id, Skill.position))]


# ---------- backup ----------
# ---------- classroom waitlist ----------
@router.get("/waitlist")
def list_waitlist(page: int = Query(1, ge=1), size: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(WaitlistEntry.id))) or 0
    rows = db.scalars(select(WaitlistEntry).order_by(WaitlistEntry.created_at.desc()).offset((page - 1) * size).limit(size)).all()
    return {"total": total, "items": [{"id": w.id, "email": w.email, "lang": w.lang, "createdAt": ms(w.created_at)} for w in rows]}


@router.delete("/waitlist/{wid}", status_code=204)
def delete_waitlist(wid: int, db: Session = Depends(get_db)):
    if not db.execute(delete(WaitlistEntry).where(WaitlistEntry.id == wid)).rowcount:
        raise HTTPException(404, "Not found")
    db.commit()
    return Response(status_code=204)


@router.get("/backup")
def backup():
    """A consistent snapshot of the SQLite database (safe while the app is running)."""
    if not get_settings().is_sqlite:
        raise HTTPException(501, "Use pg_dump for PostgreSQL backups")
    fd = tempfile.NamedTemporaryFile(prefix="raven-backup-", suffix=".db", delete=False)
    fd.close()
    src = engine.raw_connection()
    try:
        dst = sqlite3.connect(fd.name)
        src.driver_connection.backup(dst)
        dst.close()
    finally:
        src.close()
    name = f"raven-{utcnow().strftime('%Y%m%d-%H%M%S')}.db"
    return FileResponse(fd.name, filename=name, media_type="application/octet-stream", background=BackgroundTask(os.unlink, fd.name))
