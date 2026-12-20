"""Attendance register: marking lessons, totals, rates, and what students see."""
import uuid
from datetime import datetime, timedelta, timezone

from .conftest import auth, register


def _me(client, tokens):
    return client.get("/api/me/state", headers=auth(tokens)).json()["user"]["id"]


def test_attendance(client, admin):
    T = admin
    s1 = register(client, f"a1-{uuid.uuid4().hex[:6]}@example.com", name="Ann")
    s2 = register(client, f"a2-{uuid.uuid4().hex[:6]}@example.com", name="Ben")
    g = client.post("/api/groups", headers=auth(T), json={"name": "Att group"}).json()
    gid = g["id"]
    for s in (s1, s2):
        client.post("/api/classes/join", headers=auth(s), json={"code": g["joinCode"]})
    u1, u2 = _me(client, s1), _me(client, s2)
    now = datetime.now(timezone.utc)
    lids = []
    for days in (3, 2, 1):
        r = client.post(f"/api/groups/{gid}/lessons", headers=auth(T), json={"startsAt": (now - timedelta(days=days)).isoformat(), "duration": 60, "title": f"L{days}"})
        lids.append(r.json()["id"])
    future = client.post(f"/api/groups/{gid}/lessons", headers=auth(T), json={"startsAt": (now + timedelta(days=5)).isoformat()}).json()["id"]

    reg = client.get(f"/api/groups/{gid}/attendance", headers=auth(T)).json()
    assert [l["id"] for l in reg["lessons"]] == lids and reg["unmarked"] == 3 and future not in [l["id"] for l in reg["lessons"]]
    assert client.get(f"/api/groups/{gid}", headers=auth(T)).json()["unmarkedLessons"] == 3

    put = lambda lid, marks: client.put(f"/api/groups/{gid}/lessons/{lid}/attendance", headers=auth(T), json={"marks": marks})
    r = put(lids[0], [{"userId": u1, "status": "present"}, {"userId": u2, "status": "absent", "note": "sick"}])
    assert r.status_code == 200 and {x["id"]: x["status"] for x in r.json()} == {u1: "present", u2: "absent"}
    put(lids[1], [{"userId": u1, "status": "late"}, {"userId": u2, "status": "absent"}])
    put(lids[2], [{"userId": u1, "status": "present"}, {"userId": u2, "status": "excused"}])
    assert put(lids[2], [{"userId": 999999, "status": "present"}]).status_code == 404
    assert client.put(f"/api/groups/{gid}/lessons/{lids[0]}/attendance", headers=auth(s1), json={"marks": [{"userId": u1, "status": "present"}]}).status_code == 403

    reg = client.get(f"/api/groups/{gid}/attendance", headers=auth(T)).json()
    rows = {s["id"]: s for s in reg["students"]}
    assert rows[u1]["summary"]["rate"] == 100 and rows[u1]["summary"]["late"] == 1
    assert rows[u2]["summary"]["rate"] == 0 and rows[u2]["summary"]["excused"] == 1 and rows[u2]["absentStreak"] == 0
    assert rows[u2]["cells"][str(lids[0])]["note"] == "sick" and reg["unmarked"] == 0
    assert reg["lessons"][0]["summary"]["present"] == 1 and reg["lessons"][0]["summary"]["absent"] == 1

    # clearing a mark
    put(lids[2], [{"userId": u2, "status": None}])
    reg = client.get(f"/api/groups/{gid}/attendance", headers=auth(T)).json()
    assert {s["id"]: s for s in reg["students"]}[u2]["absentStreak"] == 2

    # stats, student report, student view
    det = client.get(f"/api/groups/{gid}", headers=auth(T)).json()
    st = {m["id"]: m["stats"] for m in det["members"]}
    assert st[u1]["attendance"] == 100 and st[u2]["absences"] == 2
    assert next(l for l in det["lessons"] if l["id"] == lids[0])["attendance"]["marked"] == 2
    rep = client.get(f"/api/groups/{gid}/members/{u2}/report", headers=auth(T)).json()
    assert rep["attendance"]["summary"]["absent"] == 2 and rep["attendance"]["lessons"][0]["status"] is None
    mine = client.get(f"/api/classes/{gid}", headers=auth(s1)).json()
    assert mine["attendance"]["rate"] == 100 and next(l for l in mine["lessons"] if l["id"] == lids[1])["myAttendance"] == "late"

    # cancelled lessons cannot be marked and leave the register
    client.patch(f"/api/groups/{gid}/lessons/{lids[0]}", headers=auth(T), json={"isCancelled": True})
    assert put(lids[0], [{"userId": u1, "status": "present"}]).status_code == 400
    assert len(client.get(f"/api/groups/{gid}/attendance", headers=auth(T)).json()["lessons"]) == 2
    # leaving the group drops the marks
    assert client.delete(f"/api/groups/{gid}/members/{u2}", headers=auth(T)).status_code == 204
    assert [s["id"] for s in client.get(f"/api/groups/{gid}/attendance", headers=auth(T)).json()["students"]] == [u1]
