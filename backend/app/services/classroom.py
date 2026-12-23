"""Shared helpers for the classroom routers: access checks, serialisers, file storage."""
import re
import secrets
from datetime import date, datetime, timedelta, timezone
from itertools import zip_longest
from zoneinfo import ZoneInfo

from fastapi import HTTPException, UploadFile
from sqlalchemy import Integer, cast, func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import ActivityDay, Assignment, AssignmentFile, AssignmentProgress, Attempt, Group, GroupMember, HomeworkAttempt, Lesson, Mistake, Question, TestSession, User
from ..schemas.base import ms
from . import homework as hw
from . import attendance as att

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
        "practice": a.practice or None, "assigneeIds": a.assignee_ids or None, "maxAttempts": a.max_attempts,
        "showAnswers": a.show_answers or "submit",
    }
    if mine is not None or counts is None:
        out["mine"] = progress_out(mine)
        out["mine"]["attemptsAllowed"] = hw.attempts_allowed(a, mine)
        out["revealAnswers"] = hw.reveal_answers(a)
    if counts is not None:
        out["doneCount"], out["total"] = counts
    return out


def progress_out(p: AssignmentProgress | None) -> dict:
    if not p:
        return {"done": False, "doneAt": None, "comment": "", "feedback": "", "grade": None, "score": None, "extraAttempts": 0, "reviewedAt": None}
    return {
        "done": p.done_at is not None, "doneAt": ms(p.done_at), "comment": p.comment, "feedback": p.feedback, "grade": p.grade, "score": p.score,
        "extraAttempts": p.extra_attempts or 0, "reviewedAt": ms(p.reviewed_at),
    }


# ---------- practice sets attached to homework ----------
def build_practice(db: Session, spec) -> dict:
    """Resolve a PracticeSpec into a stored question set (explicit qids are validated, filters are sampled)."""
    if spec.kind in ("full", "half"):
        from .blueprint import practice_questions
        qids = practice_questions(db, spec.kind, spec.difficulty)
        if not qids:
            raise HTTPException(422, "No questions match this practice set")
        return {
            "kind": spec.kind, "qids": qids, "count": len(qids), "minutes": spec.minutes or (134 if spec.kind == "full" else 67),
            "section": "full", "domain": None, "skill": None, "difficulty": spec.difficulty,
        }
    if spec.qids:
        wanted = list(dict.fromkeys(spec.qids))
        found = set(db.scalars(select(Question.id).where(Question.id.in_(wanted), Question.is_active, Question.exam_only.is_not(True))))
        qids = [q for q in wanted if q in found]
    else:
        stmt = select(Question.id).where(Question.is_active, Question.exam_only.is_not(True))
        if spec.difficulty != "all":
            stmt = stmt.where(Question.difficulty == spec.difficulty)
        if spec.skills:
            pools = [list(db.scalars(stmt.where(Question.skill_id == k).order_by(func.random()).limit(spec.count))) for k in dict.fromkeys(spec.skills)]
            qids = [q for row in zip_longest(*pools) for q in row if q][:spec.count]
            if not qids:
                raise HTTPException(422, "No questions match this practice set")
            return {"kind": "set", "qids": qids, "count": len(qids), "minutes": spec.minutes, "section": "all", "domain": None, "skill": None,
                    "skills": list(dict.fromkeys(spec.skills)), "difficulty": spec.difficulty, "picked": False}
        if spec.section != "all":
            stmt = stmt.where(Question.section == spec.section)
        if spec.domain:
            stmt = stmt.where(Question.domain_id == spec.domain)
        if spec.skill:
            stmt = stmt.where(Question.skill_id == spec.skill)
        qids = list(db.scalars(stmt.order_by(func.random()).limit(spec.count)))
    if not qids:
        raise HTTPException(422, "No questions match this practice set")
    return {
        "kind": "set", "qids": qids, "count": len(qids), "minutes": spec.minutes, "section": spec.section, "domain": spec.domain,
        "skill": spec.skill, "difficulty": spec.difficulty, "picked": bool(spec.qids),
    }


def skill_stats_for(db: Session, user_ids: list[int]) -> dict[str, dict]:
    """Accuracy per skill (latest answer to each question) across the given students."""
    if not user_ids:
        return {}
    out: dict[str, dict] = {}
    rows = db.execute(
        select(Question.skill_id, Attempt.user_id, func.count(), func.sum(cast(Attempt.last_correct, Integer)))
        .select_from(Attempt).join(Question, Question.id == Attempt.question_id).where(Attempt.user_id.in_(user_ids)).group_by(Question.skill_id, Attempt.user_id)
    ).all()
    for skill, uid, n, k in rows:
        o = out.setdefault(skill, {"attempted": 0, "correct": 0, "students": 0, "perStudent": {}})
        o["attempted"] += int(n)
        o["correct"] += int(k or 0)
        o["students"] += 1
        o["perStudent"][uid] = round(100 * int(k or 0) / int(n)) if n else None
    return out


def student_report(db: Session, g: Group, u: User) -> dict:
    """Everything a teacher needs to understand one student's progress."""
    stats = member_stats(db, g.id, [u.id])[u.id]
    skills = {k: {"attempted": v["attempted"], "correct": v["correct"]} for k, v in skill_stats_for(db, [u.id]).items()}
    tests = db.scalars(
        select(TestSession).where(TestSession.user_id == u.id, TestSession.status == "done", TestSession.score.isnot(None))
        .order_by(TestSession.finished_at.desc()).limit(30)
    ).all()
    from ..models.exam import Exam, Participant
    history = [{"id": t.id, "title": (t.config or {}).get("title") or "", "finishedAt": ms(t.finished_at), "score": t.score, "elapsed": t.elapsed} for t in tests]
    for exam, p in db.execute(select(Exam, Participant).join(Participant).where(
            Exam.group_id == g.id, Participant.user_id == u.id, Participant.rank.is_not(None))):
        history.append(dict(id=f"exam-{exam.id}", title=exam.title, exam=True, rank=p.rank, violations=p.violations_count+p.nav_attempts, finishedAt=ms(p.finished_at),
                            score=p.score, elapsed=int((p.finished_at-p.started_at).total_seconds())))
    history.sort(key=lambda x: x["finishedAt"] or 0, reverse=True)
    since = date.today() - timedelta(days=182)
    activity = [d.isoformat() for d in db.scalars(select(ActivityDay.day).where(ActivityDay.user_id == u.id, ActivityDay.day >= since).order_by(ActivityDay.day))]
    mistakes = dict(db.execute(
        select(Question.skill_id, func.count()).select_from(Mistake).join(Question, Question.id == Mistake.question_id).where(Mistake.user_id == u.id).group_by(Question.skill_id)
    ).all())
    hw_rows = [(a, pr) for a, pr in db.execute(
        select(Assignment, AssignmentProgress).outerjoin(AssignmentProgress, (AssignmentProgress.assignment_id == Assignment.id) & (AssignmentProgress.user_id == u.id))
        .where(Assignment.group_id == g.id).order_by(Assignment.created_at.desc())
    ).all() if hw.assigned_to(a, u.id)]
    atts = list(db.scalars(select(HomeworkAttempt).where(HomeworkAttempt.user_id == u.id, HomeworkAttempt.assignment_id.in_([a.id for a, _ in hw_rows] or [-1])).order_by(HomeworkAttempt.finished_at)))
    att_count: dict[int, int] = {}
    for x in atts:
        att_count[x.assignment_id] = att_count.get(x.assignment_id, 0) + 1
    # Questions this student got wrong in homework (latest attempt of each assignment), newest first.
    latest: dict[int, HomeworkAttempt] = {}
    for x in atts:
        latest[x.assignment_id] = x
    titles = {a.id: a.title for a, _ in hw_rows}
    hw_mistakes = []
    for x in sorted(latest.values(), key=lambda z: z.finished_at, reverse=True):
        for ans in x.answers or []:
            if not ans.get("ok"):
                hw_mistakes.append({"qid": ans["q"], "answer": ans.get("a"), "time": ans.get("t"), "assignmentId": x.assignment_id, "assignment": titles.get(x.assignment_id, ""), "at": ms(x.finished_at)})
    total_q = sum(x.count for x in latest.values())
    total_ok = sum(x.correct for x in latest.values())
    timed = [a.get("t") for x in latest.values() for a in (x.answers or []) if a.get("t")]
    p = u.profile
    return {
        "id": u.id, "name": u.name, "email": u.email, "avatarUrl": f"/media/avatars/{u.avatar}" if u.avatar else None,
        "goal": p.goal if p else None, "examDate": p.exam_date.isoformat() if p and p.exam_date else None,
        "stats": stats, "skills": skills, "mistakesBySkill": mistakes, "mistakes": sum(mistakes.values()), "activity": activity,
        "tests": history,
        "homework": [{
            "id": a.id, "title": a.title, "dueAt": ms(a.due_at), "createdAt": ms(a.created_at), "practice": bool(a.practice),
            "status": hw.status_of(a, pr), "attempts": att_count.get(a.id, 0), **progress_out(pr),
        } for a, pr in hw_rows],
        "homeworkMistakes": hw_mistakes[:60],
        "attendance": att.student_attendance(db, g.id, u.id),
        "homeworkAccuracy": hw.pct(total_ok, total_q), "homeworkQuestions": total_q,
        "avgSecondsPerQuestion": round(sum(timed) / len(timed)) if timed else None,
    }


def group_insights(db: Session, g: Group) -> dict:
    """Class-wide picture: weakest skills, activity over the last four weeks, students who need attention."""
    uids = [uid for (uid,) in db.execute(select(GroupMember.user_id).where(GroupMember.group_id == g.id))]
    skills = skill_stats_for(db, uids)
    since = date.today() - timedelta(days=27)
    per_day = dict(db.execute(
        select(ActivityDay.day, func.count()).where(ActivityDay.user_id.in_(uids), ActivityDay.day >= since).group_by(ActivityDay.day)
    ).all()) if uids else {}
    days = [(since + timedelta(days=i)) for i in range(28)]
    now = datetime.now(timezone.utc)
    overdue = {uid: st["hwOverdue"] for uid, st in member_stats(db, g.id, uids).items() if st["hwOverdue"]}
    practice = []
    # Filter in Python too: rows written before none_as_null may hold a JSON 'null' instead of SQL NULL.
    sets = [a for a in db.scalars(select(Assignment).where(Assignment.group_id == g.id).order_by(Assignment.created_at.desc()).limit(60)) if a.practice][:12]
    if sets:
        results: dict[int, list[float]] = {}
        for aid, sc in db.execute(select(AssignmentProgress.assignment_id, AssignmentProgress.score).where(
            AssignmentProgress.assignment_id.in_([a.id for a in sets]), AssignmentProgress.score.isnot(None), AssignmentProgress.user_id.in_(uids or [-1]))):
            if sc and sc.get("count"):
                results.setdefault(aid, []).append(100.0 * (sc.get("correct") or 0) / sc["count"])
        for a in sets:
            r = results.get(a.id, [])
            practice.append({"id": a.id, "title": a.title, "avg": round(sum(r) / len(r)) if r else None, "submitted": len(r), "dueAt": ms(a.due_at)})
    return {
        "memberCount": len(uids),
        "skills": {k: {"attempted": v["attempted"], "correct": v["correct"], "students": v["students"], "perStudent": v["perStudent"]} for k, v in skills.items()},
        "activity": [{"day": d.isoformat(), "students": per_day.get(d, 0)} for d in days],
        "overdue": overdue,
        "practice": practice,
    }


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
    group_hw = list(db.scalars(select(Assignment).where(Assignment.group_id == group_id)))
    done_pairs = set(db.execute(
        select(AssignmentProgress.assignment_id, AssignmentProgress.user_id).where(
            AssignmentProgress.assignment_id.in_([a.id for a in group_hw] or [-1]), AssignmentProgress.user_id.in_(user_ids), AssignmentProgress.done_at.isnot(None))
    ).all())
    now = datetime.now(timezone.utc)
    rates = att.member_rates(db, group_id, user_ids)
    out = {}
    for uid in user_ids:
        n, k = ans.get(uid, (0, 0))
        s = scores.get(uid, [])
        mine = [a for a in group_hw if hw.assigned_to(a, uid)]
        out[uid] = {
            "attendance": rates[uid]["rate"], "attended": rates[uid]["present"] + rates[uid]["late"], "absences": rates[uid]["absent"],
            "lessonsMarked": rates[uid]["marked"],
            "hwOverdue": sum(1 for a in mine if a.due_at and a.due_at < now and (a.id, uid) not in done_pairs),
            "answers": n, "accuracy": round(100 * k / n) if n else None, "lastActive": last[uid].isoformat() if uid in last else None,
            "daysActive7": active7.get(uid, 0), "testsDone": len(s), "latestScore": s[-1] if s else None, "bestScore": max(s) if s else None,
            "hwDone": sum(1 for a in mine if (a.id, uid) in done_pairs), "hwTotal": len(mine),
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
