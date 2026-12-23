"""Two-stage full tests: module 2 of each section is easier or harder depending on module 1.

A session is created with provisional second modules. When the student leaves module 1, ``route`` grades it and
deals module 2 again: the same skills, a level mix for the chosen route, questions this student has not seen first.
"""
from math import ceil
from random import SystemRandom

from sqlalchemy import delete, update
from sqlalchemy.orm import Session

from ..database import utcnow
from ..models import SessionQuestion, TestSession
from .grading import is_correct
from .learning import modules

rng = SystemRandom()
LEVELS = ("easy", "medium", "hard")
PASS = 0.6  # share of module 1 that opens the harder module 2
MIX = {"easier": {"easy": .55, "medium": .35, "hard": .1}, "harder": {"easy": .1, "medium": .3, "hard": .6}}


class NotRoutable(ValueError):
    pass


def eligible(selection, sections) -> bool:
    """Full tests of mixed difficulty: exactly two modules per section."""
    if not selection or selection.kind not in ("form", "test"):
        return False
    if selection.kind == "test" and (selection.descending or selection.filters.difficulty != "all"):
        return False
    return [(m["section"], m["moduleNo"]) for m in modules(sections)] == [("rw", 1), ("rw", 2), ("math", 1), ("math", 2)]


def _stem(q):
    return q.get("passage") or q["prompt"] + str(q.get("table") or "")


def deal(bank, skills, level, used, reserved, seen, config):
    """Pick one question per skill slot. ``used`` never repeats; ``reserved`` and ``seen`` are last resorts."""
    n = len(skills)
    want = {name: ceil(share * n) for name, share in MIX[level].items()}
    target = LEVELS.index("hard" if level == "harder" else "easy")
    stems = {_stem(bank[i]) for i in used if i in bank}
    studies = {bank[i].get("investigation") for i in used if i in bank} - {None}
    pools = {}
    for skill in set(skills):
        pools[skill] = [q for q in bank.values() if q["skill"] == skill and q["id"] not in used and _stem(q) not in stems
                        and all(config.get(k) in (None, "all", q[k]) for k in ("source", "region"))]
        rng.shuffle(pools[skill])
    slots = list(skills)
    rng.shuffle(slots)
    out = []

    def take(skill, choose):
        options = [q for q in pools[skill] if _stem(q) not in stems and q.get("investigation") not in studies and choose(q)]
        if not options:
            return False
        q = min(options, key=lambda q: (q["id"] in reserved, q["id"] in seen, seen.get(q["id"], {}).get("lastAt") or 0,
                                        abs(LEVELS.index(q["difficulty"]) - target)))
        pools[skill].remove(q)
        stems.add(_stem(q))
        if q.get("investigation"):
            studies.add(q["investigation"])
        out.append(q)
        return True

    # Fill the levels that define the route first, with unseen questions only.
    for name in sorted(LEVELS, key=lambda x: -MIX[level][x]):
        for skill in list(slots):
            if want[name] and len(out) < n and take(skill, lambda q: q["difficulty"] == name and q["id"] not in seen and q["id"] not in reserved):
                want[name] -= 1
                slots.remove(skill)
    left = [s for s in slots if not take(s, lambda q: True)]
    return [q["id"] for q in sorted(out, key=lambda q: LEVELS.index(q["difficulty"]))], left


def route(db: Session, s: TestSession, index: int, bank: dict, forms: list, seen: dict) -> None:
    """Close module ``index`` (a first module) and deal the next one. Repeating the call changes nothing."""
    db.execute(update(TestSession).where(TestSession.id == s.id).values(updated_at=utcnow()))  # serialises concurrent tabs
    db.refresh(s)
    if s.status != "in_progress" or not s.config.get("adaptive"):
        raise NotRoutable("This test has no adaptive module to open")
    items = list(s.items)
    mods = modules([i.question.section for i in items])
    if index >= len(mods) or mods[index]["moduleNo"] != 1 or index + 1 >= len(mods):
        raise NotRoutable("This module does not lead to an adaptive one")
    first, second = mods[index], mods[index + 1]
    section = first["section"]
    routes = dict(s.config.get("routes") or {})
    if section in routes:
        return
    if section == "math" and "rw" not in routes:
        raise NotRoutable("Finish Reading and Writing first")
    graded = items[first["start"]:first["end"]]
    correct = sum(is_correct(i.question, i.answer) for i in graded)
    level = "harder" if correct >= PASS * len(graded) else "easier"
    old = items[second["start"]:second["end"]]
    outside = {i.question_id for i in items if i not in old}
    # The opening modules of the numbered tests stay unseen until those tests are taken.
    openers = {q for f in forms for m in modules([bank[x]["section"] for x in f]) if m["moduleNo"] == 1 for q in f[m["start"]:m["end"]]}
    picked, missing = deal(bank, [i.question.skill_id for i in old], level, outside, openers, seen, s.config)
    keep = [i.question_id for i in old if i.question_id not in picked]
    picked += keep[:len(missing)]  # a skill ran dry: keep provisional questions so the module stays full
    db.execute(delete(SessionQuestion).where(SessionQuestion.session_id == s.id, SessionQuestion.question_id.in_([i.question_id for i in old])))
    for i in old:
        db.expunge(i)
    db.add_all(SessionQuestion(session_id=s.id, question_id=q, position=second["start"] + k) for k, q in enumerate(picked))
    s.config = {**s.config, "routes": {**routes, section: {"level": level, "correct": correct, "count": len(graded)}}}
    db.flush()
    db.expire(s, ["items"])


def locked(s: TestSession, item: SessionQuestion) -> bool:
    """Answers of a first module are final once they have decided the route."""
    routes = s.config.get("routes") or {}
    if not routes:
        return False
    mods = modules([i.question.section for i in s.items])
    return any(m["moduleNo"] == 1 and m["section"] in routes and m["start"] <= item.position < m["end"] for m in mods)
