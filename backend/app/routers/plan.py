"""Personal study plan: settings, generated tasks, manual check-off."""
from datetime import date, timedelta

from fastapi import APIRouter, Request, Depends, HTTPException, Query, Response
from sqlalchemy import delete, select, update, or_
from sqlalchemy.orm import Session

from ..database import get_db, utcnow
from ..deps import current_user
from ..models import StudyPlan, StudyTask, User
from ..schemas.plan import PlanSettings, TaskPatch
from ..services import plan as svc
from ..services.learning import local_time

router = APIRouter(prefix="/api/plan", tags=["plan"])


def _now(request: Request):
    """The student's clock. Plan days, "today" and reminders all follow it, never the server's."""
    return local_time(request.headers.get("x-timezone", "UTC"))


def _today(request: Request) -> date:
    return _now(request).date()


def _out(request: Request, db: Session, user: User, plan: StudyPlan | None, frm: date | None = None, to: date | None = None) -> dict:
    if not plan:
        return {"settings": None, "tasks": [], "generatedOn": None, "examDate": user.profile.exam_date.isoformat() if user.profile.exam_date else None}
    stmt = select(StudyTask).where(StudyTask.user_id == user.id)
    if frm:
        stmt = stmt.where(StudyTask.day >= frm)
    if to:
        stmt = stmt.where(StudyTask.day <= to)
    tasks = db.scalars(stmt.order_by(StudyTask.day, StudyTask.position)).all()
    return {
        "settings": svc.settings_of(plan), "generatedOn": plan.generated_on.isoformat() if plan.generated_on else None,
        "createdAt": plan.created_at.isoformat(), "examDate": user.profile.exam_date.isoformat() if user.profile.exam_date else None,
        "tasks": [svc.task_out(t) for t in tasks],
        "summary": svc.dashboard(tasks, _today(request)),
    }


@router.get("")
def get_plan(request: Request, frm: date | None = Query(None, alias="from"), to: date | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(StudyPlan, user.id)
    if plan and svc.ensure_fresh(db, user, plan, _today(request)):
        db.commit()
    return _out(request, db, user, plan, frm or _today(request) - timedelta(days=60), to)


@router.put("")
def save_plan(request: Request, body: PlanSettings, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(StudyPlan, user.id)
    if not plan:
        plan = StudyPlan(user_id=user.id)
        db.add(plan)
    plan.settings = body.model_dump(by_alias=True)
    plan.updated_at = utcnow()
    db.flush()
    svc.build(db, user, plan, _today(request))
    db.commit()
    return _out(request, db, user, plan, _today(request) - timedelta(days=60))


@router.post("/rebuild")
def rebuild(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(StudyPlan, user.id)
    if not plan:
        raise HTTPException(404, "Create a plan first")
    svc.build(db, user, plan, _today(request))
    db.commit()
    return _out(request, db, user, plan, _today(request) - timedelta(days=60))


@router.patch("/tasks/{tid}")
def patch_task(tid: int, body: TaskPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    t = db.get(StudyTask, tid)
    if not t or t.user_id != user.id:
        raise HTTPException(404, "Task not found")
    t.status = body.status
    t.done_at = utcnow() if body.status == "done" else None
    db.commit()
    return svc.task_out(t)


@router.delete("", status_code=204)
def delete_plan(user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.execute(delete(StudyTask).where(StudyTask.user_id == user.id))
    db.execute(delete(StudyPlan).where(StudyPlan.user_id == user.id))
    db.commit()
    return Response(status_code=204)


@router.post("/reminder")
def reminder(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """One notification per learner and calendar day across tabs/devices."""
    plan = db.get(StudyPlan, user.id)
    now = _now(request)
    scheduled = svc.settings_of(plan).get("reminderTime") if plan else None
    if not scheduled or now.strftime("%H:%M") < scheduled:
        return {"send": False}
    tasks = db.scalars(select(StudyTask).where(
        StudyTask.user_id == user.id, StudyTask.status == "todo", StudyTask.day == now.date()
    ).order_by(StudyTask.position)).all()
    if not tasks:
        return {"send": False}
    claimed = db.execute(update(StudyPlan).where(
        StudyPlan.user_id == user.id, or_(StudyPlan.reminded_on.is_(None), StudyPlan.reminded_on < now.date())
    ).values(reminded_on=now.date()))
    db.commit()
    if not claimed.rowcount:
        return {"send": False}
    return dict(send=True, count=len(tasks), minutes=sum(t.minutes for t in tasks), title=tasks[0].title)
