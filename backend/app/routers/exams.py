import asyncio
from datetime import timedelta, timezone

from anyio import CancelScope
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    WebSocket,
    WebSocketDisconnect,
)
from pydantic import ValidationError
from sqlalchemy import delete, select
from starlette.concurrency import run_in_threadpool

from ..database import SessionLocal, get_db, utcnow
from ..deps import bearer, current_user
from ..models import GroupMember, User
from ..models.exam import Exam, ExamItem, Participant
from ..schemas.base import ms
from ..schemas.exam import Action, Answer, Config, Signal
from ..deps import authenticated_user
from ..services import blueprint, classroom
from ..services import exam_reports as report
from ..services import exams as svc
from ..services.exam_bus import bus, notify
from ..services.exams import event, require, serialized

router = APIRouter(prefix="/api", tags=["exams"])


# Release the authentication connection before queuing for the single-worker
# transition lock. Otherwise a burst of requests can exhaust the pool while
# the scheduler owns the lock and is waiting for its own connection.
def identity(creds=Depends(bearer)):
    with SessionLocal() as auth_db:
        return current_user(creds, auth_db)


def staff(user=Depends(identity)):
    require(user.is_staff, "Staff only", 403)
    return user


DB, STAFF, USER = Depends(get_db), Depends(staff), Depends(identity)


def access(db, eid, user, staff=False):
    e = db.get(Exam, eid)
    require(e and user and user.is_active, "Exam unavailable", 404)
    p = None
    if user.is_staff:
        classroom.group_for_staff(db, e.group_id, user)
    else:
        p = db.get(Participant, (eid, user.id))
        require(
            not staff and p and e.status != "draft" and classroom.is_member(db, e.group_id, user.id),
            "Exam unavailable",
            403,
        )
        lock = svc.active(db, user.id)
        require(not lock or lock[0].id == eid, "exam_in_progress", 423)
    svc.advance(db, e)
    db.flush()
    return e, p


def configure(db, e, body):
    require(e.status in ("draft", "scheduled"))
    ids = svc.members(db, e.group_id)
    selected = ids if body.assigneeIds is None else set(body.assigneeIds)
    require(selected and selected <= ids, "Choose members of this group", 422)
    _, e.modules = blueprint.build(body, blueprint.pool(db))
    e.blueprint = body.model_dump(mode="json")
    e.title, e.format, e.assignee_ids = body.title, body.format, body.assigneeIds
    e.rules = body.rules.model_dump()
    if e.rules["maxViolations"] is None:
        e.rules["maxViolations"] = {"strict": 1, "normal": 2, "soft": 0}[body.rules.preset]
    e.scheduled_at = body.scheduledAt
    if e.scheduled_at:
        if not e.scheduled_at.tzinfo:
            e.scheduled_at = e.scheduled_at.replace(tzinfo=timezone.utc)
        require(e.scheduled_at > utcnow(), "Schedule in the future", 422)
        e.status = "scheduled"
    else:
        e.status = "draft"
    db.flush()
    db.execute(delete(Participant).where(Participant.exam_id == e.id))
    db.add_all(Participant(exam_id=e.id, user_id=i) for i in selected)
    for uid in selected:
        notify(db, 0, "overview.update", uid)
    db.commit()
    return report.summary(e)


@router.post("/groups/{gid}/exams", status_code=201)
@serialized
def create(gid: int, body: Config, db=DB, user=STAFF):
    classroom.group_for_staff(db, gid, user)
    e = Exam(group_id=gid, created_by=user.id, status="draft")
    db.add(e)
    return configure(db, e, body)


@router.get("/groups/{gid}/exams")
@serialized
def listing(gid: int, db=DB, user=STAFF):
    classroom.group_for_staff(db, gid, user)
    out = []
    for e in db.scalars(select(Exam).where(Exam.group_id == gid).order_by(Exam.id.desc())):
        svc.advance(db, e)
        people = svc.roster(db, e)
        scores = [p.score["total"] for p in people if p.rank]
        out.append(
            dict(
                **report.summary(e),
                config=e.blueprint,
                participants=len(people),
                average=round(sum(scores) / len(scores)) if scores else None,
                grades={p.user_id: p.score["total"] for p in people if p.rank},
            )
        )
    db.commit()
    return out


@router.get("/groups/{gid}/exam-bank")
def bank(gid: int, db=DB, user=STAFF):
    classroom.group_for_staff(db, gid, user)
    return [
        dict(id=q.id, skill=q.skill_id, difficulty=q.difficulty, prompt=q.prompt, passage=q.passage)
        for q in blueprint.pool(db)
    ]


@router.post("/classes/exams/ticket")
def overview_ticket(user=USER):
    return {"ticket": bus.ticket(0, user.id)}


@router.websocket("/ws/exam-overview")
async def overview(ws: WebSocket, ticket: str = ""):
    uid = bus.consume(0, ticket)
    if not uid:
        return await ws.close(code=4401)
    queue = bus.subscribe(0, uid, False)
    try:
        await ws.accept()
        while True:
            try:
                kind = await asyncio.wait_for(queue.get(), timeout=12)
            except asyncio.TimeoutError:
                kind = "ping"
            await ws.send_json({"type": kind, "serverNow": ms(utcnow())})
    except (WebSocketDisconnect, OSError):
        pass
    finally:
        bus.unsubscribe(queue)


@router.get("/classes/exams")
@serialized
def mine(db=DB, user=USER):
    out = []
    for e, p in db.execute(
        select(Exam, Participant)
        .join(Participant)
        .join(GroupMember, (GroupMember.group_id == Exam.group_id) & (GroupMember.user_id == Participant.user_id))
        .where(Participant.user_id == user.id, Exam.status.notin_(("draft", "cancelled")))
        .order_by(Exam.id.desc())
    ):
        svc.advance(db, e)
        out.append(
            dict(
                **report.summary(e),
                statusMe=p.status,
                publishedAt=ms(e.results_published_at),
                score=p.score if e.results_published_at and p.rank else None,
            )
        )
    db.commit()
    return out


@router.patch("/exams/{eid}")
@serialized
def edit(eid: int, body: dict, db=DB, user=STAFF):
    e, _ = access(db, eid, user)
    try:
        config = Config(**{**e.blueprint, **body})
    except ValidationError as exc:
        raise HTTPException(422, str(exc))
    return configure(db, e, config)


@router.delete("/exams/{eid}")
@serialized
def cancel(eid: int, db=DB, user=STAFF):
    e, _ = access(db, eid, user)
    require(e.status in ("lobby", "draft", "scheduled"))
    e.status = "cancelled"
    for p in svc.roster(db, e):
        p.status = "absent"
    event(db, e, "exam.cancelled", actor=user.id)
    db.commit()
    return report.summary(e)


@router.get("/exams/{eid}")
@router.get("/exams/{eid}/state")
@router.get("/exams/{eid}/monitor")
@serialized
def state(eid: int, request: Request, db=DB, user=USER):
    e, p = access(db, eid, user, request.url.path.endswith("/monitor"))
    db.commit()
    return report.state(db, e, p)


@router.get("/exams/{eid}/results")
@router.get("/exams/{eid}/my-result")
@router.get("/exams/{eid}/export.csv")
@serialized
def result(eid: int, request: Request, db=DB, user=USER):
    path = request.url.path
    e, p = access(db, eid, user, not path.endswith("/my-result"))
    db.commit()
    require(e.status == "finished")
    data = report.result(db, e, p)
    if path.endswith(".csv"):
        return Response(
            report.protocol(data),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=exam-{eid}.csv"},
        )
    return data


@router.get("/exams/{eid}/participants/{uid}")
@serialized
def review(eid: int, uid: int, db=DB, user=STAFF):
    e, _ = access(db, eid, user)
    require(e.status == "finished")
    p = db.get(Participant, (eid, uid))
    require(p, "Unknown participant", 404)
    db.commit()
    return report.review(db, e, p)


@router.post("/exams/{eid}/participants/{uid}/{action}")
@serialized
def individual(eid: int, uid: int, action: str, body: Action = Action(), db=DB, user=STAFF):
    e, _ = access(db, eid, user)
    p = db.get(Participant, (eid, uid))
    require(p, "Unknown participant", 404)
    now = utcnow()
    if action == "kick":
        require(e.status == "lobby")
        p.status = "absent"
    elif action == "admit":
        require(
            e.status == "lobby"
            and p.status in ("joined", "absent")
            and not svc.active(db, uid)
            and classroom.is_member(db, e.group_id, uid)
        )
        p.status, p.ready_at = "ready", now
    elif action == "restore":
        require(p.status == "disqualified" and not svc.active(db, uid))
        require(e.status == "finished" or (e.paused_at or now) < svc.deadline(e, p))
        require(classroom.is_member(db, e.group_id, uid), "Student left the class")
        p.restored_at, p.restored_by, p.last_seen_at = now, user.id, now
        p.connection = "online"
        p.status = "submitted" if e.status == "finished" else "in_progress"
        if e.status == "finished":
            p.finished_at = min(e.ends_at, p.disqualified_at)
            svc.grade(db, p)
            svc.rank(svc.roster(db, e))
        notify(db, eid, "you.restored", uid)
    elif action == "extra-time":
        require(e.status in ("running", "paused") and p.status in (*svc.ACTIVE, "disqualified"))
        p.extra_seconds += body.minutes * 60
        notify(db, eid, "you.time", uid)
    elif action == "finish":
        require(p.status == "in_progress")
        p.status, p.finished_at = "submitted", now
    else:
        raise HTTPException(404)
    event(db, e, action, p, user.id, minutes=body.minutes if action == "extra-time" else None)
    db.commit()
    return report.state(db, e, None)


def join(db, e, p, body):
    require(p and p.status in ("invited", "joined"))
    late = e.rules["lateJoinMinutes"]
    require(
        e.status == "lobby"
        or (
            e.status == "running"
            and (
                utcnow() < e.starts_at
                or (late and utcnow() < min(e.ends_at, e.starts_at + timedelta(minutes=late)))
            )
        ),
        "Room closed",
    )
    if p.status != "joined":
        p.joined_at, p.status = utcnow(), "joined"
        event(db, e, "joined", p)
    if body.device:
        p.device = dict(agent=body.device, width=body.width, touch=body.touch)


@router.post("/exams/join")
@serialized
def by_code(body: dict, db=DB, user=USER):
    eid = db.scalar(select(Exam.id).where(Exam.join_code == str(body.get("code", "")).strip().upper()))
    require(eid, "Unknown room", 404)
    e, p = access(db, eid, user)
    join(db, e, p, Action())
    db.commit()
    return report.summary(e)


@router.get("/exams/{eid}/paper")
@serialized
def paper(eid: int, db=DB, user=USER):
    e, p = access(db, eid, user)
    step = svc.phase(e, p)
    require(p and p.status == "in_progress" and e.status == "running" and step["index"] >= 0)
    rows = db.scalars(
        select(ExamItem)
        .where(ExamItem.exam_id == eid, ExamItem.user_id == user.id, ExamItem.module_index == step["index"])
        .order_by(ExamItem.position)
    ).all()
    db.commit()
    return dict(module=step["index"], items=[svc.render(i) for i in rows])


@router.put("/exams/{eid}/paper/{position}")
@serialized
def answer(eid: int, position: int, body: Answer, db=DB, user=USER):
    e, p = access(db, eid, user)
    now = utcnow()
    i = db.get(ExamItem, (eid, user.id, position))
    require(p and i, "Unknown position", 404)
    end = svc.deadline(e, p)
    step = svc.phase(e, p, now)
    grace = (
        end
        and end <= now <= end + timedelta(seconds=3)
        and body.answeredAt
        and (ms(e.starts_at) <= body.answeredAt <= ms(end))
        and i.module_index == len(e.modules) - 1
    )
    if not (p.status == "in_progress" and e.status == "running" and (step["index"] == i.module_index or grace)):
        event(db, e, "rejected_answer", p, position=position)
        db.commit()
        raise HTTPException(409, "Answer outside time window")
    if body.revision is not None and body.revision <= (i.revision or 0):
        return {"saved": True, "serverNow": ms(now)}
    if body.revision is not None:
        i.revision = body.revision
    if "answer" in body.model_fields_set:
        a = None if body.answer in (None, "") else str(body.answer).strip() or None
        require(
            a is None or (a in map(str, range(len(i.choice_perm))) if i.choice_perm else len(a) <= 7),
            "Invalid answer",
            422,
        )
        if a != i.answer:
            p.answered += int(a is not None) - int(i.answer is not None)
            i.answer, i.answered_at = a, now
            recent = db.scalars(
                select(ExamItem.answered_at)
                .where(
                    ExamItem.exam_id == eid,
                    ExamItem.user_id == p.user_id,
                    ExamItem.position != position,
                    ExamItem.answered_at > now - timedelta(seconds=10),
                )
                .order_by(ExamItem.answered_at.desc())
                .limit(2)
            ).all()
            if (
                len(recent) == 2
                and (now - recent[0]).total_seconds() < 5
                and (recent[0] - recent[1]).total_seconds() < 5
            ):
                event(db, e, "rapid_answers", p, position=position)
    for field, col in (("timeSpent", "time_spent"), ("flagged", "flagged"), ("eliminated", "eliminated")):
        if field in body.model_fields_set:
            setattr(i, col, getattr(body, field))
    p.current = position
    notify(db, eid, "participant.update", -1)
    db.commit()
    return {"saved": True, "serverNow": ms(now)}


@serialized
def signal_event(eid, uid, signal):
    with SessionLocal() as db:
        e, p = access(db, eid, db.get(User, uid))
        require(p, "Participants only", 403)
        if signal.kind == "ping":
            svc.heartbeat(db, e, p, signal)
            notify(db, eid, "participant.update", -1)
        else:
            recent = report.events(db, e, uid, 12)
            if not signal.nonce or not any(v.get("nonce") == signal.nonce for v in recent):
                svc.violation(db, e, p, signal.kind, signal.detail, signal.nonce)
        db.commit()
        return {"status": p.status, "serverNow": ms(utcnow())}


@router.post("/exams/{eid}/events")
async def events(eid: int, request: Request):
    try:
        data = await request.json()
        token = request.headers.get("authorization", "").partition(" ")[2] or data.get("token", "")
        def deliver():
            with SessionLocal() as db:
                user = authenticated_user(db, token)
                require(user, "Invalid token", 401)
                uid = user.id
            return signal_event(eid, uid, Signal(**data))
        return await run_in_threadpool(deliver)
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(422, "Invalid signal")


@router.post("/exams/{eid}/{action}")
@serialized
def command(eid: int, action: str, body: Action = Action(), db=DB, user=USER):
    e, p = access(db, eid, user)
    now = utcnow()
    if action == "ticket":
        db.commit()
        return {"ticket": bus.ticket(eid, user.id)}
    if p:
        if action in ("join", "ready"):
            join(db, e, p, body)
            if action == "ready":
                require(not svc.active(db, user.id))
                require(e.rules["allowMobile"] or (body.width >= 900 and not body.touch), "Desktop required", 422)
                p.ready_at, p.last_seen_at, p.connection = now, now, "online"
                p.status = "ready"
                if e.status == "running" and now >= e.starts_at:
                    p.status, p.started_at = "in_progress", now
                event(db, e, "ready", p)
        elif action == "leave":
            require(e.status == "lobby" and p.status in ("ready", "joined"))
            p.status = "invited"
            event(db, e, "left", p)
        elif action == "submit":
            require(e.rules["earlySubmit"] and p.status == "in_progress" and e.status == "running")
            p.status, p.finished_at = "submitted", now
            event(db, e, "submitted", p)
        else:
            raise HTTPException(403)
    elif action == "open":
        svc.open_room(db, e, now)
    elif action == "start":
        svc.start(db, e)
    elif action == "finish":
        require(e.status in ("running", "paused") and now >= e.starts_at)
        svc.finish(db, e, svc.roster(db, e), now)
    elif action == "pause":
        require(e.status == "running" and e.starts_at <= now < e.ends_at)
        e.paused_at, e.status = now, "paused"
        event(db, e, "exam.paused", actor=user.id)
    elif action == "resume":
        require(e.status == "paused")
        elapsed = now - e.paused_at
        e.paused_total_sec += elapsed.total_seconds()
        e.ends_at += elapsed
        e.paused_at, e.status = None, "running"
        event(db, e, "exam.resumed", actor=user.id)
    elif action == "extend":
        require(e.status in ("running", "paused"))
        e.ends_at += timedelta(minutes=body.minutes)
        event(db, e, "exam.extended", actor=user.id, minutes=body.minutes)
    elif action == "accuracy":
        require(e.status in svc.LIVE)
        e.rules = {**e.rules, "liveAccuracy": not e.rules["liveAccuracy"]}
        event(db, e, "accuracy", actor=user.id)
    elif action == "message":
        require(body.text.strip() and e.status in svc.LIVE)
        target = db.get(Participant, (eid, body.userId)) if body.userId else None
        require(body.userId is None or target)
        event(db, e, "message", target, user.id, text=body.text)
    elif action == "publish":
        require(e.status == "finished")
        e.results_published_at = now
        event(db, e, "results.published", actor=user.id)
    else:
        raise HTTPException(404)
    db.commit()
    return report.state(db, e, p)


@serialized
def snapshot(eid, uid):
    with SessionLocal() as db:
        e, p = access(db, eid, db.get(User, uid))
        db.commit()
        return report.state(db, e, p)


@serialized
def participant_message(eid, uid, msg):
    kind = msg.get("type")
    if kind in ("ping", "violation"):
        if kind == "ping":
            msg["kind"] = "ping"
        return signal_event(eid, uid, Signal(**msg))
    if kind not in ("ready", "progress"):
        return
    with SessionLocal() as db:
        user = db.get(User, uid)
        e, p = access(db, eid, user)
        require(p, "Participants only", 403)
        if kind == "ready":
            if p.status not in svc.ACTIVE:
                command(eid, "ready", Action(**msg), db, user)
        elif p.status == "in_progress":
            p.current = Signal(kind="ping", current=msg.get("current", 0)).current
            notify(db, eid, "participant.update", -1)
        db.commit()


@router.websocket("/ws/exams/{eid}")
async def websocket(ws: WebSocket, eid: int, ticket: str = ""):
    uid = bus.consume(eid, ticket)
    if not uid:
        return await ws.close(code=4401)
    try:
        data = await run_in_threadpool(snapshot, eid, uid)
    except HTTPException:
        return await ws.close(code=4403)
    queue = bus.subscribe(eid, uid, "me" not in data, exclusive=data["status"] in svc.LIVE)
    if queue is None:
        await run_in_threadpool(signal_event, eid, uid, Signal(kind="second_tab"))
        await ws.accept()
        return await ws.close(code=4409)
    jobs = {}
    try:
        await ws.accept()
        await ws.send_json(dict(type="exam.state", **data))
        jobs[asyncio.create_task(ws.receive_json())] = "read"
        jobs[asyncio.create_task(queue.get())] = "push"
        while True:
            done, _ = await asyncio.wait(jobs, return_when=asyncio.FIRST_COMPLETED)
            for job in done:
                mode = jobs.pop(job)
                msg = job.result()
                if mode == "push":
                    while not queue.empty():
                        msg = queue.get_nowait()
                    data = await run_in_threadpool(snapshot, eid, uid)
                    await ws.send_json(dict(type=msg, **data))
                    jobs[asyncio.create_task(queue.get())] = "push"
                else:
                    if "me" in data and msg.get("type") != "hello":
                        await run_in_threadpool(participant_message, eid, uid, msg)
                    await ws.send_json(dict(type="pong", clientNow=msg.get("clientNow"), serverNow=ms(utcnow())))
                    jobs[asyncio.create_task(ws.receive_json())] = "read"
    except HTTPException:
        await ws.close(code=4403)
    except (WebSocketDisconnect, ValueError, AttributeError, OSError):
        pass
    finally:
        bus.unsubscribe(queue)
        for job in jobs:
            job.cancel()
        # Finish draining both child tasks even if the ASGI request is
        # cancelled concurrently with the client disconnect.
        with CancelScope(shield=True):
            await asyncio.gather(*jobs, return_exceptions=True)
