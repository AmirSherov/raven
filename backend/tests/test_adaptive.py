"""Module 2 of a full test depends on module 1, and both routes share one score scale."""
from collections import Counter

from app.database import SessionLocal
from app.models import SessionQuestion
from app.services.grading import section_score

from .conftest import auth, register


class Test_:
    """A student taking a full test through the API."""
    __test__ = False

    def __init__(self, client, h, **selection):
        self.c, self.h = client, h
        r = client.post("/api/sessions", headers=h, json={"config": {"section": "full", "routes": {"rw": {"level": "harder"}}}, "selection": selection or {"kind": "form", "number": 1}})
        assert r.status_code == 201, r.text
        self.s = r.json()
        self.path = "/api/sessions/" + self.s["id"]

    def part(self, m):
        mod = self.s["modules"][m]
        ids = self.s["qids"][mod["start"]:mod["end"]]
        qs = {q["id"]: q for q in self.c.post("/api/questions/batch", headers=self.h, json=ids).json()["questions"]}
        return [qs[i] for i in ids]

    def answer(self, m, right):
        for i, q in enumerate(self.part(m)):
            wrong = (int(q["answer"]) + 1) % 4 if q["type"] == "mcq" else "-999"
            r = self.c.put(f"{self.path}/questions/{q['id']}", headers=self.h, json={"answer": q["answer"] if i < right else wrong})
            assert r.status_code == 200, r.text

    def ace(self, m):
        """Every answer right, written straight to the database (long scenarios)."""
        with SessionLocal() as db:
            for q in self.part(m):
                db.get(SessionQuestion, (self.s["id"], q["id"])).answer = str(q["answer"])
            db.commit()

    def close(self, m, status=200):
        r = self.c.post(f"{self.path}/modules/{m}/finish", headers=self.h)
        assert r.status_code == status, r.text
        if status == 200:
            self.s = r.json()
        return r.json()

    def finish(self):
        self.s = self.c.post(self.path + "/finish", headers=self.h).json()
        return self.s


def levels(qs):
    return Counter(q["difficulty"] for q in qs)


def test_second_module_follows_the_first(client):
    h = auth(register(client, "adaptive@example.com"))
    t = Test_(client, h)
    assert t.s["config"]["adaptive"] is True and "routes" not in t.s["config"]  # the client cannot choose its route
    before = t.s
    skills = Counter(q["skill"] for q in t.part(1))
    t.close(2, 409)  # sections go in order
    t.close(1, 409)
    t.answer(0, 17)
    t.close(0)
    assert t.s["config"]["routes"] == {"rw": {"level": "harder", "correct": 17, "count": 27}}
    assert t.s["qids"][:27] == before["qids"][:27] and t.s["qids"][54:] == before["qids"][54:]
    assert t.s["modules"] == before["modules"] and len(set(t.s["qids"])) == 98
    hard = t.part(1)
    assert Counter(q["skill"] for q in hard) == skills
    assert levels(hard)["hard"] >= 15 and levels(hard)["easy"] <= 4
    again = list(t.s["qids"])
    t.close(0)
    assert t.s["qids"] == again  # a repeated request keeps the module
    qid = again[0]
    assert client.put(f"{t.path}/questions/{qid}", headers=h, json={"answer": "1"}).status_code == 409
    assert client.put(f"{t.path}/questions/{qid}", headers=h, json={"timeSpent": 50}).status_code == 200

    t.answer(1, 27)
    t.answer(2, 13)  # one short of 60%
    t.close(2)
    assert t.s["config"]["routes"]["math"]["level"] == "easier"
    easy = t.part(3)
    assert levels(easy)["easy"] >= 12 and levels(easy)["hard"] <= 3
    t.answer(3, 22)
    done = t.finish()
    assert done["score"]["rw"] > done["score"]["math"] and done["score"]["math"] <= 600
    t.close(2, 409)
    other = auth(register(client, "adaptive-other@example.com"))
    assert client.post(f"{t.path}/modules/0/finish", headers=other).status_code == 404


def test_perfect_and_blank_tests(client):
    h = auth(register(client, "extremes@example.com"))
    t = Test_(client, h)
    for m, n in enumerate((27, 27, 22, 22)):
        t.answer(m, n)
        if m in (0, 2):
            t.close(m)
    assert t.finish()["score"]["total"] == 1600
    blank = Test_(client, h, kind="form", number=2)
    assert blank.finish()["score"]["total"] == 400  # submitted without reaching module 2


def test_modules_stay_new_across_all_forms(client):
    """A strong student takes all twelve tests: nothing repeats inside a test and openers are never spoiled."""
    h = auth(register(client, "marathon@example.com"))
    openers = {}
    for n in range(1, 13):
        s = Test_(client, h, kind="form", number=n).s
        openers[n] = set(s["qids"][:27] + s["qids"][54:76])
    seen, hard = set(), []
    for n in range(1, 13):
        t = Test_(client, h, kind="form", number=n)
        assert not openers[n] & seen
        for m in range(4):
            t.ace(m)
            if m in (0, 2):
                t.close(m)
        assert len(set(t.s["qids"])) == 98
        repeats = seen & set(t.s["qids"])
        assert not repeats, (n, len(repeats))
        seen |= set(t.s["qids"])
        hard.append(levels(t.part(1))["hard"] + levels(t.part(3))["hard"])
        t.finish()
    assert hard[0] >= 28 and min(hard) >= 15


def test_only_full_mixed_tests_adapt(client):
    h = auth(register(client, "fixed@example.com"))
    full = dict(kind="test", rwCount=54, mathCount=44)
    assert Test_(client, h, **full).s["config"].get("adaptive")
    for other in (dict(full, descending=True), dict(full, filters={"difficulty": "hard"}), dict(kind="test", rwCount=27, mathCount=22)):
        t = Test_(client, h, **other)
        assert "adaptive" not in t.s["config"]
        t.close(0, 409)
    t = Test_(client, h, **dict(full, filters={"source": "dsat"}))
    t.close(0)
    assert t.s["config"]["routes"]["rw"]["level"] == "easier" and {q["source"] for q in t.part(1)} == {"dsat"}


def test_scale_is_monotone_and_fair_between_routes():
    first = [("easy", True)] * 9 + [("medium", True)] * 9 + [("hard", True)] * 9
    hard = first + [("easy", True)] * 3 + [("medium", True)] * 8 + [("hard", True)] * 16
    easy = first + [("easy", True)] * 15 + [("medium", True)] * 9 + [("hard", True)] * 3
    for items in (hard, easy):
        scores = [section_score(items, n) for n in range(55)]
        assert scores == sorted(scores) and scores[0] == 200 and scores[-1] == 800
    assert all(section_score(hard, n) > section_score(easy, n) for n in range(20, 50))
    assert section_score(easy, 16 + 27) < 600  # the best result still on the easier route
