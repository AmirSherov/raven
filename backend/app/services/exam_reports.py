import csv
import io
from collections import defaultdict

from sqlalchemy import select

from ..database import utcnow
from ..models import User
from ..models.exam import Exam, ExamEvent, Participant
from ..schemas.base import ms
from . import exam_followup, exams as svc
from .grading import is_correct


def summary(e):
    return dict(
        id=e.id,
        groupId=e.group_id,
        title=e.title,
        format=e.format,
        status=e.status,
        scheduledAt=ms(e.scheduled_at),
        startsAt=ms(e.starts_at),
        endsAt=ms(e.ends_at),
        pausedAt=ms(e.paused_at),
        modules=e.modules,
        rules=e.rules,
        published=bool(e.results_published_at),
    )


def person(p, name=None, scores=False):
    return dict(
        userId=p.user_id,
        name=name,
        status=p.status,
        current=p.current,
        answered=p.answered,
        extraSeconds=p.extra_seconds,
        device=p.device,
        lastSeen=ms(p.last_seen_at),
        connection=p.connection,
        reason=p.disqualify_reason,
        disqualifiedAt=ms(p.disqualified_at),
        restoredAt=ms(p.restored_at),
        violations=p.violations_count,
        navAttempts=p.nav_attempts,
        startedAt=ms(p.started_at),
        finishedAt=ms(p.finished_at),
        score=p.score if scores else None,
        rank=p.rank if scores else None,
    )


def events(db, e, uid=None, limit=None):
    stmt = select(ExamEvent).where(ExamEvent.exam_id == e.id)
    if uid:
        stmt = stmt.where(
            (ExamEvent.user_id == uid) | (ExamEvent.user_id.is_(None) & (ExamEvent.kind == "message"))
        )
    if limit:
        stmt = stmt.order_by(ExamEvent.id.desc()).limit(limit)
    else:
        stmt = stmt.order_by(ExamEvent.id.desc())
    return [dict(id=v.id, kind=v.kind, at=ms(v.at), userId=v.user_id, **v.detail) for v in db.scalars(stmt)]


def names(db, eid):
    return dict(db.execute(select(User.id, User.name).join(Participant).where(Participant.exam_id == eid)).all())


def state(db, e, p):
    people = svc.roster(db, e)
    out = dict(
        **summary(e),
        phase=svc.phase(e, p),
        ready=sum(x.status in svc.ACTIVE for x in people),
        count=sum(m["count"] for m in e.modules),
    )
    if p:
        out.update(me=person(p), events=events(db, e, p.user_id, 20))
    else:
        labels = names(db, e.id)
        rows = []
        for x in people:
            row = person(x, labels[x.user_id], e.status == "finished")
            if e.rules["liveAccuracy"] and x.answered and e.status in ("running", "paused"):
                row["correct"] = sum(is_correct(*svc.original(i)) for i in svc.items(db, x))
            rows.append(row)
        out.update(people=rows, code=e.join_code, events=events(db, e, limit=150), config=e.blueprint)
    out["serverNow"] = ms(utcnow())
    return out


def review(db, e, p):
    return dict(
        **person(p, scores=True),
        focus=exam_followup.focus(exam_followup.skill_stats(exam_followup.graded(db, p))) if p.score else [],
        items=[svc.render(i, True) for i in svc.items(db, p)],
        events=events(db, e, p.user_id),
    )


def result(db, e, p=None):
    people = sorted(svc.roster(db, e), key=lambda x: x.rank or 999999)
    labels = names(db, e.id)
    if p:
        svc.require(e.results_published_at and p.status == "submitted", "Results unavailable", 403)
        out = review(db, e, p)
        out["practice"] = exam_followup.last_practice(db, p.user_id, e.id)
        if e.rules["leaderboard"] == "off":
            out["rank"] = None
        else:
            out["ranked"] = sum(bool(x.rank) for x in people)
            if e.rules["leaderboard"] == "names":
                out["board"] = [
                    dict(name=labels[x.user_id], rank=x.rank, total=x.score["total"]) for x in people if x.rank
                ]
        return out
    prev = db.scalar(
        select(Exam)
        .where(Exam.group_id == e.group_id, Exam.status == "finished", Exam.starts_at < e.starts_at)
        .order_by(Exam.starts_at.desc())
    )
    old = {x.user_id: x.score["total"] for x in svc.roster(db, prev) if x.score} if prev else {}
    rows, positions, skills = [], {}, {}
    distribution = defaultdict(int)
    for x in people:
        row = person(x, labels[x.user_id], True)
        rows.append(row)
        if not x.rank:
            continue
        total = x.score["total"]
        distribution[total] += 1
        if x.user_id in old:
            row["delta"] = total - old[x.user_id]
        for i in svc.items(db, x):
            q, a = svc.original(i)
            key = i.question_id if e.format == "fixed" else str(i.position + 1)
            for group, k in [(positions, key), (skills, i.slot["skill"])]:
                r = group.setdefault(
                    k,
                    dict(
                        skill=i.slot["skill"],
                        difficulty=i.slot["difficulty"],
                        correct=0,
                        count=0,
                        substitutions=0,
                    ),
                )
                r["count"] += 1
                r["correct"] += int(is_correct(q, a))
                r["substitutions"] += int(q.difficulty != i.slot["difficulty"])
    return dict(
        rows=rows,
        distribution=distribution,
        positions=positions,
        skills=skills,
        focus=exam_followup.focus(skills),
        events=events(db, e),
        previous=prev.title if prev else None,
    )


def protocol(report):
    out = io.StringIO()
    writer = csv.writer(out)

    def safe(s):
        return "'" + s if s.lstrip().startswith(("=", "+", "@", "-")) else s

    writer.writerow(
        ["Rank", "Name", "Status", "Total", "RW", "Math", "Correct", "Count", "Seconds", "Events (UTC ms)"]
    )
    for row in report["rows"]:
        score = row["score"] or {}
        history = [
            f"{v['at']} {v['kind']} {v.get('action', '')} {v.get('detail', '')}"
            for v in report["events"]
            if v["userId"] == row["userId"]
        ]
        seconds = (
            ((row["finishedAt"] or row["disqualifiedAt"] or row["startedAt"]) - row["startedAt"]) // 1000
            if row["startedAt"]
            else ""
        )
        writer.writerow(
            [
                row["rank"],
                safe(row["name"]),
                row["status"],
                *(score.get(k) for k in ("total", "rw", "math", "correct", "count")),
                seconds,
                " | ".join(history),
            ]
        )
    return "\ufeff" + out.getvalue()
