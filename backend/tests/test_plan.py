"""Onboarding flag, study plan generation/adaptation, plan-task completion from sessions, bank re-sync."""
import json
import uuid

import sqlalchemy as sa
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.database import SessionLocal
from app.models import AppMeta, Domain, Question
from app.services import seed as seed_svc

from .conftest import auth, register


def _student(client):
    return register(client, f"pl-{uuid.uuid4().hex[:6]}@example.com")


def test_new_accounts_need_onboarding(client):
    s = _student(client)
    me = client.get("/api/me", headers=auth(s)).json()
    assert me["profile"]["onboarded"] is False
    assert client.patch("/api/me", headers=auth(s), json={"onboarded": True}).json()["profile"]["onboarded"] is True


def test_plan_lifecycle(client):
    s = _student(client)
    exam = (date.today() + timedelta(days=45)).isoformat()
    client.patch("/api/me", headers=auth(s), json={"examDate": exam})
    assert client.get("/api/plan", headers=auth(s)).json()["settings"] is None
    assert client.put("/api/plan", headers=auth(s), json={"days": []}).status_code == 422
    r = client.put("/api/plan", headers=auth(s), json={"days": [0, 2, 4, 5], "minutesPerDay": 60, "intensity": "steady", "testEvery": 1, "focus": "math"})
    assert r.status_code == 200, r.text
    p = r.json()
    tasks = p["tasks"]
    assert tasks and all(date.fromisoformat(t["day"]) < date.fromisoformat(exam) for t in tasks)
    assert {date.fromisoformat(t["day"]).weekday() for t in tasks} <= {0, 2, 4, 5}
    kinds = {t["kind"] for t in tasks}
    assert "skill" in kinds and "test" in kinds
    # final full test about a week before the exam
    tests = [t for t in tasks if t["kind"] == "test"]
    assert any(4 <= (date.fromisoformat(exam) - date.fromisoformat(t["day"])).days <= 9 and t["count"] == 98 for t in tests)
    # daily budget respected (skill/review days)
    by_day = {}
    for t in tasks:
        by_day.setdefault(t["day"], []).append(t)
    for day, ts in by_day.items():
        if not any(t["kind"] in ("test", "checkin") for t in ts):
            assert sum(t["minutes"] for t in ts) <= 60 + 20
    # math focus → more math skill sets than reading
    sec = [t["section"] for t in tasks if t["kind"] == "skill"]
    assert sec.count("math") >= sec.count("rw")

    # finishing a session launched from a task checks it off
    task = next(t for t in tasks if t["kind"] == "skill")
    qs = [q for q in client.get("/api/questions", headers=auth(s)).json()["questions"] if q["skill"] == task["skill"]][:3]
    sid = "s" + uuid.uuid4().hex[:14]
    client.post("/api/sessions", headers=auth(s), json={"id": sid, "config": {"planTaskId": task["id"]}, "qids": [q["id"] for q in qs]})
    client.put(f"/api/sessions/{sid}/questions/{qs[0]['id']}", headers=auth(s), json={"answer": str(qs[0]["answer"])})
    client.post(f"/api/sessions/{sid}/finish", headers=auth(s), json={})
    p2 = client.get("/api/plan", headers=auth(s)).json()
    done = next(t for t in p2["tasks"] if t["id"] == task["id"])
    assert done["status"] == "done" and done["result"]["count"] == 3 and done["result"]["correct"] >= 1

    # someone else cannot tick my tasks
    other = _student(client)
    assert client.patch(f"/api/plan/tasks/{task['id']}", headers=auth(other), json={"status": "skipped"}).status_code == 404
    t2 = next(t for t in p2["tasks"] if t["status"] == "todo")
    assert client.patch(f"/api/plan/tasks/{t2['id']}", headers=auth(s), json={"status": "skipped"}).json()["status"] == "skipped"

    # rebuilding keeps finished work and does not double today's load
    p3 = client.post("/api/plan/rebuild", headers=auth(s)).json()
    assert any(t["id"] == task["id"] and t["status"] == "done" for t in p3["tasks"])
    assert client.delete("/api/plan", headers=auth(s)).status_code == 204
    assert client.get("/api/plan", headers=auth(s)).json()["settings"] is None


def test_bank_resync_updates_in_place(client, tmp_path, monkeypatch):
    # Build a seed file from the current DB with one edited question.
    with SessionLocal() as db:
        doms = db.scalars(sa.select(Domain).order_by(Domain.position)).all()
        qs = db.scalars(sa.select(Question).where(Question.is_active)).all()
        payload = {
            "version": "test-" + uuid.uuid4().hex[:6],
            "domains": [{"id": d.id, "section": d.section, "name": d.name, "skills": [{"id": s.id, "name": s.name} for s in d.skills]} for d in doms],
            "questions": [{
                "id": x.id, "number": x.number, "skill": x.skill_id, "domain": x.domain_id, "section": x.section, "difficulty": x.difficulty,
                "region": x.region, "source": x.source, "type": x.type, "passage": x.passage, "prompt": x.prompt, "choices": x.choices,
                "answer": x.answer, "explanation": x.explanation,
            } for x in qs[1:]],  # drop the first one → it gets retired
        }
        first_id, second_id = qs[0].id, qs[1].id
    payload["questions"][0]["prompt"] = "EDITED PROMPT"
    f = tmp_path / "q.json"
    f.write_text(json.dumps(payload), encoding="utf-8")
    from app.config import get_settings
    monkeypatch.setattr(get_settings(), "seed_file", f)
    with SessionLocal() as db:
        seed_svc.seed_content(db)
    with SessionLocal() as db:
        assert db.get(Question, second_id).prompt == "EDITED PROMPT"
        assert db.get(Question, first_id).is_active is False
        assert db.get(AppMeta, "seed_version").value == payload["version"]
        # restore so other tests keep a full bank
        db.get(Question, first_id).is_active = True
        db.commit()


def test_plan_follows_the_students_calendar(client):
    """Kiritimati and Pago Pago are 25 hours apart, so their dates always differ, whatever the server's clock says."""
    def today(zone):
        return datetime.now(ZoneInfo(zone)).date().isoformat()

    east, west = "Pacific/Kiritimati", "Pacific/Pago_Pago"
    assert today(east) != today(west)
    for zone in (east, west):
        h = {**auth(_student(client)), "X-Timezone": zone}
        plan = client.put("/api/plan", headers=h, json={"days": list(range(7)), "reminderTime": "00:00"}).json()
        assert plan["generatedOn"] == plan["tasks"][0]["day"] == today(zone)
        assert client.get("/api/plan", headers=h).json()["generatedOn"] == today(zone)
        assert client.post("/api/plan/rebuild", headers=h).json()["tasks"][0]["day"] == today(zone)
        sent = client.post("/api/plan/reminder", headers=h).json()
        assert sent["send"] and sent["count"] == sum(t["day"] == today(zone) for t in plan["tasks"])

    # A second device still in the previous day does not rebuild the plan or mark anything as missed.
    h = auth(_student(client))
    ids = [t["id"] for t in client.put("/api/plan", headers={**h, "X-Timezone": east}, json={"days": list(range(7))}).json()["tasks"]]
    again = client.get("/api/plan", headers={**h, "X-Timezone": west}).json()
    assert [t["id"] for t in again["tasks"]] == ids and again["generatedOn"] == today(east)


def test_tutor_schedule_uses_the_students_date(client):
    from app.services.tutor_tools import SHORTCUTS
    label = next(labels[0] for labels, calls in SHORTCUTS.items() if calls[0].name == "schedule")
    for zone in ("Pacific/Kiritimati", "Pacific/Pago_Pago"):
        h = {**auth(_student(client)), "X-Timezone": zone}
        client.put("/api/plan", headers=h, json={"days": list(range(7))}).raise_for_status()
        cid = client.post("/api/tutor/chats", headers=h, json={}).json()["id"]
        r = client.post(f"/api/tutor/chats/{cid}/messages", headers=h, json={"text": label})
        done = json.loads(r.text.strip().split("data: ")[-1])
        card = next(c for c in done["message"]["tools"] if c["name"] == "schedule")
        assert card["tasks"][0]["day"] == datetime.now(ZoneInfo(zone)).date().isoformat()


def test_tutor_counts_missed_tasks(client):
    from app.models import StudyTask
    from app.services.tutor_agent import Ctx, NoArgs, t_plan
    uid = _student(client)["user"]["id"]
    today = date(2026, 12, 24)
    with SessionLocal(info={"today": today}) as db:
        for ago, status in ((1, "missed"), (2, "missed"), (1, "todo"), (3, "done"), (4, "skipped"), (0, "todo"), (8, "missed")):
            db.add(StudyTask(user_id=uid, day=today - timedelta(days=ago), kind="skill", status=status, title="x"))
        db.flush()
        out = t_plan(Ctx(db, uid, "chat", {}), NoArgs())
    assert out["lastWeek"] == {"done": 1, "missed": 3} and len(out["upcoming"]) == 1
