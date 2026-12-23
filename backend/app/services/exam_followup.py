"""What happens after a live exam: weak topics turn into practice for the student and homework for the class.

Exam questions stay reserved. Follow-up work uses questions of the same skills from the open bank.
"""
from itertools import cycle

from sqlalchemy import select

from ..models import TestSession
from ..models.exam import Exam, Participant
from . import exams as svc
from .grading import is_correct
from .practice import LEVELS, rng

TOPICS = 3


def focus(stats: dict[str, dict], limit: int = TOPICS) -> list[dict]:
    """Weakest skills first, by the same smoothed accuracy as the student's skill ranking."""
    weak = [dict(skill=k, correct=v["correct"], count=v["count"]) for k, v in stats.items() if v["correct"] < v["count"]]
    return sorted(weak, key=lambda x: ((x["correct"] + 3) / (x["count"] + 5), x["skill"]))[:limit]


def skill_stats(rows) -> dict[str, dict]:
    out = {}
    for i, q, ok in rows:
        s = out.setdefault(i.slot["skill"], dict(correct=0, count=0))
        s["count"] += 1
        s["correct"] += int(ok)
    return out


def graded(db, p) -> list[tuple]:
    return [(i, q, is_correct(q, a)) for i in svc.items(db, p) for q, a in (svc.original(i),)]


def last_practice(db, uid: int, eid: int) -> dict | None:
    s = db.scalar(select(TestSession).where(TestSession.user_id == uid, TestSession.config["examId"].as_integer() == eid)
                  .order_by(TestSession.started_at.desc()).limit(1))
    if not s:
        return None
    score = s.score or {}
    return dict(id=s.id, status=s.status, correct=score.get("correct"), count=score.get("count") or len(s.items))


def practice(db, uid: int, eid: int | None, bank: dict, attempts: dict, count: int) -> list[str] | None:
    """Questions like the ones missed in a published exam, or None when this student has no such result."""
    e = db.get(Exam, eid) if eid else None
    p = db.get(Participant, (eid, uid)) if e else None
    if not p or e.status != "finished" or not e.results_published_at or p.status != "submitted":
        return None
    rows = graded(db, p)
    topics = [x["skill"] for x in focus(skill_stats(rows))]
    missed = {k: cycle([q.difficulty for i, q, ok in rows if not ok and i.slot["skill"] == k]) for k in topics}
    pools = {k: [q for q in bank.values() if q["skill"] == k] for k in topics}
    out, stems = [], set()
    while len(out) < count and any(pools.values()):
        for k in topics:
            level = LEVELS.index(next(missed[k]))
            pools[k] = [q for q in pools[k] if (q.get("passage") or q["prompt"]) not in stems]
            if not pools[k] or len(out) >= count:
                continue
            rng.shuffle(pools[k])
            q = min(pools[k], key=lambda q: (q["id"] in attempts, attempts.get(q["id"], {}).get("last", False),
                                             abs(LEVELS.index(q["difficulty"]) - level)))
            stems.add(q.get("passage") or q["prompt"])
            out.append(q)
    return [q["id"] for q in sorted(out, key=lambda q: LEVELS.index(q["difficulty"]))]
