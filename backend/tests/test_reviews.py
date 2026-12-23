"""Missed questions come back at growing intervals; full and half tests follow the SAT blueprint."""
from collections import Counter
from datetime import timedelta

from app.database import SessionLocal, utcnow
from app.models import Review

from .conftest import auth, register


def _state(client, h):
    return client.get("/api/me/state", headers=h).json()


def _answer(client, h, q, right):
    r = client.post("/api/progress/answer", headers=h, json={"questionId": q["id"], "response": q["answer"] if right else (q["answer"] + 1) % 4})
    assert r.status_code == 200 and r.json()["correct"] is right


def _move(uid, qid, **delta):
    with SessionLocal() as db:
        db.get(Review, (uid, qid)).due_at = utcnow() + timedelta(**delta)
        db.commit()


def _row(uid, qid):
    with SessionLocal() as db:
        r = db.get(Review, (uid, qid))
        return r and (r.stage, round((r.due_at - utcnow()).total_seconds() / 86400))


def test_missed_question_returns_until_it_sticks(client):
    h = auth(register(client, "spaced@example.com"))
    uid = _state(client, h)["user"]["id"]
    q, clean = client.post("/api/questions/page", headers=h, json={"skill": "central"}).json()["questions"][:2]
    qid = q["id"]
    _answer(client, h, clean, True)
    assert _row(uid, clean["id"]) is None  # never missed: nothing to repeat

    _answer(client, h, q, False)
    assert _row(uid, qid) == (0, 1) and _state(client, h)["learning"]["due"] == []
    _answer(client, h, q, True)
    st = _state(client, h)
    assert _row(uid, qid) == (1, 3) and qid not in st["mistakes"]
    assert st["learning"]["review"]["reinforcing"] == 1 and st["learning"]["review"]["next"]
    _answer(client, h, q, True)
    assert _row(uid, qid) == (1, 3)  # repeating it right away does not count

    for expected in ((2, 7), (3, 21)):
        _move(uid, qid, days=-1)
        assert _state(client, h)["learning"]["due"] == [qid]
        _answer(client, h, q, True)
        assert _row(uid, qid) == expected
    _move(uid, qid, days=-1)
    _answer(client, h, q, False)
    assert _row(uid, qid) == (0, 1)  # forgotten: start over
    for _ in range(4):
        _move(uid, qid, days=-1)
        _answer(client, h, q, True)
    assert _row(uid, qid) is None

    _answer(client, h, q, False)
    assert client.delete("/api/me/progress", headers=h).status_code == 204
    assert _row(uid, qid) is None


def test_mixed_tests_follow_the_blueprint(client):
    h = auth(register(client, "blueprint@example.com"))

    def modules(**selection):
        s = client.post("/api/sessions", headers=h, json={"config": {"section": "full"}, "selection": {"kind": "test", **selection}}).json()
        assert len(set(s["qids"])) == len(s["qids"])
        qs = {q["id"]: q for q in client.post("/api/questions/batch", headers=h, json=s["qids"]).json()["questions"]}
        return [Counter(qs[i]["domain"] for i in s["qids"][m["start"]:m["end"]]) for m in s["modules"]]

    rw = {"info": 7, "craft": 8, "expression": 5, "conventions": 7}
    math = {"algebra": 8, "advanced": 8, "psda": 3, "geo": 3}
    assert modules(rwCount=54, mathCount=44) == [rw, rw, math, math]
    assert modules(rwCount=27, mathCount=22) == [rw, math]
    # A narrow filter still fills the test.
    assert sum(map(sum, (m.values() for m in modules(rwCount=27, mathCount=22, filters={"source": "dsat", "region": "Asia"})))) == 49
