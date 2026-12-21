"""A common module plan, then independent, reproducible papers."""

from collections import Counter, defaultdict
from random import Random

from fastapi import HTTPException
from sqlalchemy import select

from ..models import AppMeta, Assignment, Attempt, Bookmark, Question, SessionQuestion
from ..models.exam import ExamItem

LEVELS = ("easy", "medium", "hard")
DOMAINS = {
    "rw": {"info": 7, "craft": 8, "expression": 5, "conventions": 7},
    "math": {"algebra": 8, "advanced": 8, "psda": 3, "geo": 3},
}


def reserve(db):
    """One-time split. Keep previously assigned, saved or attempted items available."""
    key = "exam_pool_v2"
    if db.get(AppMeta, key):
        return
    used = {qid for a in db.scalars(select(Assignment.practice)) for qid in (a or {}).get("qids", [])}
    for model in (Attempt, SessionQuestion, Bookmark):
        used.update(db.scalars(select(model.question_id).distinct()))
    # Preserve the original split (91-120) on fresh installs as well as upgrades.
    groups = defaultdict(list)
    candidates = select(Question).where(Question.is_active).order_by(
        Question.number.between(91, 120).desc(), Question.number.desc(), Question.id
    )
    for q in db.scalars(candidates):
        if not q.id.startswith("c-"):
            groups[q.skill_id, q.difficulty].append(q)
    if not groups:
        return
    for items in groups.values():
        need = round(len(items) / 4) - sum(bool(q.exam_only) for q in items)
        for q in items:
            if need > 0 and q.id not in used and q.exam_only is None:
                q.exam_only = True
                need -= 1
    db.add(AppMeta(key=key, value="1"))
    db.commit()


def pool(db):
    return list(
        db.scalars(
            select(Question)
            .where(Question.is_active, Question.exam_only)
            .order_by(Question.id)
            .execution_options(exam_pool=True)
        )
    )


def build(config, bank):
    by_id = {q.id: q for q in bank}
    skills = defaultdict(set)
    counts = Counter(q.skill_id for q in bank)
    sections = {}
    for q in bank:
        skills[q.domain_id].add(q.skill_id)
        sections[q.skill_id] = q.section
    modules, slots = [], []
    fmt = config.format
    if fmt in ("custom", "fixed"):
        if fmt == "fixed":
            if len(set(config.qids)) != len(config.qids) or not set(config.qids) <= by_id.keys():
                raise HTTPException(422, "Select distinct exam questions")
            slots = [
                dict(skill=by_id[i].skill_id, difficulty=by_id[i].difficulty, qid=i, module=0)
                for i in config.qids
            ]
        else:
            slots = [
                dict(skill=s.skill, difficulty=s.difficulty, module=0)
                for s in config.blueprint
                for _ in range(s.count)
            ]
        if not 1 <= len(slots) <= 150:
            raise HTTPException(422, "Select 1–150 questions")
        modules.append(dict(section="mixed", count=len(slots), seconds=90 * len(slots)))
    else:
        for sec in ["rw", "math"] if fmt in ("full", "half") else [fmt]:
            if sec == "math" and modules:
                modules.append(dict(section="break", count=0, seconds=600))
            for n in range(2 if fmt == "full" else 1 if fmt == "half" else config.moduleCount):
                start = len(slots)
                for domain, count in DOMAINS[sec].items():
                    options = sorted(skills[domain])
                    if not options:
                        raise HTTPException(422, f"No exam questions for {domain}")
                    for j in range(count):
                        index = j + n * count
                        slots.append(
                            dict(
                                skill=options[index % len(options)],
                                difficulty=LEVELS[(index // len(options) + j % len(options)) % 3],
                                module=len(modules),
                            )
                        )
                modules.append(
                    dict(section=sec, count=len(slots) - start, seconds=(32 if sec == "rw" else 35) * 60)
                )
    for skill, need in Counter(s["skill"] for s in slots).items():
        if counts[skill] < need:
            raise HTTPException(422, f"{skill}: need {need}, available {counts[skill]}")
    for s in slots:
        s["section"] = sections[s["skill"]]
    if config.minutes:
        duration = sum(m["seconds"] for m in modules)
        for m in modules:
            m["seconds"] = round(config.minutes * 60 * m["seconds"] / duration)
        modules[-1]["seconds"] += config.minutes * 60 - sum(m["seconds"] for m in modules)
    return slots, modules


def generate(db, exam, participants):
    bank = pool(db)
    slots, exam.modules = build_from_saved(exam, bank)
    by_skill = defaultdict(list)
    for q in bank:
        by_skill[q.skill_id].append(q)
    seen = defaultdict(set)
    for uid, qid in db.execute(
        select(Attempt.user_id, Attempt.question_id).where(Attempt.user_id.in_([p.user_id for p in participants]))
    ):
        seen[uid].add(qid)
    usage = Counter()
    last_perm = {}
    for p in sorted(participants, key=lambda p: p.user_id):
        rng = Random(f"{exam.id}:{p.user_id}")
        used = set()
        variant = list(slots)
        if exam.format == "fixed":
            rng.shuffle(variant)
        for pos, slot in enumerate(variant):

            def priority(q, slot=slot, p=p, rng=rng):
                delta = abs(LEVELS.index(q.difficulty) - LEVELS.index(slot["difficulty"]))
                return delta, usage[q.id], q.id in seen[p.user_id], rng.random()

            q = min(
                (q for q in by_skill[slot["skill"]] if q.id not in used and q.id == slot.get("qid", q.id)),
                key=priority,
            )
            usage[q.id] += 1
            used.add(q.id)
            perm = list(range(len(q.choices or [])))
            rng.shuffle(perm)
            if len(perm) > 1 and perm == last_perm.get(q.id):
                perm = perm[1:] + perm[:1]
            last_perm[q.id] = perm
            snapshot = {
                k: getattr(q, k)
                for k in (
                    "section",
                    "type",
                    "prompt",
                    "passage",
                    "choices",
                    "difficulty",
                    "answer",
                    "explanation",
                )
            }
            snapshot["table"] = (q.extra or {}).get("table")
            db.add(
                ExamItem(
                    exam_id=exam.id,
                    user_id=p.user_id,
                    position=pos,
                    question_id=q.id,
                    slot=slot,
                    module_index=slot["module"],
                    choice_perm=perm,
                    snapshot=snapshot,
                )
            )


def build_from_saved(exam, bank):
    from ..schemas.exam import Config

    return build(Config(**exam.blueprint), bank)


def practice_questions(db, fmt, difficulty):
    """Use the exam domain distribution with the disjoint practice pool."""
    from random import SystemRandom

    from ..schemas.exam import Config

    stmt = select(Question).where(Question.is_active, Question.exam_only.is_not(True))
    if difficulty != "all":
        stmt = stmt.where(Question.difficulty == difficulty)
    bank = list(db.scalars(stmt))
    slots, _ = build(Config(title="Practice", format=fmt), bank)
    rng = SystemRandom()
    groups = defaultdict(list)
    for q in bank:
        groups[q.skill_id].append(q)
    result = []
    for slot in slots:
        choices = groups[slot["skill"]]
        matched = [q for q in choices if q.difficulty == slot["difficulty"]]
        q = rng.choice(matched or choices)
        choices.remove(q)
        result.append(q.id)
    return result
