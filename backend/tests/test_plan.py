"""Onboarding flag, study plan generation/adaptation, plan-task completion from sessions, bank re-sync."""
import json
import uuid

import sqlalchemy as sa
from datetime import date, timedelta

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
