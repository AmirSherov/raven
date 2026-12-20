"""Shared helpers for the classroom routers: access checks, serialisers, file storage."""
import re
import secrets
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import ActivityDay, Assignment, AssignmentFile, AssignmentProgress, Attempt, Group, GroupMember, Lesson, TestSession, User
from ..schemas.base import ms

MAX_FILE_BYTES = 20 * 1024 * 1024
MAX_FILES_PER_ASSIGNMENT = 10
BLOCKED_EXT = {
    "exe", "bat", "cmd", "com", "msi", "scr", "sh", "ps1", "js", "mjs", "vbs", "jar", "html", "htm", "xhtml", "svg", "php", "dll", "apk",
}
INLINE_MIME = {"application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"}


# ---------- access ----------
def can_manage(user: User, g: Group) -> bool:
    return user.is_admin


def group_for_staff(db: Session, gid: int, user: User) -> Group:
    g = db.get(Group, gid)
    if not g or not can_manage(user, g):
        raise HTTPException(404, "Group not found")
    return g


def is_member(db: Session, gid: int, uid: int) -> bool:
    return db.scalar(select(GroupMember.user_id).where(GroupMember.group_id == gid, GroupMember.user_id == uid)) is not None


def group_for_member(db: Session, gid: int, user: User) -> Group:
    g = db.get(Group, gid)
    if not g or g.is_archived or not is_member(db, gid, user.id):
        raise HTTPException(404, "Group not found")
    return g


def assignment_in_group(db: Session, g: Group, aid: int) -> Assignment:
    a = db.get(Assignment, aid)
    if not a or a.group_id != g.id:
        raise HTTPException(404, "Assignment not found")
    return a


def new_join_code(db: Session) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    while True:
        code = "".join(secrets.choice(alphabet) for _ in range(6))
        if not db.scalar(select(Group.id).where(Group.join_code == code)):
            return code


def zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except Exception:
        return ZoneInfo("UTC")


# ---------- serialisers ----------
def lesson_out(l: Lesson) -> dict:
    return {
        "id": l.id, "groupId": l.group_id, "title": l.title, "startsAt": ms(l.starts_at), "duration": l.duration,
        "meetingUrl": l.meeting_url, "notes": l.notes, "isCancelled": l.is_cancelled,
    }


def file_out(f: AssignmentFile) -> dict:
    return {"id": f.id, "name": f.name, "size": f.size, "mime": f.mime}


def assignment_out(a: Assignment, mine: AssignmentProgress | None = None, counts: tuple[int, int] | None = None) -> dict:
    out = {
        "id": a.id, "groupId": a.group_id, "lessonId": a.lesson_id, "title": a.title, "body": a.body, "links": a.links or [],
        "dueAt": ms(a.due_at), "createdAt": ms(a.created_at), "files": [file_out(f) for f in a.files],
    }
    if mine is not None or counts is None:
        out["mine"] = progress_out(mine)
    if counts is not None:
        out["doneCount"], out["total"] = counts
    return out


def progress_out(p: AssignmentProgress | None) -> dict:
    if not p:
        return {"done": False, "doneAt": None, "comment": "", "feedback": "", "grade": None}
    return {"done": p.done_at is not None, "doneAt": ms(p.done_at), "comment": p.comment, "feedback": p.feedback, "grade": p.grade}


def next_lessons(db: Session, group_ids: list[int]) -> dict[int, Lesson]:
    """Earliest upcoming, non-cancelled lesson of every group (one query)."""
    if not group_ids:
        return {}
    now = datetime.now(timezone.utc) - timedelta(minutes=30)
    rows = db.scalars(
        select(Lesson).where(Lesson.group_id.in_(group_ids), Lesson.starts_at >= now, Lesson.is_cancelled.is_(False)).order_by(Lesson.starts_at)
    ).all()
    out: dict[int, Lesson] = {}
    for l in rows:
        out.setdefault(l.group_id, l)
    return out


def group_out(g: Group, *, teacher: User | None = None, members: int = 0, next_lesson: Lesson | None = None, staff: bool = False) -> dict:
    out = {
        "id": g.id, "name": g.name, "description": g.description, "color": g.color, "schedule": g.schedule or [],
        "timezone": g.timezone, "meetingUrl": g.meeting_url, "isArchived": g.is_archived, "memberCount": members,
        "nextLesson": lesson_out(next_lesson) if next_lesson else None, "createdAt": ms(g.created_at),
        "teacher": {"id": teacher.id, "name": teacher.name} if teacher else None,
    }
    if staff:
        out.update(joinCode=g.join_code, allowJoin=g.allow_join, teacherId=g.teacher_id)
    return out


def member_stats(db: Session, group_id: int, user_ids: list[int]) -> dict[int, dict]:
    """Progress numbers for every student of a group, computed with a handful of grouped queries."""
    if not user_ids:
        return {}
    ans = {u: (int(c), int(k)) for u, c, k in db.execute(
        select(Attempt.user_id, func.sum(Attempt.count), func.sum(Attempt.correct_count)).where(Attempt.user_id.in_(user_ids)).group_by(Attempt.user_id))}
    last = dict(db.execute(select(ActivityDay.user_id, func.max(ActivityDay.day)).where(ActivityDay.user_id.in_(user_ids)).group_by(ActivityDay.user_id)).all())
    week = date.today() - timedelta(days=7)
    active7 = dict(db.execute(select(ActivityDay.user_id, func.count()).where(ActivityDay.user_id.in_(user_ids), ActivityDay.day >= week).group_by(ActivityDay.user_id)).all())
    scores: dict[int, list[int]] = {}
    for uid, sc in db.execute(
        select(TestSession.user_id, TestSession.score).where(TestSession.user_id.in_(user_ids), TestSession.status == "done", TestSession.score.isnot(None)).order_by(TestSession.finished_at)
    ):
        if sc and "total" in sc:
            scores.setdefault(uid, []).append(sc["total"])
    hw_total = db.scalar(select(func.count(Assignment.id)).where(Assignment.group_id == group_id)) or 0
    hw_done = dict(db.execute(
        select(AssignmentProgress.user_id, func.count()).join(Assignment, Assignment.id == AssignmentProgress.assignment_id)
        .where(Assignment.group_id == group_id, AssignmentProgress.user_id.in_(user_ids), AssignmentProgress.done_at.isnot(None)).group_by(AssignmentProgress.user_id)
    ).all())
    out = {}
    for uid in user_ids:
        n, k = ans.get(uid, (0, 0))
        s = scores.get(uid, [])
        out[uid] = {
            "answers": n, "accuracy": round(100 * k / n) if n else None, "lastActive": last[uid].isoformat() if uid in last else None,
            "daysActive7": active7.get(uid, 0), "testsDone": len(s), "latestScore": s[-1] if s else None, "bestScore": max(s) if s else None,
            "hwDone": hw_done.get(uid, 0), "hwTotal": hw_total,
        }
    return out


# ---------- lessons from the weekly timetable ----------
def generate_lessons(db: Session, g: Group, weeks: int) -> int:
    tz = zone(g.timezone)
    today = datetime.now(tz).date()
    existing = {l for (l,) in db.execute(select(Lesson.starts_at).where(Lesson.group_id == g.id, Lesson.starts_at >= datetime.now(timezone.utc) - timedelta(days=1)))}
    created = 0
    for i in range(weeks * 7):
        d = today + timedelta(days=i)
        for slot in g.schedule or []:
            if slot["day"] != d.weekday():
                continue
            hh, mm = map(int, slot["start"].split(":"))
            start = datetime(d.year, d.month, d.day, hh, mm, tzinfo=tz).astimezone(timezone.utc)
            if start < datetime.now(timezone.utc) - timedelta(minutes=slot["duration"]) or start in existing:
                continue
            db.add(Lesson(group_id=g.id, starts_at=start, duration=slot["duration"], meeting_url=g.meeting_url, title=""))
            existing.add(start)
            created += 1
    return created


# ---------- file storage ----------
def files_dir():
    d = get_settings().data_dir / "files"
    d.mkdir(parents=True, exist_ok=True)
    return d


def clean_name(name: str) -> str:
    name = re.sub(r"[\x00-\x1f\\/:*?\"<>|]+", "_", (name or "file").strip()).strip(". ") or "file"
    return name[-150:] if len(name) > 150 else name


async def store_upload(upload: UploadFile) -> tuple[str, str, int]:
    name = clean_name(upload.filename or "file")
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext in BLOCKED_EXT:
        raise HTTPException(400, f"Files of this type (.{ext}) are not allowed")
    stored = secrets.token_hex(16) + (f".{ext}" if re.fullmatch(r"[a-z0-9]{1,8}", ext) else "")
    path = files_dir() / stored
    size = 0
    try:
        with open(path, "wb") as fh:
            while chunk := await upload.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_FILE_BYTES:
                    raise HTTPException(413, "File is too large (max 20 MB)")
                fh.write(chunk)
    except BaseException:
        path.unlink(missing_ok=True)
        raise
    return name, stored, size


def delete_stored(stored: str | None) -> None:
    if not stored or "/" in stored or "\\" in stored or ".." in stored:
        return
    try:
        (files_dir() / stored).unlink(missing_ok=True)
    except OSError:
        pass
