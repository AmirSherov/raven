"""One-time migration: scores stored before the single scale are recalculated from the saved answers."""
import json
import logging

from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from ..config import get_settings
from ..models import AssignmentProgress, HomeworkAttempt, Question, TestSession
from ..models.exam import Exam, Participant
from .exams import items, original, rank
from .grading import score_answers, score_session
from .seed import _meta, _set_meta

log = logging.getLogger("raven.rescore")
KEY, SCALE = "score_scale", "2"
SECTIONS = ("rw", "math", "total")


def migrate(db: Session) -> None:
    if _meta(db, KEY) == SCALE:
        return
    before = {"sessions": {}, "homeworkAttempts": {}, "assignmentProgress": {}, "exams": {}}
    bank = {q.id: q for q in db.scalars(select(Question))}
    sessions = _sessions(db, bank, before["sessions"])
    _homework(db, bank, sessions, before)
    _exams(db, before["exams"])
    if any(before.values()):
        path = get_settings().data_dir / f"scores-before-scale-{SCALE}.json"
        try:
            with path.open("x", encoding="utf-8") as f:  # an earlier backup holds the original scores: keep it
                json.dump(before, f)
        except FileExistsError:
            pass
    _set_meta(db, KEY, SCALE)
    db.commit()
    log.info("Scores moved to scale %s: %s", SCALE, {k: len(v) for k, v in before.items()})


def _sessions(db, bank, before):
    out = {}
    ids = list(db.scalars(select(TestSession.id).where(TestSession.status == "done")))
    for k in range(0, len(ids), 200):
        for s in db.scalars(select(TestSession).where(TestSession.id.in_(ids[k:k + 200])).options(selectinload(TestSession.items))):
            pairs = [(bank[i.question_id], i.answer) for i in s.items if i.question_id in bank]
            if not s.score or not pairs:
                continue
            before[s.id], out[s.id] = s.score, score_session(pairs)
            # Explicit updated_at: recalculating is not activity and must not reorder the history.
            db.execute(update(TestSession).where(TestSession.id == s.id).values(score=out[s.id], updated_at=TestSession.updated_at)
                       .execution_options(synchronize_session=False))
            db.expunge(s)  # keep memory flat on large histories
    return out


def _homework(db, bank, sessions, before):
    attempts = {}
    for a in db.scalars(select(HomeworkAttempt)):
        rows = [(q.section, q.difficulty, q.type, x.get("ok")) for x in a.answers or [] if (q := bank.get(x["q"]))]
        if not a.score or not rows:
            continue
        new = score_answers(rows)
        before["homeworkAttempts"][a.id] = a.score
        a.score = attempts[a.id] = {k: new[k] for k in SECTIONS}
    for p in db.scalars(select(AssignmentProgress).where(AssignmentProgress.score.isnot(None))):
        new = attempts.get(p.score.get("attemptId")) or sessions.get(p.score.get("sessionId"))
        if not new:
            continue
        before["assignmentProgress"][f"{p.assignment_id}:{p.user_id}"] = p.score
        db.execute(update(AssignmentProgress).where(AssignmentProgress.assignment_id == p.assignment_id, AssignmentProgress.user_id == p.user_id)
                   .values(score={**p.score, **{k: new[k] for k in SECTIONS}}, updated_at=AssignmentProgress.updated_at)
                   .execution_options(synchronize_session=False))


def _exams(db, before):
    for e in db.scalars(select(Exam).where(Exam.status == "finished")):
        people = list(db.scalars(select(Participant).where(Participant.exam_id == e.id)))
        for p in people:
            pairs = [original(i) for i in items(db, p)] if p.score else []
            if pairs:
                before[f"{e.id}:{p.user_id}"] = {"score": p.score, "rank": p.rank}
                p.score = score_session(pairs)
        rank(people)
