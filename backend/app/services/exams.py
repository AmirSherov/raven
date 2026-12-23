"""Server clock and transactional transitions shared by HTTP, WebSocket and scheduler."""

import asyncio
import logging
import secrets
from datetime import timedelta
from functools import wraps
from threading import RLock
from types import SimpleNamespace

from fastapi import HTTPException
from sqlalchemy import select

from ..database import SessionLocal, utcnow
from ..models import GroupMember
from ..models.exam import Exam, ExamEvent, ExamItem, Participant
from ..schemas.base import ms
from ..security import decode_access_token
from ..deps import authenticated_user
from . import blueprint
from .exam_bus import bus, notify
from .grading import is_correct, score_session
from .progress import record_answer

ACTIVE = ("ready", "in_progress")
LIVE = ("lobby", "running", "paused")
LOCK = RLock()
log = logging.getLogger(__name__)


def serialized(fn):
    @wraps(fn)
    def run(*args, **kwargs):
        with LOCK:
            return fn(*args, **kwargs)

    return run


def require(condition, message="Invalid exam state", status=409):
    if not condition:
        raise HTTPException(status, message)


def roster(db, e):
    return db.scalars(select(Participant).where(Participant.exam_id == e.id)).all()


def members(db, gid):
    return set(db.scalars(select(GroupMember.user_id).where(GroupMember.group_id == gid)))


def items(db, p):
    return db.scalars(
        select(ExamItem)
        .where(ExamItem.exam_id == p.exam_id, ExamItem.user_id == p.user_id)
        .order_by(ExamItem.position)
    ).all()


def event(db, e, kind, p=None, actor=None, **detail):
    uid = p.user_id if p else None
    db.add(ExamEvent(exam_id=e.id, user_id=uid, by_user_id=actor, kind=kind, detail=detail))
    notify(db, e.id, "participant.violation" if "action" in detail else kind, uid)
    if kind in ("lobby.update", "exam.starting", "exam.ended", "exam.cancelled", "results.published"):
        for member in roster(db, e):
            notify(db, 0, "overview.update", member.user_id)
    if p and kind in ("joined", "ready", "left", "kick", "admit"):
        notify(db, e.id, "lobby.update")


def active(db, uid):
    return db.execute(
        select(Exam, Participant)
        .join(Participant)
        .where(Participant.user_id == uid, Participant.status.in_(ACTIVE), Exam.status.in_(LIVE))
    ).first()


def deadline(e, p=None):
    return e.ends_at + timedelta(seconds=p.extra_seconds if p else 0) if e.ends_at else None


def phase(e, p=None, now=None):
    now = e.paused_at or now or utcnow()
    if not e.starts_at or e.status not in ("running", "paused"):
        return None
    at = e.starts_at + timedelta(seconds=e.paused_total_sec)
    if now < at:
        return dict(index=-1, section="countdown", endsAt=ms(at))
    for i, m in enumerate(e.modules):
        end = deadline(e, p) if i == len(e.modules) - 1 else at + timedelta(seconds=m["seconds"])
        if now < end:
            return dict(index=i, section=m["section"], startsAt=ms(at), endsAt=ms(end))
        at = end
    return dict(index=-2, section="ended", endsAt=ms(at))


def open_room(db, e, at):
    require(e.status in ("draft", "scheduled"))
    if e.assignee_ids is None:
        for uid in members(db, e.group_id) - {p.user_id for p in roster(db, e)}:
            db.add(Participant(exam_id=e.id, user_id=uid))
        db.flush()
    e.join_code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
    e.status, e.lobby_opened_at = "lobby", at
    event(db, e, "lobby.update")


def start(db, e, at=None):
    if e.status in ("running", "paused"):
        return
    require(e.status == "lobby")
    people = roster(db, e)
    enrolled = members(db, e.group_id)
    if e.assignee_ids is None:
        for uid in enrolled - {p.user_id for p in people}:
            p = Participant(exam_id=e.id, user_id=uid)
            people.append(p)
            db.add(p)
        db.flush()
    blueprint.generate(db, e, people)
    db.flush()
    e.status, e.starts_at = "running", at or utcnow() + timedelta(seconds=5)
    e.ends_at = e.starts_at + timedelta(seconds=sum(m["seconds"] for m in e.modules))
    event(db, e, "exam.starting", startsAt=ms(e.starts_at))


def original(i):
    answer = i.answer
    if i.choice_perm and answer is not None:
        answer = str(i.choice_perm[int(answer)])
    return SimpleNamespace(id=i.question_id, **i.snapshot), answer


def render(i, review=False):
    q, a = original(i)
    data = {k: i.snapshot[k] for k in ("type", "prompt", "passage", "section", "table")}
    data.update(
        position=i.position,
        revision=i.revision or 0,
        choices=[q.choices[j] for j in i.choice_perm] or None,
        response=i.answer,
        flagged=bool(i.flagged),
        eliminated=i.eliminated or [],
        timeSpent=i.time_spent,
    )
    if review:
        data.update(
            answer=i.choice_perm.index(int(q.answer)) if i.choice_perm else q.answer,
            explanation=q.explanation,
            correct=is_correct(q, a),
            skill=i.slot["skill"],
            difficulty=q.difficulty,
            requested=i.slot["difficulty"],
        )
    return data


def grade(db, p):
    if p.score:
        return
    pairs = [original(i) for i in items(db, p)]
    p.score = score_session(pairs)
    for q, answer in pairs:
        if answer is not None:
            record_answer(db, p.user_id, q, answer, review=False)
            db.flush()


def rank(people):
    """Places by score; equal results share a place (1, 1, 3)."""
    def result(p):
        return -p.score["total"], -p.score["correct"]

    ranked = sorted((p for p in people if p.score and p.status == "submitted"), key=lambda p: (*result(p), p.user_id))
    for n, p in enumerate(ranked, 1):
        p.rank = ranked[n - 2].rank if n > 1 and result(ranked[n - 2]) == result(p) else n


def finish(db, e, people, now):
    for p in people:
        if p.status == "in_progress":
            p.status, p.finished_at = "submitted", min(now, deadline(e, p))
        elif p.status not in ("submitted", "disqualified"):
            p.status = "absent"
        if p.status == "submitted":
            grade(db, p)
    rank(people)
    e.status, e.paused_at = "finished", None
    e.ends_at = min(now, e.ends_at)
    if e.rules["showResults"] == "now":
        e.results_published_at = now
    event(db, e, "exam.ended")


def violation(db, e, p, kind, detail="", nonce=""):
    if p.status not in ACTIVE:
        if p.status in ("joined", "invited") and kind.startswith("devtools"):
            event(db, e, kind, p, action="log", detail=detail, nonce=nonce)
        return
    now = utcnow()
    action = "log"
    live = e.status == "running" and p.status == "in_progress" and e.starts_at <= now < deadline(e, p)
    if live and kind == "nav_attempt":
        p.nav_attempts += 1
        action = "disqualified" if p.nav_attempts >= 2 else "warning"
    elif live and kind in (
        "blur",
        "hidden",
        "pagehide",
        "fullscreen",
        "second_tab",
        "devtools_attempt",
        "devtools",
        "offline_timeout",
        "heartbeat_missing",
        "blocked_sensitive",
    ):
        limit = e.rules["maxViolations"]
        if kind == "pagehide" and e.rules["allowReentry"]:
            limit = 0
        p.violations_count += int(bool(limit))
        if limit:
            action = "disqualified" if p.violations_count >= limit else "warning"
    elif live and kind == "resize":
        action = "warning"
    if action == "disqualified":
        p.status, p.disqualified_at, p.disqualify_reason = action, now, kind
        notify(db, e.id, "you.disqualified", p.user_id)
    event(
        db,
        e,
        "blocked_request" if kind == "blocked_sensitive" else kind,
        p,
        action=action,
        detail=detail,
        nonce=nonce,
    )


def advance(db, e, now=None):
    now = now or utcnow()
    if e.status == "scheduled" and now >= e.scheduled_at - timedelta(minutes=15):
        open_room(db, e, now)
    if e.status == "lobby" and e.scheduled_at and now >= e.scheduled_at - timedelta(seconds=5):
        try:
            start(db, e, e.scheduled_at)
        except HTTPException as exc:
            # If staff changed the pool after scheduling, leave a usable lobby
            # where the teacher can repair the bank or cancel the exam.
            if exc.status_code != 422:
                raise
            e.scheduled_at = None
            event(db, e, "start_failed", detail=exc.detail)
    if e.status != "running":
        return
    people = roster(db, e)
    for p in people:
        if p.status == "ready" and now >= e.starts_at:
            p.status, p.started_at = "in_progress", e.starts_at
            notify(db, e.id, "exam.started", p.user_id)
        if p.status == "in_progress" and now >= deadline(e, p) + timedelta(seconds=3):
            p.status, p.finished_at = "submitted", deadline(e, p)
            notify(db, e.id, "exam.ended", p.user_id)
    if now >= e.ends_at + timedelta(seconds=3) and not any(p.status == "in_progress" for p in people):
        finish(db, e, people, now)


def heartbeat(db, e, p, signal):
    require(
        {"focus", "visible", "fullscreen", "devtoolsSignals", "route"} <= signal.model_fields_set,
        "Incomplete heartbeat",
        422,
    )
    now = utcnow()
    if p.connection != "online":
        event(db, e, "online", p, seconds=int((now - p.last_seen_at).total_seconds()) if p.last_seen_at else 0)
    p.last_seen_at, p.connection, p.current = now, "online", signal.current
    if p.status != "in_progress":
        return
    reason = (
        "hidden"
        if not signal.visible
        else "blur"
        if not signal.focus
        else "fullscreen"
        if e.rules["fullscreen"] and not signal.fullscreen
        else "devtools"
        if "debugger" in signal.devtoolsSignals or len(set(signal.devtoolsSignals)) > 1
        else "nav_attempt"
        if signal.route != f"#/exam/{e.id}"
        else None
    )
    if (
        p.restored_at
        and (now - p.restored_at).total_seconds() < 15
        and reason in ("fullscreen", "blur", "hidden")
    ):
        return
    if reason:
        previous = db.scalar(
            select(ExamEvent)
            .where(ExamEvent.exam_id == e.id, ExamEvent.user_id == p.user_id, ExamEvent.kind == reason)
            .order_by(ExamEvent.id.desc())
        )
        if not previous or (now - previous.at).total_seconds() > 8:
            violation(db, e, p, reason, ",".join(signal.devtoolsSignals))


def supervise(db, e, now):
    enrolled = members(db, e.group_id)
    for p in roster(db, e):
        if p.status not in (*ACTIVE, "joined"):
            continue
        if p.user_id not in enrolled:
            p.status = "submitted" if p.status == "in_progress" else "absent"
            p.finished_at = now
            event(db, e, "removed", p)
            continue
        last = p.last_seen_at or p.ready_at or p.joined_at or now
        age = (now - last).total_seconds()
        connected = bus.connected(e.id, p.user_id)
        if age > 15 and p.connection == "online":
            p.connection = "offline"
            event(db, e, "offline", p)
        if p.status == "in_progress" and e.status == "running" and p.connection != "timeout":
            age = (now - max(last, p.started_at)).total_seconds()
            if age > (15 if connected else e.rules["offlineGraceSec"]):
                p.connection = "timeout"
                violation(db, e, p, "heartbeat_missing" if connected else "offline_timeout")


@serialized
def tick(previous):
    now = utcnow()
    with SessionLocal() as db:
        ids = list(db.scalars(select(Exam.id).where(Exam.status.in_((*LIVE, "scheduled")))))
        for eid in ids:
            try:
                e = db.get(Exam, eid)
                advance(db, e, now)
                if e.status in LIVE and previous.get((eid, "checked")) != int(now.timestamp()):
                    supervise(db, e, now)
                    previous[eid, "checked"] = int(now.timestamp())
                step = phase(e, now=now)
                if step and previous.get(eid) != step["index"]:
                    notify(
                        db,
                        eid,
                        "exam."
                        + (step["section"] if step["index"] < 0 or step["section"] == "break" else "module"),
                    )
                    previous[eid] = step["index"]
                db.commit()
            except Exception:
                db.rollback()
                log.exception("Exam %s transition failed", eid)


async def scheduler():
    previous = {}
    while True:
        try:
            await asyncio.to_thread(tick, previous)
        except Exception:
            log.exception("Exam scheduler failed")
        await asyncio.sleep(0.2)


@serialized
def check_lock(token, path):
    claims = decode_access_token(token)
    if claims is None:
        return
    with SessionLocal() as db:
        uid, _ = claims
        lock = active(db, uid)
        if not lock or not authenticated_user(db, token):
            return
        e, p = lock
        if path == f"/api/exams/{e.id}" or path.startswith(f"/api/exams/{e.id}/"):
            return
        advance(db, e)
        if p.status in ACTIVE and e.status in LIVE:
            sensitive = path.startswith("/api/questions") or path.startswith("/api/tutor")
            kind = "blocked_sensitive" if sensitive and e.rules["preset"] == "strict" else "blocked_request"
            violation(db, e, p, kind, path[:240])
            db.commit()
            return e.id
        db.commit()
