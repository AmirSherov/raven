"""Teacher side (/api/groups) and student side (/api/classes) of the classroom."""
import mimetypes
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db, utcnow
from ..deps import current_user, staff_user
from ..models import Attendance, Assignment, AssignmentFile, AssignmentProgress, Group, GroupMember, HomeworkAttempt, Lesson, StudentProfile, User
from ..schemas.base import ms
from ..schemas.classroom import (
    AddMember, AttendanceIn, AssignmentIn, AssignmentPatch, FeedbackIn, GenerateLessons, GroupIn, GroupPatch, JoinIn, LessonIn, LessonPatch,
    MyProgressIn, NewStudent,
)
from ..security import hash_password
from ..services import classroom as svc
from ..services import homework as hw
from ..services import attendance as att
from ..services.serialize import user_out

teacher = APIRouter(prefix="/api/groups", tags=["groups"])
student = APIRouter(prefix="/api/classes", tags=["classes"])
files = APIRouter(prefix="/api/files", tags=["files"])


def _person(u: User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "avatarUrl": f"/media/avatars/{u.avatar}" if u.avatar else None, "isActive": u.is_active}


# =====================================================================  teacher: groups
@teacher.get("")
def list_groups(archived: bool = False, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    stmt = select(Group).where(Group.is_archived == archived)
    groups = db.scalars(stmt.order_by(Group.name)).all()
    ids = [g.id for g in groups]
    counts = dict(db.execute(select(GroupMember.group_id, func.count()).where(GroupMember.group_id.in_(ids)).group_by(GroupMember.group_id)).all()) if ids else {}
    upcoming = svc.next_lessons(db, ids)
    teachers = {u.id: u for u in db.scalars(select(User).where(User.id.in_({g.teacher_id for g in groups})))} if groups else {}
    # submissions waiting for the teacher's feedback
    review = dict(db.execute(
        select(Assignment.group_id, func.count()).join(AssignmentProgress, AssignmentProgress.assignment_id == Assignment.id)
        .where(Assignment.group_id.in_(ids), AssignmentProgress.done_at.isnot(None), AssignmentProgress.feedback == "", AssignmentProgress.grade.is_(None)).group_by(Assignment.group_id)
    ).all()) if ids else {}
    out = []
    for g in groups:
        o = svc.group_out(g, teacher=teachers.get(g.teacher_id), members=counts.get(g.id, 0), next_lesson=upcoming.get(g.id), staff=True)
        o["toReview"] = review.get(g.id, 0)
        out.append(o)
    return out


@teacher.post("", status_code=201)
def create_group(body: GroupIn, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = Group(
        teacher_id=user.id, name=" ".join(body.name.split()), description=body.description, color=body.color,
        schedule=[s.model_dump() for s in body.schedule], timezone=body.timezone, meeting_url=body.meeting_url,
        allow_join=body.allow_join, join_code=svc.new_join_code(db),
    )
    db.add(g)
    db.flush()
    if body.schedule:
        svc.generate_lessons(db, g, 4)
    db.commit()
    return svc.group_out(g, teacher=user, members=0, staff=True)


@teacher.get("/students")
def find_students(q: str = Query("", max_length=80), group: int | None = None, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """Search registered students to add to a group."""
    q = q.strip().lower()
    if len(q) < 2:
        return []
    like = f"%{q}%"
    stmt = select(User).where(User.role == "student", User.is_active, or_(func.lower(User.email).like(like), func.lower(User.name).like(like)))
    if group:
        stmt = stmt.where(User.id.not_in(select(GroupMember.user_id).where(GroupMember.group_id == group)))
    return [_person(u) for u in db.scalars(stmt.order_by(User.name).limit(8)).unique()]


@teacher.get("/{gid}")
def group_detail(gid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    members = db.execute(
        select(User, GroupMember.joined_at).join(GroupMember, GroupMember.user_id == User.id).where(GroupMember.group_id == gid).order_by(func.lower(User.name))
    ).unique().all()
    stats = svc.member_stats(db, gid, [u.id for u, _ in members])
    now = datetime.now(timezone.utc)
    lessons = db.scalars(select(Lesson).where(Lesson.group_id == gid, Lesson.starts_at >= now - timedelta(days=60)).order_by(Lesson.starts_at)).all()
    assignments = db.scalars(select(Assignment).where(Assignment.group_id == gid).order_by(Assignment.created_at.desc())).all()
    n = len(members)
    uids = [u.id for u, _ in members]
    prog: dict[int, list[AssignmentProgress]] = {}
    for p in db.scalars(select(AssignmentProgress).where(AssignmentProgress.assignment_id.in_([a.id for a in assignments] or [-1]), AssignmentProgress.user_id.in_(uids or [-1]))):
        prog.setdefault(p.assignment_id, []).append(p)
    teacher_user = db.get(User, g.teacher_id)
    out = svc.group_out(g, teacher=teacher_user, members=n, next_lesson=svc.next_lessons(db, [gid]).get(gid), staff=True)
    out["members"] = [{**_person(u), "joinedAt": ms(j), "stats": stats[u.id]} for u, j in members]
    counts = att.lesson_counts(db, [l.id for l in lessons], uids)
    out["lessons"] = [{**svc.lesson_out(l), "attendance": counts.get(l.id)} for l in lessons]
    held = [l.id for l in att.held_lessons(db, gid)]
    out["unmarkedLessons"] = sum(1 for c in att.lesson_counts(db, held, uids).values() if not c["marked"]) if uids else 0
    out["assignments"] = []
    for a in assignments:
        who = set(hw.assignees(a, uids))
        ps = [p for p in prog.get(a.id, []) if p.user_id in who]
        done_ps = [p for p in ps if p.done_at]
        o = svc.assignment_out(a, counts=(len(done_ps), len(who)))
        o["toReview"] = sum(1 for p in done_ps if not p.feedback and not p.grade)
        o["late"] = sum(1 for p in done_ps if a.due_at and p.done_at > a.due_at)
        scores = [hw.pct(p.score.get("correct"), p.score.get("count")) for p in ps if p.score and p.score.get("count")]
        o["avgPct"] = round(sum(scores) / len(scores)) if scores else None
        o["submitted"] = len(scores)
        out["assignments"].append(o)
    return out


@teacher.patch("/{gid}")
def update_group(gid: int, body: GroupPatch, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    sent = body.model_fields_set
    if "name" in sent and body.name:
        g.name = " ".join(body.name.split())
    for field in ("description", "color", "timezone", "allow_join", "is_archived"):
        if field in sent and getattr(body, field) is not None:
            setattr(g, field, getattr(body, field))
    if "schedule" in sent and body.schedule is not None:
        g.schedule = [s.model_dump() for s in body.schedule]
    if "meeting_url" in sent:
        g.meeting_url = body.meeting_url
    if "teacher_id" in sent and body.teacher_id and user.is_admin:
        t = db.get(User, body.teacher_id)
        if not t or not t.is_staff:
            raise HTTPException(422, "The new owner must be an administrator")
        g.teacher_id = t.id
    db.commit()
    return svc.group_out(g, teacher=db.get(User, g.teacher_id), members=db.scalar(select(func.count()).select_from(GroupMember).where(GroupMember.group_id == gid)) or 0, staff=True)


@teacher.post("/{gid}/regenerate-code")
def regenerate_code(gid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    g.join_code = svc.new_join_code(db)
    db.commit()
    return {"joinCode": g.join_code}


@teacher.delete("/{gid}", status_code=204)
def delete_group(gid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    stored = [s for (s,) in db.execute(select(AssignmentFile.stored).join(Assignment, Assignment.id == AssignmentFile.assignment_id).where(Assignment.group_id == gid))]
    db.delete(g)
    db.commit()
    for s in stored:
        svc.delete_stored(s)
    return Response(status_code=204)


# =====================================================================  teacher: members
@teacher.post("/{gid}/members", status_code=201)
def add_member(gid: int, body: AddMember, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    if body.user_id:
        u = db.get(User, body.user_id)
    elif body.email:
        u = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    else:
        raise HTTPException(422, "Provide an email or a user id")
    if not u or not u.is_active:
        raise HTTPException(404, "No student with this email. Create an account for them instead.")
    if u.role != "student":
        raise HTTPException(400, "Only student accounts can be added to a group")
    if svc.is_member(db, gid, u.id):
        raise HTTPException(409, "Already in this group")
    db.add(GroupMember(group_id=g.id, user_id=u.id))
    db.commit()
    return {**_person(u), "stats": svc.member_stats(db, gid, [u.id])[u.id]}


@teacher.post("/{gid}/members/new", status_code=201)
def create_student(gid: int, body: NewStudent, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """Create a student account and put it straight into the group."""
    g = svc.group_for_staff(db, gid, user)
    email = body.email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists. Add the student by email instead.")
    u = User(email=email, name=" ".join(body.name.split()), password_hash=hash_password(body.password), role="student", profile=StudentProfile())
    db.add(u)
    db.flush()
    db.add(GroupMember(group_id=g.id, user_id=u.id))
    db.commit()
    return {**_person(u), "stats": svc.member_stats(db, gid, [u.id])[u.id]}


@teacher.delete("/{gid}/members/{uid}", status_code=204)
def remove_member(gid: int, uid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    svc.group_for_staff(db, gid, user)
    if not db.execute(delete(GroupMember).where(GroupMember.group_id == gid, GroupMember.user_id == uid)).rowcount:
        raise HTTPException(404, "Not a member")
    db.execute(delete(AssignmentProgress).where(AssignmentProgress.user_id == uid, AssignmentProgress.assignment_id.in_(select(Assignment.id).where(Assignment.group_id == gid))))
    db.execute(delete(HomeworkAttempt).where(HomeworkAttempt.user_id == uid, HomeworkAttempt.assignment_id.in_(select(Assignment.id).where(Assignment.group_id == gid))))
    db.execute(delete(Attendance).where(Attendance.user_id == uid, Attendance.lesson_id.in_(select(Lesson.id).where(Lesson.group_id == gid))))
    db.commit()
    return Response(status_code=204)


@teacher.get("/{gid}/members/{uid}/report")
def member_report(gid: int, uid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    if not svc.is_member(db, gid, uid):
        raise HTTPException(404, "Not a member")
    return svc.student_report(db, g, db.get(User, uid))


@teacher.get("/{gid}/insights")
def insights(gid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    return svc.group_insights(db, svc.group_for_staff(db, gid, user))


# =====================================================================  teacher: lessons
@teacher.post("/{gid}/lessons", status_code=201)
def create_lesson(gid: int, body: LessonIn, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    l = Lesson(group_id=g.id, title=body.title.strip(), starts_at=body.starts_at, duration=body.duration, meeting_url=body.meeting_url or g.meeting_url, notes=body.notes, is_cancelled=body.is_cancelled)
    db.add(l)
    db.commit()
    return svc.lesson_out(l)


@teacher.post("/{gid}/lessons/generate")
def generate(gid: int, body: GenerateLessons, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    if not g.schedule:
        raise HTTPException(400, "Add days and times to the weekly schedule first")
    n = svc.generate_lessons(db, g, body.weeks)
    db.commit()
    return {"created": n}


def _lesson(db: Session, gid: int, lid: int) -> Lesson:
    l = db.get(Lesson, lid)
    if not l or l.group_id != gid:
        raise HTTPException(404, "Lesson not found")
    return l


@teacher.patch("/{gid}/lessons/{lid}")
def update_lesson(gid: int, lid: int, body: LessonPatch, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    svc.group_for_staff(db, gid, user)
    l = _lesson(db, gid, lid)
    sent = body.model_fields_set
    for field in ("title", "starts_at", "duration", "notes", "is_cancelled"):
        if field in sent and getattr(body, field) is not None:
            setattr(l, field, getattr(body, field))
    if "meeting_url" in sent:
        l.meeting_url = body.meeting_url
    db.commit()
    return svc.lesson_out(l)


@teacher.get("/{gid}/attendance")
def attendance_register(gid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """Students × held lessons: who came, who was late or absent, with totals."""
    return att.register(db, svc.group_for_staff(db, gid, user))


@teacher.get("/{gid}/lessons/{lid}/attendance")
def lesson_attendance(gid: int, lid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    return att.lesson_sheet(db, g, _lesson(db, gid, lid))


@teacher.put("/{gid}/lessons/{lid}/attendance")
def mark_attendance(gid: int, lid: int, body: AttendanceIn, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """Set (or clear, with status null) the attendance of one or many students for a lesson."""
    g = svc.group_for_staff(db, gid, user)
    l = _lesson(db, gid, lid)
    if l.is_cancelled:
        raise HTTPException(400, "This lesson is cancelled")
    members = set(hw.member_ids(db, gid))
    for m in body.marks:
        if m.user_id not in members:
            raise HTTPException(404, "Not a member")
        row = db.get(Attendance, (l.id, m.user_id))
        if m.status is None:
            if row:
                db.delete(row)
            continue
        if not row:
            row = Attendance(lesson_id=l.id, user_id=m.user_id)
            db.add(row)
        row.status, row.note = m.status, m.note.strip()
    db.commit()
    return att.lesson_sheet(db, g, l)


@teacher.delete("/{gid}/lessons/{lid}", status_code=204)
def delete_lesson(gid: int, lid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    svc.group_for_staff(db, gid, user)
    db.delete(_lesson(db, gid, lid))
    db.commit()
    return Response(status_code=204)


# =====================================================================  teacher: homework
def _check_lesson(db: Session, gid: int, lesson_id: int | None) -> None:
    if lesson_id is not None:
        _lesson(db, gid, lesson_id)


def _clean_assignees(db: Session, gid: int, ids: list[int] | None) -> list[int] | None:
    if not ids:
        return None
    members = set(hw.member_ids(db, gid))
    out = list(dict.fromkeys(i for i in ids if i in members))
    if not out:
        raise HTTPException(422, "Choose at least one student from this group")
    return out


@teacher.post("/{gid}/assignments", status_code=201)
def create_assignment(gid: int, body: AssignmentIn, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    _check_lesson(db, gid, body.lesson_id)
    a = Assignment(
        group_id=g.id, lesson_id=body.lesson_id, title=body.title.strip(), body=body.body, links=[l.model_dump() for l in body.links], due_at=body.due_at,
        practice=svc.build_practice(db, body.practice) if body.practice else None,
        assignee_ids=_clean_assignees(db, gid, body.assignee_ids), max_attempts=body.max_attempts, show_answers=body.show_answers,
    )
    db.add(a)
    db.commit()
    return svc.assignment_out(a, counts=(0, len(hw.assignees(a, hw.member_ids(db, gid)))))


@teacher.patch("/{gid}/assignments/{aid}")
def update_assignment(gid: int, aid: int, body: AssignmentPatch, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    sent = body.model_fields_set
    if "title" in sent and body.title:
        a.title = body.title.strip()
    if "body" in sent and body.body is not None:
        a.body = body.body
    if "links" in sent and body.links is not None:
        a.links = [l.model_dump() for l in body.links]
    if "due_at" in sent:
        a.due_at = body.due_at
    if "lesson_id" in sent:
        _check_lesson(db, gid, body.lesson_id)
        a.lesson_id = body.lesson_id
    if "practice" in sent:
        a.practice = svc.build_practice(db, body.practice) if body.practice else None
    if "assignee_ids" in sent:
        a.assignee_ids = _clean_assignees(db, gid, body.assignee_ids)
    if "max_attempts" in sent:
        a.max_attempts = body.max_attempts
    if "show_answers" in sent and body.show_answers:
        a.show_answers = body.show_answers
    db.commit()
    return svc.assignment_out(a, counts=(0, 0))


@teacher.delete("/{gid}/assignments/{aid}", status_code=204)
def delete_assignment(gid: int, aid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    stored = [f.stored for f in a.files]
    db.delete(a)
    db.commit()
    for s in stored:
        svc.delete_stored(s)
    return Response(status_code=204)


@teacher.post("/{gid}/assignments/{aid}/files", status_code=201)
async def upload_file(gid: int, aid: int, file: UploadFile = File(...), user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    if len(a.files) >= svc.MAX_FILES_PER_ASSIGNMENT:
        raise HTTPException(400, f"At most {svc.MAX_FILES_PER_ASSIGNMENT} files per assignment")
    name, stored, size = await svc.store_upload(file)
    mime = mimetypes.guess_type(name)[0] or file.content_type or "application/octet-stream"
    row = AssignmentFile(assignment_id=a.id, name=name, stored=stored, size=size, mime=mime[:100])
    db.add(row)
    db.commit()
    return svc.file_out(row)


@teacher.delete("/{gid}/assignments/{aid}/files/{fid}", status_code=204)
def delete_file(gid: int, aid: int, fid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    f = db.get(AssignmentFile, fid)
    if not f or f.assignment_id != a.id:
        raise HTTPException(404, "File not found")
    stored = f.stored
    db.delete(f)
    db.commit()
    svc.delete_stored(stored)
    return Response(status_code=204)


@teacher.get("/{gid}/assignments/{aid}/progress")
def assignment_progress(gid: int, aid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    rows = db.execute(
        select(User, AssignmentProgress).join(GroupMember, GroupMember.user_id == User.id)
        .outerjoin(AssignmentProgress, and_(AssignmentProgress.user_id == User.id, AssignmentProgress.assignment_id == a.id))
        .where(GroupMember.group_id == gid).order_by(func.lower(User.name))
    ).unique().all()
    return [{**_person(u), **svc.progress_out(p), "status": hw.status_of(a, p)} for u, p in rows if hw.assigned_to(a, u.id)]


@teacher.put("/{gid}/assignments/{aid}/progress/{uid}")
def give_feedback(gid: int, aid: int, uid: int, body: FeedbackIn, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    if not svc.is_member(db, gid, uid):
        raise HTTPException(404, "Not a member")
    p = db.get(AssignmentProgress, (a.id, uid))
    if not p:
        p = AssignmentProgress(assignment_id=a.id, user_id=uid)
        db.add(p)
    p.feedback, p.grade = body.feedback.strip(), (body.grade or "").strip() or None
    p.reviewed_at = utcnow() if (p.feedback or p.grade) else None
    db.commit()
    return svc.progress_out(p)


@teacher.get("/{gid}/assignments/{aid}/report")
def assignment_report(gid: int, aid: int, basis: str = Query("best", pattern="^(best|first|last)$"), user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """Everything about one homework: who did it, scores, time, and a question-by-question analysis of mistakes."""
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    n = len(hw.assignees(a, hw.member_ids(db, gid)))
    return {"assignment": svc.assignment_out(a, counts=(0, n)), **hw.assignment_report(db, g, a, basis)}


@teacher.get("/{gid}/assignments/{aid}/students/{uid}")
def student_attempts(gid: int, aid: int, uid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """One student's work on one homework: every attempt with every answer and the time spent."""
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    if not svc.is_member(db, gid, uid):
        raise HTTPException(404, "Not a member")
    u = db.get(User, uid)
    p = db.get(AssignmentProgress, (a.id, uid))
    return {
        "student": _person(u), "progress": {**svc.progress_out(p), "status": hw.status_of(a, p), "attemptsAllowed": hw.attempts_allowed(a, p)},
        "attempts": [hw.attempt_out(x) for x in hw.attempts_of(db, a.id, uid)],
    }


@teacher.post("/{gid}/assignments/{aid}/students/{uid}/reopen")
def reopen(gid: int, aid: int, uid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    """Send the homework back: it shows as not done again, and a practice set gets one more try."""
    g = svc.group_for_staff(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    if not svc.is_member(db, gid, uid) or not hw.assigned_to(a, uid):
        raise HTTPException(404, "Not assigned to this student")
    p = db.get(AssignmentProgress, (a.id, uid))
    if not p:
        p = AssignmentProgress(assignment_id=a.id, user_id=uid, comment="")
        db.add(p)
    p.done_at = None
    if a.max_attempts:
        used = len(hw.attempts_of(db, a.id, uid))
        allowed = hw.attempts_allowed(a, p) or 0
        if used >= allowed:
            p.extra_attempts = (p.extra_attempts or 0) + (used - allowed + 1)
    db.commit()
    return {**svc.progress_out(p), "status": hw.status_of(a, p), "attemptsAllowed": hw.attempts_allowed(a, p)}


@teacher.get("/{gid}/gradebook")
def gradebook(gid: int, user: User = Depends(staff_user), db: Session = Depends(get_db)):
    return hw.gradebook(db, svc.group_for_staff(db, gid, user))


# =====================================================================  student side
@student.get("")
def my_classes(user: User = Depends(current_user), db: Session = Depends(get_db)):
    groups = db.scalars(
        select(Group).join(GroupMember, GroupMember.group_id == Group.id).where(GroupMember.user_id == user.id, Group.is_archived.is_(False)).order_by(Group.name)
    ).all()
    ids = [g.id for g in groups]
    counts = dict(db.execute(select(GroupMember.group_id, func.count()).where(GroupMember.group_id.in_(ids)).group_by(GroupMember.group_id)).all()) if ids else {}
    teachers = {u.id: u for u in db.scalars(select(User).where(User.id.in_({g.teacher_id for g in groups})))} if groups else {}
    upcoming = svc.next_lessons(db, ids)
    open_hw: dict[int, int] = {}
    if ids:
        for a in db.scalars(
            select(Assignment).outerjoin(AssignmentProgress, and_(AssignmentProgress.assignment_id == Assignment.id, AssignmentProgress.user_id == user.id))
            .where(Assignment.group_id.in_(ids), AssignmentProgress.done_at.is_(None))
        ):
            if hw.assigned_to(a, user.id):
                open_hw[a.group_id] = open_hw.get(a.group_id, 0) + 1
    out = []
    for g in groups:
        o = svc.group_out(g, teacher=teachers.get(g.teacher_id), members=counts.get(g.id, 0), next_lesson=upcoming.get(g.id))
        o["openHomework"] = open_hw.get(g.id, 0)
        out.append(o)
    return out


@student.get("/overview")
def overview(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """What a student sees on the home screen: the next lessons and the homework still to do."""
    gids = [g for (g,) in db.execute(select(GroupMember.group_id).join(Group, Group.id == GroupMember.group_id).where(GroupMember.user_id == user.id, Group.is_archived.is_(False)))]
    if not gids:
        return {"lessons": [], "homework": [], "openHomework": 0}
    names = dict(db.execute(select(Group.id, Group.name).where(Group.id.in_(gids))).all())
    now = datetime.now(timezone.utc)
    lessons = db.scalars(
        select(Lesson).where(Lesson.group_id.in_(gids), Lesson.starts_at >= now - timedelta(minutes=30), Lesson.is_cancelled.is_(False)).order_by(Lesson.starts_at).limit(4)
    ).all()
    todo = [a for a in db.execute(
        select(Assignment).outerjoin(AssignmentProgress, and_(AssignmentProgress.assignment_id == Assignment.id, AssignmentProgress.user_id == user.id))
        .where(Assignment.group_id.in_(gids), AssignmentProgress.done_at.is_(None))
        .order_by(Assignment.due_at.is_(None), Assignment.due_at, Assignment.created_at.desc())
    ).scalars().all() if hw.assigned_to(a, user.id)]
    return {
        "lessons": [{**svc.lesson_out(l), "groupName": names[l.group_id]} for l in lessons],
        "homework": [{"id": a.id, "groupId": a.group_id, "groupName": names[a.group_id], "title": a.title, "dueAt": ms(a.due_at), "practice": a.practice or None, "maxAttempts": a.max_attempts, "showAnswers": a.show_answers or "submit"} for a in todo[:6]],
        "openHomework": len(todo),
    }


@student.post("/join")
def join(body: JoinIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.is_staff:
        raise HTTPException(400, "Groups are managed from the Classes page")
    g = db.scalar(select(Group).where(Group.join_code == body.code.strip().upper()))
    if not g or g.is_archived or not g.allow_join:
        raise HTTPException(404, "This code is not valid. Ask your teacher for a new one.")
    if not svc.is_member(db, g.id, user.id):
        db.add(GroupMember(group_id=g.id, user_id=user.id))
        db.commit()
    return {"id": g.id, "name": g.name}


@student.get("/{gid}")
def class_detail(gid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    g = svc.group_for_member(db, gid, user)
    n = db.scalar(select(func.count()).select_from(GroupMember).where(GroupMember.group_id == gid)) or 0
    now = datetime.now(timezone.utc)
    lessons = db.scalars(select(Lesson).where(Lesson.group_id == gid, Lesson.starts_at >= now - timedelta(days=45)).order_by(Lesson.starts_at)).all()
    assignments = [a for a in db.scalars(select(Assignment).where(Assignment.group_id == gid).order_by(Assignment.created_at.desc())) if hw.assigned_to(a, user.id)]
    mine = {p.assignment_id: p for p in db.scalars(select(AssignmentProgress).where(AssignmentProgress.user_id == user.id, AssignmentProgress.assignment_id.in_([a.id for a in assignments])))} if assignments else {}
    out = svc.group_out(g, teacher=db.get(User, g.teacher_id), members=n, next_lesson=svc.next_lessons(db, [gid]).get(gid))
    mine_att = att.marks_for(db, [l.id for l in lessons], [user.id])
    out["lessons"] = [{**svc.lesson_out(l), "myAttendance": (mine_att[(l.id, user.id)].status if (l.id, user.id) in mine_att else None)} for l in lessons]
    out["attendance"] = att.member_rates(db, gid, [user.id])[user.id]
    attempts: dict[int, int] = {}
    for (aid,) in db.execute(select(HomeworkAttempt.assignment_id).where(HomeworkAttempt.user_id == user.id, HomeworkAttempt.assignment_id.in_([a.id for a in assignments] or [-1]))):
        attempts[aid] = attempts.get(aid, 0) + 1
    out["assignments"] = []
    for a in assignments:
        o = svc.assignment_out(a, mine.get(a.id))
        o["mine"]["attempts"] = attempts.get(a.id, 0)
        o["mine"]["status"] = hw.status_of(a, mine.get(a.id))
        out["assignments"].append(o)
    return out


@student.get("/{gid}/assignments/{aid}/attempts")
def my_attempts(gid: int, aid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """The student's own runs of a homework practice set; answers are revealed according to the teacher's setting."""
    g = svc.group_for_member(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    if not hw.assigned_to(a, user.id):
        raise HTTPException(404, "Assignment not found")
    reveal = hw.reveal_answers(a)
    p = db.get(AssignmentProgress, (a.id, user.id))
    return {
        "revealAnswers": reveal, "showAnswers": a.show_answers or "submit", "attemptsAllowed": hw.attempts_allowed(a, p),
        "attempts": [hw.attempt_out(x, reveal) for x in hw.attempts_of(db, a.id, user.id)],
    }


@student.post("/{gid}/leave", status_code=204)
def leave(gid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    svc.group_for_member(db, gid, user)
    db.execute(delete(GroupMember).where(GroupMember.group_id == gid, GroupMember.user_id == user.id))
    db.commit()
    return Response(status_code=204)


@student.put("/{gid}/assignments/{aid}/progress")
def set_progress(gid: int, aid: int, body: MyProgressIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    g = svc.group_for_member(db, gid, user)
    a = svc.assignment_in_group(db, g, aid)
    if not hw.assigned_to(a, user.id):
        raise HTTPException(404, "Assignment not found")
    p = db.get(AssignmentProgress, (a.id, user.id))
    if not p:
        p = AssignmentProgress(assignment_id=a.id, user_id=user.id)
        db.add(p)
    p.comment = body.comment.strip()
    if body.done and not p.done_at:
        p.done_at = utcnow()
    elif not body.done:
        p.done_at = None
    db.commit()
    return svc.progress_out(p)


# =====================================================================  files
@files.get("/{fid}")
def download(fid: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    f = db.get(AssignmentFile, fid)
    a = db.get(Assignment, f.assignment_id) if f else None
    g = db.get(Group, a.group_id) if a else None
    if not f or not g or not (svc.can_manage(user, g) or (not g.is_archived and svc.is_member(db, g.id, user.id))):
        raise HTTPException(404, "File not found")
    path = svc.files_dir() / f.stored
    if not path.is_file():
        raise HTTPException(404, "File is no longer available")
    return FileResponse(
        path, media_type=f.mime, filename=f.name, content_disposition_type="inline" if f.mime in svc.INLINE_MIME else "attachment",
        headers={"Cache-Control": "private, max-age=3600"},
    )
