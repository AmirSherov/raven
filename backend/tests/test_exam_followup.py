"""A live exam leads to practice for the student and homework for the class, never to reserved questions."""
from collections import Counter

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Question
from app.models.exam import Participant
from app.services import exam_followup, exams as svc

from .conftest import auth, register
from .test_exams import room, run


def test_exam_leads_to_practice_and_homework(client, admin):
    c = client
    eid, path, a, [(h, uid), (other, _)] = room(c, admin, 2, format="math", moduleCount=1)
    run(c, eid, path, a)
    with SessionLocal() as db:
        items = svc.items(db, db.get(Participant, (eid, uid)))
        missed = {i.slot["skill"] for i in items[:6]}
        answers = {i.position: svc.render(i, True)["answer"] for i in items if i.slot["skill"] not in missed}
    for n, answer in answers.items():
        c.put(f"{path}/paper/{n}", headers=h, json={"answer": answer}).raise_for_status()
    start = {"config": {"title": "After", "examId": 999}, "selection": {"kind": "exam", "examId": eid, "count": 10}}
    c.post(path + "/finish", headers=a).raise_for_status()
    assert c.post("/api/sessions", headers=h, json=start).status_code == 404  # not published yet
    c.post(path + "/publish", headers=a).raise_for_status()

    result = c.get(path + "/my-result", headers=h).json()
    weak = [x["skill"] for x in result["focus"]]
    assert 1 <= len(weak) <= 3 and set(weak) <= missed and result["practice"] is None
    assert all(x["correct"] < x["count"] for x in result["focus"])
    r = c.post("/api/sessions", headers=h, json=start)
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["config"]["examId"] == eid and len(set(s["qids"])) == 10
    with SessionLocal() as db:
        qs = list(db.scalars(select(Question).where(Question.id.in_(s["qids"]))))
        assert not any(q.exam_only for q in qs)
        assert set(Counter(q.skill_id for q in qs)) == set(weak)
    assert c.get(path + "/my-result", headers=h).json()["practice"] == {"id": s["id"], "status": "in_progress", "correct": None, "count": 10}
    c.post(f"/api/sessions/{s['id']}/finish", headers=h).raise_for_status()
    assert c.get(path + "/my-result", headers=h).json()["practice"]["status"] == "done"
    again = c.post("/api/sessions", headers=h, json=start).json()["qids"]
    assert not set(again) & set(s["qids"])  # new questions the second time
    stranger = auth(register(c, "exam-stranger@example.com"))
    assert c.post("/api/sessions", headers=stranger, json=start).status_code == 404
    assert next(x for x in c.get("/api/classes/exams", headers=h).json() if x["id"] == eid)["publishedAt"]

    report = c.get(path + "/results", headers=a).json()
    topics = [x["skill"] for x in report["focus"]]
    assert len(topics) == 3
    assert [x["skill"] for x in c.get(f"{path}/participants/{uid}", headers=a).json()["focus"]] == weak
    gid = c.get(path + "/state", headers=a).json()["groupId"]
    hw = c.post(f"/api/groups/{gid}/assignments", headers=a, json={"title": "After exam", "practice": {"skills": topics, "count": 15}})
    assert hw.status_code == 201, hw.text
    practice = hw.json()["practice"]
    assert practice["skills"] == topics and not practice["picked"]
    with SessionLocal() as db:
        qs = list(db.scalars(select(Question).where(Question.id.in_(practice["qids"]))))
        assert Counter(q.skill_id for q in qs) == dict.fromkeys(topics, 5) and not any(q.exam_only for q in qs)
    assert c.post(f"/api/groups/{gid}/assignments", headers=a, json={"title": "x", "practice": {"skills": ["nope"]}}).status_code == 422


def test_focus_prefers_topics_with_more_evidence():
    stats = {"a": {"correct": 0, "count": 1}, "b": {"correct": 1, "count": 6}, "c": {"correct": 4, "count": 4}}
    assert [x["skill"] for x in exam_followup.focus(stats)] == ["b", "a"]
