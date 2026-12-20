"""Personal study plan: settings, generated tasks, manual check-off."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..database import get_db, utcnow
from ..deps import current_user
from ..models import StudyPlan, StudyTask, User
from ..schemas.plan import PlanSettings, TaskPatch
from ..services import plan as svc

router = APIRouter(prefix="/api/plan", tags=["plan"])


def _out(db: Session, user: User, plan: StudyPlan | None, frm: date | None = None, to: date | None = None) -> dict:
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
    }


@router.get("")
def get_plan(frm: date | None = Query(None, alias="from"), to: date | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(StudyPlan, user.id)
    if plan and svc.ensure_fresh(db, user, plan):
        db.commit()
    return _out(db, user, plan, frm or date.today() - timedelta(days=60), to)


@router.put("")
def save_plan(body: PlanSettings, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(StudyPlan, user.id)
    if not plan:
        plan = StudyPlan(user_id=user.id)
        db.add(plan)
    plan.settings = body.model_dump(by_alias=True)
    plan.updated_at = utcnow()
    db.flush()
    svc.build(db, user, plan)
    db.commit()
    return _out(db, user, plan, date.today() - timedelta(days=60))


@router.post("/rebuild")
def rebuild(user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(StudyPlan, user.id)
    if not plan:
        raise HTTPException(404, "Create a plan first")
    svc.build(db, user, plan)
    db.commit()
    return _out(db, user, plan, date.today() - timedelta(days=60))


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
