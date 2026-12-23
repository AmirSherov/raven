"""Homework practice sets: targeting, recorded attempts, reports, attempt limits and the gradebook."""
import uuid

from .conftest import auth, register


def _me(client, tokens):
    return client.get("/api/me/state", headers=auth(tokens)).json()["user"]["id"]


def _run(client, tokens, gid, a, answers, times=None):
    """Run a homework practice set the way the app does: create a session, answer, finish."""
    sid = "s" + uuid.uuid4().hex[:14]
    qids = a["practice"]["qids"]
    r = client.post("/api/sessions", headers=auth(tokens), json={"id": sid, "config": {"mode": "homework", "assignmentId": a["id"], "groupId": gid, "title": a["title"]}, "qids": qids})
    assert r.status_code == 201, r.text
    for i, qid in enumerate(qids):
        body = {"timeSpent": (times or [30] * len(qids))[i]}
        if answers[i] is not None:
            body["answer"] = answers[i]
        assert client.put(f"/api/sessions/{sid}/questions/{qid}", headers=auth(tokens), json=body).status_code == 200
    done = client.post(f"/api/sessions/{sid}/finish", headers=auth(tokens), json={"elapsed": 120})
    assert done.status_code == 200, done.text
    assert done.json()["times"][qids[0]] == (times or [30])[0]
    return done.json()


def _correct_answers(client, tokens, qids):
    bank = {q["id"]: q for q in client.get("/api/questions", headers=auth(tokens)).json()["questions"]}
    return [str(bank[q]["answer"]) for q in qids], bank


def test_homework_reports(client, admin):
    teacher = admin
    s1 = register(client, f"h1-{uuid.uuid4().hex[:6]}@example.com", name="Alice")
    s2 = register(client, f"h2-{uuid.uuid4().hex[:6]}@example.com", name="Bob")
    s3 = register(client, f"h3-{uuid.uuid4().hex[:6]}@example.com", name="Cara")
    g = client.post("/api/groups", headers=auth(teacher), json={"name": "HW group"}).json()
    gid = g["id"]
    for s in (s1, s2, s3):
        assert client.post("/api/classes/join", headers=auth(s), json={"code": g["joinCode"]}).status_code == 200
    u1, u2, u3 = _me(client, s1), _me(client, s2), _me(client, s3)

    # a 4-question set for the whole group, two tries, answers shown after submitting
    a = client.post(f"/api/groups/{gid}/assignments", headers=auth(teacher), json={
        "title": "Set A", "practice": {"section": "math", "count": 4}, "maxAttempts": 2,
    })
    assert a.status_code == 201, a.text
    a = a.json()
    assert a["total"] == 3 and a["maxAttempts"] == 2 and a["practice"]["count"] == 4
    qids = a["practice"]["qids"]
    right, bank = _correct_answers(client, s1, qids)
    wrong = []
    for q in qids:
        b = bank[q]
        wrong.append("999" if b["type"] == "spr" else str((int(b["answer"]) + 1) % len(b["choices"])))

    # a targeted assignment only Bob sees
    t = client.post(f"/api/groups/{gid}/assignments", headers=auth(teacher), json={"title": "Just Bob", "assigneeIds": [u2]})
    assert t.status_code == 201 and t.json()["total"] == 1
    assert client.post(f"/api/groups/{gid}/assignments", headers=auth(teacher), json={"title": "x", "assigneeIds": [999999]}).status_code == 422
    assert [x["title"] for x in client.get(f"/api/classes/{gid}", headers=auth(s1)).json()["assignments"]] == ["Set A"]
    assert {x["title"] for x in client.get(f"/api/classes/{gid}", headers=auth(s2)).json()["assignments"]} == {"Set A", "Just Bob"}
    assert client.put(f"/api/classes/{gid}/assignments/{t.json()['id']}/progress", headers=auth(s1), json={"done": True}).status_code == 404

    # Alice: first try half right, second try all right -> best is kept
    _run(client, s1, gid, a, [right[0], right[1], wrong[2], None], times=[10, 20, 30, 40])
    _run(client, s1, gid, a, right)
    # Bob: all wrong
    _run(client, s2, gid, a, wrong)
    # Alice is out of tries now: a third run does not count
    _run(client, s1, gid, a, wrong)

    mine = client.get(f"/api/classes/{gid}/assignments/{a['id']}/attempts", headers=auth(s1)).json()
    assert len(mine["attempts"]) == 2 and mine["revealAnswers"] is True and mine["attemptsAllowed"] == 2
    assert mine["attempts"][0]["correct"] == 2 and mine["attempts"][0]["answers"][0]["t"] == 10
    det = next(x for x in client.get(f"/api/classes/{gid}", headers=auth(s1)).json()["assignments"] if x["id"] == a["id"])
    assert det["mine"]["done"] and det["mine"]["score"]["correct"] == 4 and det["mine"]["attempts"] == 2

    # the teacher's report
    rep = client.get(f"/api/groups/{gid}/assignments/{a['id']}/report", headers=auth(teacher)).json()
    s = rep["summary"]
    assert s["assigned"] == 3 and s["done"] == 2 and s["notDone"] == 1 and s["submitted"] == 2
    assert s["avgPct"] == 50 and s["maxPct"] == 100 and s["minPct"] == 0
    rows = {r["id"]: r for r in rep["students"]}
    assert rows[u1]["pct"] == 100 and rows[u1]["attempts"] == 2 and rows[u2]["wrong"] == qids and rows[u3]["status"] == "todo"
    q0 = rep["questions"][0]
    assert q0["n"] == 2 and q0["correct"] == 1 and q0["pct"] == 50 and q0["wrong"][0]["id"] == u2 and q0["commonWrong"]["answer"] == wrong[0]
    assert rep["skills"] and sum(x["n"] for x in rep["skills"]) == 8
    # on first attempts Alice had 2/4
    first = client.get(f"/api/groups/{gid}/assignments/{a['id']}/report?basis=first", headers=auth(teacher)).json()
    assert {r["id"]: r for r in first["students"]}[u1]["pct"] == 50
    assert first["questions"][3]["omitted"] == 1

    # one student's attempts in detail
    one = client.get(f"/api/groups/{gid}/assignments/{a['id']}/students/{u1}", headers=auth(teacher)).json()
    assert len(one["attempts"]) == 2 and one["attempts"][0]["answers"][2]["ok"] is False and one["progress"]["attemptsAllowed"] == 2

    # send it back: one more try is granted and it shows as not done
    ro = client.post(f"/api/groups/{gid}/assignments/{a['id']}/students/{u1}/reopen", headers=auth(teacher)).json()
    assert ro["done"] is False and ro["attemptsAllowed"] == 3
    _run(client, s1, gid, a, right)
    assert len(client.get(f"/api/classes/{gid}/assignments/{a['id']}/attempts", headers=auth(s1)).json()["attempts"]) == 3

    # feedback marks it reviewed
    client.put(f"/api/groups/{gid}/assignments/{a['id']}/progress/{u1}", headers=auth(teacher), json={"feedback": "Well done", "grade": "A"})
    gb = client.get(f"/api/groups/{gid}/gradebook", headers=auth(teacher)).json()
    cols = {c["title"]: c for c in gb["assignments"]}
    assert cols["Set A"]["assigned"] == 3 and cols["Set A"]["done"] == 2 and cols["Just Bob"]["targeted"]
    grid = {r["id"]: r for r in gb["students"]}
    assert grid[u1]["cells"][str(a["id"])]["status"] == "reviewed"
    assert grid[u1]["total"] == 1 and grid[u2]["total"] == 2

    # the student report has homework mistakes and stats
    r = client.get(f"/api/groups/{gid}/members/{u2}/report", headers=auth(teacher)).json()
    assert len(r["homeworkMistakes"]) == 4 and r["homeworkAccuracy"] == 0 and r["stats"]["hwTotal"] == 2

    ins = client.get(f"/api/groups/{gid}/insights", headers=auth(teacher)).json()
    assert ins["practice"] and ins["memberCount"] == 3
    detail = client.get(f"/api/groups/{gid}", headers=auth(teacher)).json()
    hw_a = next(x for x in detail["assignments"] if x["id"] == a["id"])
    assert hw_a["total"] == 3 and hw_a["doneCount"] == 2 and hw_a["avgPct"] == 50
    assert next(m for m in detail["members"] if m["id"] == u2)["stats"]["hwTotal"] == 2

    # answers hidden until the due date
    h = client.post(f"/api/groups/{gid}/assignments", headers=auth(teacher), json={
        "title": "Hidden", "practice": {"qids": qids[:2]}, "showAnswers": "due", "dueAt": "2099-01-01T00:00:00Z",
    }).json()
    assert h["practice"]["picked"] is True and h["practice"]["qids"] == qids[:2]
    hidden = _run(client, s3, gid, h, right[:2])
    assert hidden["score"] is None and "grades" not in hidden
    direct = client.get("/api/sessions/" + hidden["id"], headers=auth(s3)).json()
    assert direct["score"] is None and "skillSummary" not in direct
    snapshot = client.get("/api/me/state", headers=auth(s3)).json()
    assert "grades" not in next(s for s in snapshot["sessions"] if s["id"] == hidden["id"])
    hid = client.get(f"/api/classes/{gid}/assignments/{h['id']}/attempts", headers=auth(s3)).json()
    assert hid["revealAnswers"] is False and hid["attempts"][0]["correct"] is None and "ok" not in hid["attempts"][0]["answers"][0]

    # removing a student drops their attempts
    assert client.delete(f"/api/groups/{gid}/members/{u2}", headers=auth(teacher)).status_code == 204
    assert client.get(f"/api/groups/{gid}/assignments/{a['id']}/report", headers=auth(teacher)).json()["summary"]["assigned"] == 2


def test_full_test_homework(client, admin):
    g = client.post("/api/groups", headers=auth(admin), json={"name": "Mock test group"}).json()
    a = client.post(f"/api/groups/{g['id']}/assignments", headers=auth(admin), json={"title": "Mock test", "practice": {"kind": "half"}})
    assert a.status_code == 201, a.text
    p = a.json()["practice"]
    assert p["kind"] == "half" and p["section"] == "full" and p["minutes"] == 67 and 0 < p["count"] <= 49
