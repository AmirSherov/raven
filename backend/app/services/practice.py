"""Practice selection uses only the active, non-exam catalogue."""
import json
from collections import Counter, defaultdict
from math import ceil, floor
from random import SystemRandom

from sqlalchemy import select

from ..models import Attempt
from .learning import aggregate, ranking

rng = SystemRandom()
QUOTAS = (
    ((7, "central coe-text coe-quant inference"), (8, "wic structure cross wic structure"),
     (5, "transitions synthesis transitions transitions synthesis transitions transitions"), (7, "boundaries fss")),
    ((8, "lin-eq lin-fn systems lin-ineq"), (8, "quadratic exponential equiv"),
     (3, "percent ratio stats prob"), (3, "area triangles circles trig")),
)
LEVELS = ("easy", "medium", "hard")


def numbered_forms(bank):
    # Reproduce the original seeded order so a saved form number keeps its meaning.
    mask = 0xffffffff
    seed = "raven-practice-v1"
    a = 1779033703 ^ len(seed)
    for ch in seed:
        a = ((a ^ ord(ch)) * 3432918353) & mask
        a = ((a << 13) | (a >> 19)) & mask
    ordered = sorted((q for q in bank.values() if q["source"] != "imported"), key=lambda q: q["id"])
    for i in range(len(ordered) - 1, 0, -1):
        a = (a + 0x6d2b79f5) & mask
        t = ((a ^ (a >> 15)) * (1 | a)) & mask
        t ^= (t + ((t ^ (t >> 7)) * (61 | t))) & mask
        j = (t ^ (t >> 14)) * (i + 1) // (1 << 32)
        ordered[i], ordered[j] = ordered[j], ordered[i]
    pools = defaultdict(list)
    seen = set()
    for q in ordered:
        stem = q.get("passage") or json.dumps([q["prompt"], q.get("table")])
        if stem not in seen:
            seen.add(stem)
            pools[q["skill"]].append(q)
    forms = []
    for n in range(12):
        ids, used = [], set()
        for section in QUOTAS:
            for offset in (2 * n, 2 * n + 1):
                items = []
                for count, names in section:
                    skills = names.split()
                    for j in range(count):
                        pool = pools[skills[(offset * count + j) % len(skills)]]
                        if not pool:
                            return forms
                        level = LEVELS[(len(items) + offset) % 3]
                        fresh = [q for q in pool if not q.get("investigation") or q["investigation"] not in used]
                        q = next((q for q in fresh if q["difficulty"] == level), (fresh or pool)[0])
                        pool.remove(q)
                        used.add(q.get("investigation"))
                        items.append(q)
                ids.extend(q["id"] for q in sorted(items, key=lambda x: LEVELS.index(x["difficulty"])))
        forms.append(ids)
    return forms


def ledger(db, uid):
    return {qid: dict(last=ok, lastAt=at, count=n, correctCount=c) for qid, ok, at, n, c in db.execute(
        select(Attempt.question_id, Attempt.last_correct, Attempt.last_at, Attempt.count, Attempt.correct_count)
        .where(Attempt.user_id == uid))}


def filtered(bank, attempts, f):
    fields = {k: v for k, v in f.items() if v and v != "all" and k in ("section", "domain", "skill", "source", "difficulty", "region")}
    needle = f.get("q", "").strip().casefold()
    status = f.get("status", "all")
    for q in bank.values():
        if any(q[k] != v for k, v in fields.items()):
            continue
        if f.get("domains") and q["domain"] not in f["domains"]:
            continue
        if needle and needle != q["id"].casefold() and needle not in (q["prompt"] + " " + q.get("passage", "")).casefold():
            continue
        a = attempts.get(q["id"])
        if status != "all" and status != ("new" if not a else "correct" if a["last"] else "incorrect"):
            continue
        yield q


def browse(bank, attempts, f, page, size):
    pool = [q for q in bank.values() if f["region"] in ("all", q["region"])]
    eligible = list(filtered(bank, attempts, f))
    start = page * size
    return dict(total=len(eligible), bankTotal=len(bank), counts=Counter(q["skill"] for q in pool),
                domains=Counter(q["domain"] for q in pool),
                done=Counter(q["domain"] for q in pool if q["id"] in attempts),
                questions=eligible[start:start + size], nextId=eligible[start + size if start + size < len(eligible) else 0]["id"] if eligible else None)


def blueprint(options, section, n, fresh):
    """Module-sized blocks with the SAT mix of domains, topped up when a filtered pool runs short."""
    quota = QUOTAS[0 if section == "rw" else 1]
    size = sum(count for count, _ in quota)
    pools = defaultdict(list)
    for q in fresh(options, len(options)):
        pools[q["skill"]].append(q)
    out, used = [], set()
    for module in range(ceil(n / size)):
        want = min(size, n - len(out))
        items = []
        for count, names in quota:
            skills = names.split()
            for j in range(round(count * want / size)):
                pool = pools[skills[(module * count + j) % len(skills)]]
                if pool and len(items) < want:
                    items.append(pool.pop(0))
        used.update(q["id"] for q in items)
        extra = fresh((q for q in options if q["id"] not in used), want - len(items))
        for q in extra:
            pools[q["skill"]].remove(q)
            used.add(q["id"])
        out.extend(sorted(items + extra, key=lambda q: LEVELS.index(q["difficulty"])))
    return out


def pick(bank, forms, attempts, spec):
    f = spec.filters.model_dump()
    count = spec.count

    def fresh(pool, n):
        pool = list(pool)
        rng.shuffle(pool)
        pool.sort(key=lambda q: (q["id"] in attempts, attempts.get(q["id"], {}).get("last", False)))
        return pool[:n]

    if spec.kind == "form":
        return forms[spec.number - 1][:] if spec.number <= len(forms) else []
    if spec.kind == "similar":
        source = bank.get(spec.question_id)
        if not source:
            return []
        blocked = set(spec.exclude) | {spec.question_id}
        pool = [q for q in bank.values() if q["skill"] == source["skill"] and q["id"] not in blocked]
        pool.sort(key=lambda q: (q["id"] in attempts, q["difficulty"] != source["difficulty"],
                                 q["type"] != source["type"], attempts.get(q["id"], {}).get("lastAt")))
        return [q["id"] for q in pool[:3]]
    if spec.kind == "diagnostic":
        out = []
        for section in ("rw", "math"):
            groups = defaultdict(list)
            for q in bank.values():
                if q["section"] == section:
                    groups[q["domain"]].append(q)
            domains = list(groups)
            rng.shuffle(domains)
            for i, domain in enumerate(domains):
                pool = groups[domain]
                for j in range(10 // len(domains) + int(i < 10 % len(domains))):
                    if not pool:
                        break
                    level = ("medium", "easy", "hard", "medium")[(i + j) % 4]
                    q = fresh([q for q in pool if q["difficulty"] == level] or pool, 1)[0]
                    out.append(q)
                    pool.remove(q)
        return [q["id"] for q in out]
    pool = list(filtered(bank, attempts, f))
    if spec.kind == "smart":
        skills = aggregate([(q, attempts[q["id"]]) for q in pool if q["id"] in attempts], lambda q: q["skill"])
        weak = ranking(skills, {q["skill"]: q for q in pool})[:3]
        sizes = [count] if len(weak) == 1 else [ceil(.6 * count), floor(.4 * count)]
        if len(weak) == 3:
            sizes = [ceil(count / 2), ceil(count / 3)]
            sizes.append(max(0, count - sum(sizes)))
        out = []
        for s, n in zip(weak, sizes):
            levels = LEVELS[:2] if (s["pct"] or 0) < 50 else LEVELS[1:] if s["pct"] < 80 else LEVELS[2:]
            options = [q for q in pool if q["skill"] == s["id"]]
            preferred = [q for q in options if q["difficulty"] in levels]
            out.extend(fresh(preferred if len(preferred) >= n else options, n))
        if len(out) < count:
            chosen = {q["id"] for q in out}
            out.extend(fresh((q for q in pool if q["id"] not in chosen), count - len(out)))
        rng.shuffle(out)
    elif spec.kind == "test":
        out = []
        for section, n in (("rw", spec.rw_count), ("math", spec.math_count)):
            options = [q for q in pool if q["section"] == section]
            if spec.descending:
                quota = ceil(n / 3)
                chosen = []
                for level, amount in zip(reversed(LEVELS), (quota, quota, max(0, n - 2 * quota))):
                    chosen.extend(fresh((q for q in options if q["difficulty"] == level), amount))
                ids = {q["id"] for q in chosen}
                chosen.extend(fresh((q for q in options if q["id"] not in ids), max(0, n - len(chosen))))
                out.extend(sorted(chosen[:n], key=lambda q: -LEVELS.index(q["difficulty"])))
            elif f["difficulty"] == "all":
                out.extend(blueprint(options, section, n, fresh))
            else:
                out.extend(fresh(options, n))
    else:
        if spec.relax and len(pool) < min(5, count):
            pool = list(filtered(bank, attempts, {**f, "difficulty": "all"}))
        out = fresh(pool, count)
    return [q["id"] for q in out[:250]]
