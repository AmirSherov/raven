"""Scores saved on the old scale move to the single scale once, without touching anything else."""
import json
from types import SimpleNamespace

from sqlalchemy import select

from app.config import get_settings
from app.database import SessionLocal, utcnow
from app.models import AppMeta, AssignmentProgress, HomeworkAttempt, Question, TestSession
from app.models.exam import Exam, ExamItem, Participant
from app.services import rescore
from app.services.exams import rank
from app.services.grading import score_answers

from .conftest import auth, register

OLD = {"rw": 111, "math": 111, "total": 222, "correct": 0, "count": 0}
SNAPSHOT = ("section", "difficulty", "type", "answer", "choices", "prompt", "passage", "explanation")


def test_old_scores_move_once(client, admin):
    a, h = auth(admin), auth(register(client, "rescore@example.com"))
    g = client.post("/api/groups", headers=a, json={"name": "Rescore"}).json()
    client.post("/api/classes/join", headers=h, json={"code": g["joinCode"]}).raise_for_status()
    uid = client.get("/api/me", headers=h).json()["id"]

    def finished(mode, right):
        s = client.post("/api/sessions", headers=h, json={"config": {"mode": mode}, "selection": {"kind": "test", "rwCount": 10, "mathCount": 10}}).json()
        for q in client.post("/api/questions/batch", headers=h, json=s["qids"][:right]).json()["questions"]:
            client.put(f"/api/sessions/{s['id']}/questions/{q['id']}", headers=h, json={"answer": q["answer"]}).raise_for_status()
        return client.post(f"/api/sessions/{s['id']}/finish", headers=h).json()

    test, retry = finished("test", 12), finished("retry", 3)
    assert test["score"]["correct"] == 12 and retry["score"] is None
    path = get_settings().data_dir / "scores-before-scale-2.json"
    path.unlink(missing_ok=True)
    with SessionLocal() as db:
        s = db.get(TestSession, test["id"])
        s.score = OLD
        db.flush()
        stamp = s.updated_at
        hw = client_homework(db, g["id"], uid, s)
        qs = list(db.scalars(select(Question).where(Question.exam_only, Question.type == "mcq").limit(4)))
        e = Exam(group_id=g["id"], title="Past", status="finished", modules=[], rules={}, starts_at=utcnow(), ends_at=utcnow())
        db.add(e)
        db.flush()
        other = client.get("/api/me", headers=a).json()["id"]
        for user, right, place in ((uid, 4, 2), (other, 1, 1)):  # places the old scale had the wrong way round
            db.add(Participant(exam_id=e.id, user_id=user, status="submitted", score=OLD, rank=place))
            for n, q in enumerate(qs):
                db.add(ExamItem(exam_id=e.id, user_id=user, position=n, question_id=q.id, slot={}, snapshot={k: getattr(q, k) for k in SNAPSHOT},
                                answer=str(q.answer) if n < right else None))
        db.delete(db.get(AppMeta, rescore.KEY))
        db.commit()
        eid = e.id
        rescore.migrate(db)
    with SessionLocal() as db:
        s = db.get(TestSession, test["id"])
        assert s.score == test["score"] and s.updated_at == stamp
        assert db.get(TestSession, retry["id"]).score is None
        progress = db.get(AssignmentProgress, (hw, uid))
        assert progress.score["total"] == test["score"]["total"] and progress.score["attempts"] == 2
        assert db.scalar(select(HomeworkAttempt).where(HomeworkAttempt.assignment_id == hw)).score["rw"] == test["score"]["rw"]
        assert db.get(Participant, (eid, uid)).rank == 1 and db.get(Participant, (eid, other)).rank == 2
        assert db.get(Participant, (eid, uid)).score["correct"] == 4
        saved = json.loads(path.read_text(encoding="utf-8"))
        assert saved["sessions"][test["id"]] == OLD and saved["exams"][f"{eid}:{uid}"]["rank"] == 2
        s.score = OLD
        db.commit()
        rescore.migrate(db)  # already done: later starts change nothing
        assert db.get(TestSession, test["id"]).score == OLD


def client_homework(db, gid, uid, s):
    from app.models import Assignment
    a = Assignment(group_id=gid, title="Set", practice={"qids": [i.question_id for i in s.items]})
    db.add(a)
    db.flush()
    bank = {q.id: q for q in db.scalars(select(Question).where(Question.id.in_([i.question_id for i in s.items])))}
    att = HomeworkAttempt(assignment_id=a.id, user_id=uid, session_id=s.id, correct=12, count=20, score={k: OLD[k] for k in ("rw", "math", "total")},
                          answers=[{"q": i.question_id, "a": i.answer, "ok": i.answer is not None and bool(bank[i.question_id])} for i in s.items])
    db.add(att)
    db.flush()
    db.add(AssignmentProgress(assignment_id=a.id, user_id=uid, score={**OLD, "attemptId": att.id, "attempts": 2}))
    db.flush()
    return a.id


def test_equal_results_share_a_place():
    people = [SimpleNamespace(user_id=n, status="submitted", rank=None, score={"total": t, "correct": 5}) for n, t in enumerate((900, 1100, 1100, 700))]
    rank(people)
    assert [p.rank for p in people] == [3, 1, 1, 4]


def test_difficulty_counts_the_same_everywhere():
    def test(level, right):
        return score_answers([("rw", level, "mcq", n < right) for n in range(20)])
    assert test("easy", 12)["rw"] < test("medium", 12)["rw"] < test("hard", 12)["rw"]
    assert test("medium", 20)["total"] == 1600 and test("medium", 0)["total"] == 400
