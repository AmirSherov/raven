"""Bookmarks, daily goal, practice homework with auto-grading, student reports and class insights."""
import sqlite3
import uuid

from sqlalchemy import create_engine, inspect

from app.database import Base, ensure_columns

from .conftest import auth, register


def _email(p):
    return f"{p}-{uuid.uuid4().hex[:6]}@example.com"


def test_daily_goal_and_bookmarks(client):
    s = register(client, _email("bm"))
    me = client.get("/api/me", headers=auth(s)).json()
    assert me["profile"]["dailyGoal"] == 20
    assert client.patch("/api/me", headers=auth(s), json={"dailyGoal": 3}).status_code == 422
    assert client.patch("/api/me", headers=auth(s), json={"dailyGoal": 40}).json()["profile"]["dailyGoal"] == 40

    qid = client.get("/api/questions", headers=auth(s)).json()["questions"][0]["id"]
    assert client.put("/api/bookmarks/nope", headers=auth(s), json={}).status_code == 404
    r = client.put(f"/api/bookmarks/{qid}", headers=auth(s), json={"note": "  watch the sign  "})
    assert r.status_code == 200 and r.json()["note"] == "watch the sign"
    state = client.get("/api/me/state", headers=auth(s)).json()
    assert state["bookmarks"][qid]["note"] == "watch the sign"
    assert client.delete(f"/api/bookmarks/{qid}", headers=auth(s)).status_code == 204
    assert client.get("/api/bookmarks", headers=auth(s)).json() == {}


def test_practice_homework_report_and_insights(client, admin):
    s = register(client, _email("pr"))
    other = register(client, _email("pr2"))
    g = client.post("/api/groups", headers=auth(admin), json={"name": "Practice group"}).json()
    gid = g["id"]
    for st in (s, other):
        uid = client.get("/api/me", headers=auth(st)).json()["id"]
        assert client.post(f"/api/groups/{gid}/members", headers=auth(admin), json={"userId": uid}).status_code == 201

    bad = client.post(f"/api/groups/{gid}/assignments", headers=auth(admin), json={"title": "x", "practice": {"skill": "no-such-skill"}})
    assert bad.status_code == 422
    a = client.post(f"/api/groups/{gid}/assignments", headers=auth(admin), json={
        "title": "Algebra set", "practice": {"section": "math", "difficulty": "easy", "count": 5, "minutes": 8},
    })
    assert a.status_code == 201, a.text
    a = a.json()
    assert a["practice"]["count"] == 5 and len(a["practice"]["qids"]) == 5 and a["practice"]["minutes"] == 8
    qids = a["practice"]["qids"]

    # the student sees the set and runs it as a session tagged with the assignment
    det = client.get(f"/api/classes/{gid}", headers=auth(s)).json()
    assert det["assignments"][0]["practice"]["qids"] == qids
    ov = client.get("/api/classes/overview", headers=auth(s)).json()
    assert ov["homework"][0]["practice"]["count"] == 5
    sid = "s" + uuid.uuid4().hex[:14]
    assert client.post("/api/sessions", headers=auth(s), json={"id": sid, "config": {"title": "Algebra set", "assignmentId": a["id"]}, "qids": qids}).status_code == 201
    qs = {q["id"]: q for q in client.get("/api/questions", headers=auth(s)).json()["questions"]}
    # answer the first two correctly
    for qid in qids[:2]:
        q = qs[qid]
        client.put(f"/api/sessions/{sid}/questions/{qid}", headers=auth(s), json={"answer": str(q["answer"])})
    done = client.post(f"/api/sessions/{sid}/finish", headers=auth(s), json={"elapsed": 120}).json()
    assert done["status"] == "done"

    det = client.get(f"/api/classes/{gid}", headers=auth(s)).json()
    mine = det["assignments"][0]["mine"]
    assert mine["done"] and mine["score"]["count"] == 5 and mine["score"]["correct"] >= 2 and mine["score"]["sessionId"] == sid

    # a session from a non-member cannot complete someone else's homework
    outsider = register(client, _email("out"))
    sid2 = "s" + uuid.uuid4().hex[:14]
    client.post("/api/sessions", headers=auth(outsider), json={"id": sid2, "config": {"assignmentId": a["id"]}, "qids": qids})
    client.post(f"/api/sessions/{sid2}/finish", headers=auth(outsider), json={})
    prog = client.get(f"/api/groups/{gid}/assignments/{a['id']}/progress", headers=auth(admin)).json()
    assert len(prog) == 2 and sum(1 for r in prog if r["done"]) == 1
    assert next(r for r in prog if r["done"])["score"]["count"] == 5

    # teacher report on the student
    uid = client.get("/api/me", headers=auth(s)).json()["id"]
    rep = client.get(f"/api/groups/{gid}/members/{uid}/report", headers=auth(admin))
    assert rep.status_code == 200, rep.text
    rep = rep.json()
    assert rep["tests"][0]["id"] == sid and rep["skills"] and rep["homework"][0]["score"]["count"] == 5
    assert rep["mistakes"] >= 0 and isinstance(rep["activity"], list)
    assert client.get(f"/api/groups/{gid}/members/{uid}/report", headers=auth(s)).status_code == 403
    out_id = client.get("/api/me", headers=auth(outsider)).json()["id"]
    assert client.get(f"/api/groups/{gid}/members/{out_id}/report", headers=auth(admin)).status_code == 404

    ins = client.get(f"/api/groups/{gid}/insights", headers=auth(admin)).json()
    assert ins["memberCount"] == 2 and len(ins["activity"]) == 28
    assert ins["practice"][0]["submitted"] == 1 and ins["practice"][0]["avg"] is not None
    assert any(v["students"] >= 1 for v in ins["skills"].values())

    # removing the practice set turns it back into plain homework
    p = client.patch(f"/api/groups/{gid}/assignments/{a['id']}", headers=auth(admin), json={"practice": None}).json()
    assert p["practice"] is None


def test_ensure_columns_adds_missing(tmp_path):
    db = tmp_path / "old.db"
    con = sqlite3.connect(db)
    con.execute("CREATE TABLE student_profiles (user_id INTEGER PRIMARY KEY, goal INTEGER, exam_date DATE, region VARCHAR(8), lang VARCHAR(4), theme VARCHAR(8))")
    con.commit(); con.close()
    eng = create_engine(f"sqlite:///{db}")
    ensure_columns(eng)
    cols = {c["name"] for c in inspect(eng).get_columns("student_profiles")}
    assert "daily_goal" in cols
    Base  # tables other than existing ones are left to create_all
