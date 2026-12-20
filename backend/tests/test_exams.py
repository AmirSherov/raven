import uuid
from datetime import timedelta

import pytest
from app.database import SessionLocal, utcnow
from app.models import Attempt, Question
from app.models.exam import Exam, Participant
from app.services import exams as svc
from sqlalchemy import select
from starlette.websockets import WebSocketDisconnect

from .conftest import auth, register


def room(c, admin, n=1, **config):
    a = auth(admin)
    g = c.post("/api/groups", headers=a, json={"name": "Live"}).json()
    students = []
    for _ in range(n):
        token = register(c, f"{uuid.uuid4().hex}@example.com")
        h = auth(token)
        c.post("/api/classes/join", headers=h, json={"code": g["joinCode"]}).raise_for_status()
        students.append((h, token["user"]["id"]))
    response = c.post(f"/api/groups/{g['id']}/exams", headers=a, json={"title": "SAT", **config})
    assert response.status_code == 201, response.text
    eid = response.json()["id"]
    path = f"/api/exams/{eid}"
    code = c.post(path + "/open", headers=a).json()["code"]
    for h, uid in students:
        c.post("/api/exams/join", headers=h, json={"code": code}).raise_for_status()
        c.post(path + "/ready", headers=h).raise_for_status()
    return eid, path, a, students


def run(c, eid, path, a):
    first = c.post(path + "/start", headers=a).json()
    assert first["startsAt"] == c.post(path + "/start", headers=a).json()["startsAt"]
    with svc.LOCK, SessionLocal() as db:
        e = db.get(Exam, eid)
        e.starts_at = utcnow() - timedelta(seconds=1)
        e.ends_at = e.starts_at + timedelta(seconds=sum(x["seconds"] for x in e.modules))
        svc.advance(db, e)
        db.commit()


def test_lock_and_socket(client, admin):
    c = client
    eid, path, a, [(h, uid)] = room(c, admin)
    assert set(c.get("/api/me/state", headers=h).json()) == {"user", "activeExam"}
    routes = c.app.openapi()["paths"]
    for url, methods in routes.items():
        if url in ("/api/me/state", "/api/auth/refresh", "/api/auth/logout") or url.startswith(
            "/api/exams/{eid}"
        ):
            continue
        for method in methods:
            r = c.request(method, url, headers=h)
            assert r.status_code == 423, (url, r.text)

    def ticket():
        return f"/api/ws/exams/{eid}?ticket=" + c.post(path + "/ticket", headers=h).json()["ticket"]

    url = ticket()
    with c.websocket_connect(url) as ws:
        assert ws.receive_json()["type"] == "exam.state"
        with pytest.raises(WebSocketDisconnect):
            with c.websocket_connect(url):
                pass
        with c.websocket_connect(ticket()) as other:
            with pytest.raises(WebSocketDisconnect):
                other.receive_json()
    with c.websocket_connect(ticket()) as ws:
        assert ws.receive_json()["me"]["status"] == "ready"
        ws.send_json(
            {
                "type": "ping",
                "clientNow": 42,
                "visible": True,
                "focus": True,
                "fullscreen": True,
                "devtoolsSignals": [],
                "route": f"#/exam/{eid}",
            }
        )
        assert ws.receive_json()["clientNow"] == 42
    c.post(path + "/leave", headers=h).raise_for_status()
    assert c.get("/api/questions", headers=h).status_code == 200
    c.delete(path, headers=a).raise_for_status()


def test_variants_clock_results(client, admin):
    c = client
    eid, path, a, students = room(c, admin, 2)
    (h, u), (b, v) = students
    run(c, eid, path, a)
    paper = c.get(path + "/paper", headers=h).json()["items"]
    assert len(paper) == 27 and not {"answer", "explanation", "id", "choice_perm"} & paper[0].keys()
    with SessionLocal() as db:
        x, y = [svc.items(db, db.get(Participant, (eid, j))) for j in (u, v)]
        assert len({i.question_id for i in x}) == 98
        assert [i.slot for i in x] == [i.slot for i in y]
        assert not {i.question_id for i in x} & {i.question_id for i in y}
        i = x[0]
        right = svc.render(i, True)["answer"]
    assert c.put(path + "/paper/27", headers=h, json={"answer": 0}).status_code == 409
    c.post(path + "/pause", headers=a).raise_for_status()
    assert c.put(path + "/paper/0", headers=h, json={"answer": 0}).status_code == 409
    c.post(path + "/resume", headers=a).raise_for_status()
    c.put(path + "/paper/0", headers=h, json={"answer": right, "flagged": True}).raise_for_status()
    for expected in ["in_progress", "disqualified"]:
        assert c.post(path + "/events", headers=b, json={"kind": "nav_attempt"}).json()["status"] == expected
    assert c.get(path + "/results", headers=b).status_code == 403
    c.post(path + f"/participants/{v}/restore", headers=a).raise_for_status()
    assert c.get("/api/questions", headers=b).status_code == 423
    assert c.get(path + "/state", headers=b).json()["me"]["status"] == "disqualified"
    c.post(path + "/finish", headers=a).raise_for_status()
    assert c.get(path + "/my-result", headers=h).status_code == 403
    assert i.question_id not in c.get("/api/me/state", headers=h).json()["attempts"]
    c.post(path + "/publish", headers=a).raise_for_status()
    assert (
        c.get("/api/me/state", headers=h).json()["attempts"][i.question_id]["examMeta"]["skill"]
        == i.slot["skill"]
    )
    report = c.get(path + "/my-result", headers=h).json()
    assert report["score"]["correct"] == 1 and report["rank"] is None
    assert report["items"][0]["correct"] and report["items"][0]["flagged"]
    assert c.get(path + "/results", headers=a).json()["rows"][0]["rank"] == 1
    assert c.get(path + "/export.csv", headers=a).status_code == 200
    assert c.get("/api/questions", headers=h).status_code == 200
    assert (
        c.post("/api/progress/answer", headers=h, json={"questionId": i.question_id, "response": "0"}).status_code
        == 404
    )
    with SessionLocal() as db:
        assert db.get(Attempt, (u, i.question_id)).correct_count == 1
        assert not db.scalar(select(Attempt).where(Attempt.user_id == v))


def test_deadline(client, admin):
    c = client
    eid, path, a, [(h, u)] = room(c, admin, format="math", moduleCount=1, rules={"showResults": "now"})
    run(c, eid, path, a)
    with svc.LOCK, SessionLocal() as db:
        e = db.get(Exam, eid)
        e.ends_at = utcnow() - timedelta(seconds=1)
        e.starts_at = e.ends_at - timedelta(minutes=35)
        db.commit()
    assert c.put(path + "/paper/0", headers=h, json={"answer": 0}).status_code == 409
    c.put(
        path + "/paper/0", headers=h, json={"answer": 0, "answeredAt": int(e.ends_at.timestamp() * 1000)}
    ).raise_for_status()
    with svc.LOCK, SessionLocal() as db:
        db.get(Exam, eid).ends_at -= timedelta(seconds=4)
        db.commit()
    assert c.get(path + "/state", headers=h).json()["status"] == "finished"
    assert c.get(path + "/my-result", headers=h).json()["score"]["count"] == 22


def test_custom_paper_retries_and_restore(client, admin):
    c = client
    eid, path, a, [(h, u)] = room(
        c,
        admin,
        format="custom",
        blueprint=[{"skill": "central", "difficulty": "hard", "count": 15}],
        rules={"preset": "normal", "leaderboard": "anon", "showResults": "now"},
    )
    run(c, eid, path, a)
    r = c.get(path + "/paper", headers=h).json()
    assert len(r["items"]) == 15
    c.put(path + "/paper/0", headers=h, json={"revision": 3, "answer": 1}).raise_for_status()
    c.put(path + "/paper/0", headers=h, json={"revision": 2, "answer": 0}).raise_for_status()
    assert c.get(path + "/paper", headers=h).json()["items"][0]["response"] == "1"
    for nonce, status in [("1", "in_progress"), ("1", "in_progress"), ("2", "disqualified")]:
        assert (
            c.post(path + "/events", headers=h, json={"kind": "devtools_attempt", "nonce": nonce}).json()[
                "status"
            ]
            == status
        )
    c.post(path + "/finish", headers=a).raise_for_status()
    assert c.get(path + "/my-result", headers=h).status_code == 403
    c.post(path + f"/participants/{u}/restore", headers=a).raise_for_status()
    result = c.get(path + "/my-result", headers=h).json()
    assert result["rank"] == 1 and "board" not in result
    assert c.get(path + "/results", headers=a).json()["skills"]["central"]["substitutions"] > 0


def test_fixed_late_extra_and_messages(client, admin):
    with SessionLocal() as db:
        ids = list(db.scalars(select(Question.id).where(Question.exam_only, Question.type == "mcq").limit(5)))
    c = client
    eid, path, a, [(h, u), (b, v)] = room(c, admin, 2, format="fixed", qids=ids, rules={"lateJoinMinutes": 5})
    c.post(path + "/leave", headers=b).raise_for_status()
    run(c, eid, path, a)
    c.post(path + "/ready", headers=b).raise_for_status()
    c.post(path + "/message", headers=a, json={"text": "private", "userId": v}).raise_for_status()
    assert not any(x.get("text") for x in c.get(path + "/state", headers=h).json()["events"])
    assert any(x.get("text") == "private" for x in c.get(path + "/state", headers=b).json()["events"])
    c.post(path + f"/participants/{v}/extra-time", headers=a, json={"minutes": 5}).raise_for_status()
    with svc.LOCK, SessionLocal() as db:
        e = db.get(Exam, eid)
        for p in svc.roster(db, e):
            assert {i.question_id for i in svc.items(db, p)} == set(ids)
        e.ends_at = utcnow() - timedelta(seconds=4)
        db.commit()
    assert c.get(path + "/state", headers=h).json()["me"]["status"] == "submitted"
    c.get(path + "/paper", headers=b).raise_for_status()
    c.post(path + "/finish", headers=a).raise_for_status()


def test_schedule_break_heartbeat_and_membership(client, admin):
    c = client
    eid, path, a, [(h, u)] = room(c, admin)
    with svc.LOCK, SessionLocal() as db:
        e = db.get(Exam, eid)
        e.status = "scheduled"
        now = utcnow()
        e.scheduled_at = now + timedelta(minutes=14)
        svc.advance(db, e, now)
        assert e.status == "lobby"
        svc.advance(db, e, e.scheduled_at - timedelta(seconds=4))
        assert svc.phase(e, now=e.scheduled_at - timedelta(seconds=1))["index"] == -1
        e.starts_at = now - timedelta(minutes=65)
        svc.advance(db, e, now)
        assert svc.phase(e, now=now)["section"] == "break"
        db.commit()
    c.post(path + "/pause", headers=a).raise_for_status()
    c.post(path + "/resume", headers=a).raise_for_status()
    assert c.get(path + "/paper", headers=h).json()["items"] == []
    assert c.post(path + "/events", headers=h, json={"kind": "ping"}).status_code == 422
    with svc.LOCK, SessionLocal() as db:
        p = db.get(Participant, (eid, u))
        p.last_seen_at = utcnow() - timedelta(seconds=65)
        svc.supervise(db, db.get(Exam, eid), utcnow())
        assert p.status == "disqualified"
        db.commit()
    c.post(path + f"/participants/{u}/restore", headers=a).raise_for_status()
    c.delete(f"/api/groups/{e.group_id}/members/{u}", headers=a).raise_for_status()
    svc.tick({})
    assert c.get(path + "/state", headers=h).status_code == 403
    assert c.get("/api/me", headers=h).status_code == 200
    c.post(path + "/finish", headers=a).raise_for_status()
