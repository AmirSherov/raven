"""Attendance register: who came to each lesson, per-student and per-lesson totals."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Attendance, Group, GroupMember, Lesson, User
from ..schemas.base import ms

STATUSES = ("present", "late", "absent", "excused")


def summary(statuses: list[str]) -> dict:
    """Counts per status and the attendance rate: (present + late) / (present + late + absent); excused absences do not count against it."""
    out = {k: 0 for k in STATUSES}
    for s in statuses:
        if s in out:
            out[s] += 1
    base = out["present"] + out["late"] + out["absent"]
    out["marked"] = sum(out[k] for k in STATUSES)
    out["rate"] = round(100 * (out["present"] + out["late"]) / base) if base else None
    return out


def held_lessons(db: Session, gid: int, limit: int = 200) -> list[Lesson]:
    """Lessons that already started (today's included), oldest first; cancelled ones are left out."""
    soon = datetime.now(timezone.utc) + timedelta(minutes=15)
    rows = db.scalars(
        select(Lesson).where(Lesson.group_id == gid, Lesson.starts_at <= soon, Lesson.is_cancelled.is_(False)).order_by(Lesson.starts_at.desc()).limit(limit)
    ).all()
    return list(reversed(rows))


def marks_for(db: Session, lesson_ids: list[int], user_ids: list[int] | None = None) -> dict[tuple[int, int], Attendance]:
    if not lesson_ids:
        return {}
    stmt = select(Attendance).where(Attendance.lesson_id.in_(lesson_ids))
    if user_ids is not None:
        stmt = stmt.where(Attendance.user_id.in_(user_ids or [-1]))
    return {(a.lesson_id, a.user_id): a for a in db.scalars(stmt)}


def lesson_counts(db: Session, lesson_ids: list[int], user_ids: list[int]) -> dict[int, dict]:
    marks = marks_for(db, lesson_ids, user_ids)
    per: dict[int, list[str]] = {lid: [] for lid in lesson_ids}
    for (lid, _), a in marks.items():
        per[lid].append(a.status)
    return {lid: summary(v) for lid, v in per.items()}


def member_rates(db: Session, gid: int, user_ids: list[int]) -> dict[int, dict]:
    """Attendance summary of every student over the group's held lessons."""
    lessons = held_lessons(db, gid)
    marks = marks_for(db, [l.id for l in lessons], user_ids)
    per: dict[int, list[str]] = {u: [] for u in user_ids}
    for (_, uid), a in marks.items():
        per.setdefault(uid, []).append(a.status)
    return {u: summary(per.get(u, [])) for u in user_ids}


def register(db: Session, g: Group) -> dict:
    lessons = held_lessons(db, g.id)
    members = db.execute(
        select(User, GroupMember.joined_at).join(GroupMember, GroupMember.user_id == User.id).where(GroupMember.group_id == g.id)
    ).unique().all()
    members = sorted(members, key=lambda x: x[0].name.lower())
    uids = [u.id for u, _ in members]
    marks = marks_for(db, [l.id for l in lessons], uids)
    students = []
    for u, joined in members:
        cells, statuses = {}, []
        for l in lessons:
            a = marks.get((l.id, u.id))
            if a:
                cells[l.id] = {"status": a.status, "note": a.note}
                statuses.append(a.status)
            elif joined and l.starts_at + timedelta(minutes=l.duration) < joined:
                cells[l.id] = {"status": None, "beforeJoin": True}
        # longest run of consecutive absences up to the latest lesson
        streak = 0
        for l in reversed(lessons):
            a = marks.get((l.id, u.id))
            if a is None:
                continue
            if a.status != "absent":
                break
            streak += 1
        students.append({
            "id": u.id, "name": u.name, "email": u.email, "avatarUrl": f"/media/avatars/{u.avatar}" if u.avatar else None,
            "joinedAt": ms(joined), "cells": cells, "summary": summary(statuses), "absentStreak": streak,
        })
    lesson_rows = []
    for l in lessons:
        st = [marks[(l.id, u)].status for u in uids if (l.id, u) in marks]
        lesson_rows.append({"id": l.id, "title": l.title, "startsAt": ms(l.starts_at), "duration": l.duration, "summary": summary(st)})
    all_marks = [a.status for a in marks.values()]
    return {
        "lessons": lesson_rows, "students": students, "summary": summary(all_marks),
        "unmarked": sum(1 for r in lesson_rows if r["summary"]["marked"] == 0),
    }


def lesson_sheet(db: Session, g: Group, l: Lesson) -> list[dict]:
    members = db.execute(
        select(User, GroupMember.joined_at).join(GroupMember, GroupMember.user_id == User.id).where(GroupMember.group_id == g.id)
    ).unique().all()
    marks = marks_for(db, [l.id], [u.id for u, _ in members])
    out = []
    for u, joined in sorted(members, key=lambda x: x[0].name.lower()):
        a = marks.get((l.id, u.id))
        out.append({
            "id": u.id, "name": u.name, "avatarUrl": f"/media/avatars/{u.avatar}" if u.avatar else None,
            "status": a.status if a else None, "note": a.note if a else "", "joinedAt": ms(joined),
        })
    return out


def student_attendance(db: Session, gid: int, uid: int, limit: int = 30) -> dict:
    lessons = held_lessons(db, gid)
    marks = marks_for(db, [l.id for l in lessons], [uid])
    rows = [{
        "id": l.id, "title": l.title, "startsAt": ms(l.starts_at),
        "status": marks[(l.id, uid)].status if (l.id, uid) in marks else None,
        "note": marks[(l.id, uid)].note if (l.id, uid) in marks else "",
    } for l in lessons]
    return {"summary": summary([m.status for m in marks.values()]), "lessons": list(reversed(rows))[:limit]}
