"""Read models shared by dashboard, analytics, practice review and tutor."""
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from math import floor, sqrt
from types import SimpleNamespace
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from ..database import utcnow
from ..schemas.base import ms
from .grading import is_correct, section_score

PERCENTILES = [(400, 0), (600, 1), (700, 3), (800, 10), (900, 23), (1000, 40),
               (1100, 58), (1200, 74), (1300, 87), (1400, 94), (1500, 98), (1600, 99)]


def percentile(total):
    for (a, pa), (b, pb) in zip(PERCENTILES, PERCENTILES[1:]):
        if total <= b:
            return floor(pa + (total - a) / (b - a) * (pb - pa) + .5)
    return 99


def pct(hits, n):
    return floor(100 * hits / n + .5) if n else None


def estimate(rows, tests):
    latest = [s for s in tests if len(s["qids"]) >= 20][-3:]
    parts = {}
    for section in ("rw", "math"):
        answered = [(q["difficulty"], q.get("type") != "spr", a["last"]) for q, a in rows if q["section"] == section]
        bank = None
        if len(answered) >= 5:
            bank = section_score([x[:2] for x in answered], sum(bool(x[2]) for x in answered))
        values = [s["score"][section] for s in latest if type(s["score"].get(section)) in (float, int)]
        if values:
            avg = sum(values) / len(values)
            bank = avg if bank is None else avg * .6 + bank * .4
        parts[section] = floor(bank / 10 + .5) * 10 if bank is not None else None
    rw, math = parts.values()
    if rw is None and math is None:
        return None
    total = (rw or math) + (math or rw)
    evidence = len(rows) + len(latest) * 60
    spread = max(30, floor(140 - sqrt(evidence) * 6 + .5))
    return dict(parts, total=total, partial=None in parts.values(), evidence=evidence,
                tests=len(latest), percentile=percentile(total),
                low=max(400, (total - spread + 5) // 10 * 10),
                high=min(1600, (total + spread + 5) // 10 * 10))


def aggregate(rows, key):
    groups = {}
    for q, a in rows:
        name = key(q)
        if not name:
            continue
        g = groups.setdefault(name, dict(attempted=0, correct=0, answers=0, correctAnswers=0))
        g["attempted"] += 1
        g["correct"] += int(a["last"])
        g["answers"] += a["count"]
        g["correctAnswers"] += a["correctCount"]
    for g in groups.values():
        g["pct"] = pct(g["correct"], g["attempted"])
    return groups


def subject(q):
    return "math" if q["section"] == "math" else "reading" if q.get("domain") in ("info", "craft") else "writing"


def ranking(skills, catalog):
    result = []
    for sid, q in catalog.items():
        a = skills.get(sid, {})
        n = a.get("attempted", 0)
        result.append(dict(id=sid, section=q["section"], attempted=n, pct=a.get("pct"),
                           score=(a.get("correct", 0) + 3) / (n + 5)))
    return sorted(result, key=lambda x: x["score"])


def pace(rows):
    groups = {}
    for section in ("rw", "math"):
        items = [r for r in rows if r["section"] == section]
        if not items:
            continue
        groups[section] = dict(total=len(items), average=sum(r["seconds"] for r in items) / len(items),
                               target=items[0]["target"], slow=sum(r["seconds"] > r["target"] for r in items))
    return dict(groups=groups, longest=sorted(rows, key=lambda r: -r["seconds"])[:5])


def session_metrics(s, bank, timings=None):
    items = [(qid, bank.get(qid)) for qid in s["qids"]]
    if s["config"].get("section") == "full" or s["config"].get("mode") == "diagnostic":
        s["modules"] = modules([q["section"] if q else "rw" for _, q in items])
    if s["status"] != "done" or (s["config"].get("mode") == "homework" and not s["config"].get("reveal")):
        return
    grades, counts, domains, times = {}, {}, {}, []
    for i, (qid, q) in enumerate(items):
        if not q:
            continue
        answer = s["answers"].get(qid)
        ok = is_correct(SimpleNamespace(type=q["type"], answer=q["answer"]), answer)
        grades[qid] = ok
        for group, key in ((counts, "skill"), (domains, "domain")):
            value = group.setdefault(q[key], dict(total=0, correct=0, omitted=0))
            value["total"] += 1
            value["correct"] += ok
            value["omitted"] += answer in (None, "")
        seconds = s["times"].get(qid)
        if seconds and s["config"].get("mode") != "retry":
            times.append(dict(section=q["section"], skill=q["skill"], seconds=seconds, index=i,
                              target=2100 / 22 if q["section"] == "math" else 1920 / 27,
                              sessionId=s["id"], finishedAt=s["finishedAt"] or 0))
    if timings is not None:
        timings.extend(times)
    if s["score"]:
        s["accuracy"] = pct(sum(grades.values()), len(grades))
    s.update(grades=grades, fixedCount=sum(grades.values()), skillSummary=counts, domainSummary=domains, pace=pace(times))
    if s["score"] and s["config"].get("mode") == "diagnostic":
        total = s["score"].get("total")
        if type(total) not in (float, int):
            return
        s["diagnostic"] = dict(low=max(400, total - 110), high=min(1600, total + 110), percentile=percentile(total))


def modules(sections):
    result = []
    i = section_no = 0
    while i < len(sections):
        sec = sections[i]
        end = i + 1
        while end < len(sections) and sections[end] == sec:
            end += 1
        size, minutes = (22, 35) if sec == "math" else (27, 32)
        chunks = max(1, floor((end - i) / size + .5))
        width = (end - i + chunks - 1) // chunks
        section_no += 1
        for number, start in enumerate(range(i, end, width), 1):
            stop = min(start + width, end)
            result.append(dict(section=sec, sectionNo=section_no, moduleNo=number, start=start, end=stop,
                               minutes=max(5, floor(minutes * (stop - start) / size + .5))))
        i = end
    return result


def local_time(zone):
    try:
        tz = ZoneInfo(zone[:80])
    except (ZoneInfoNotFoundError, ValueError):
        tz = timezone.utc
    return utcnow().astimezone(tz)


def student_today(db):
    """Calendar date of the student this database session serves (set from X-Timezone), else UTC."""
    return db.info.get("today") or utcnow().date()


def review_queue(mistakes, reviews, bank, now, tz):
    """Questions to review today (oldest first) and the ones already fixed that will come back later."""
    when = {qid: at for qid, at in reviews.items() if qid in bank}
    for qid, m in mistakes.items():  # mistakes made before reviews were scheduled
        when.setdefault(qid, m["at"] + 86400000)
    today = now.astimezone(tz).date()
    day = {qid: datetime.fromtimestamp(at / 1000, tz).date() for qid, at in when.items()}
    due = sorted((qid for qid in when if day[qid] <= today), key=when.get)
    later = [qid for qid in when if day[qid] > today]
    return due, dict(reinforcing=sum(qid not in mistakes for qid in when),
                     next=min((day[qid] for qid in later), default=None))


def overview(state, bank, zone="UTC", reviews=None):
    local = local_time(zone)
    now, today, tz = local.astimezone(timezone.utc), local.date(), local.tzinfo
    attempts = state["attempts"]
    catalog = {q["skill"]: q for q in bank.values()}
    rows = []
    counts = Counter({day: 0 for day in state["activity"]})
    xp = hits = 0
    for qid, a in attempts.items():
        xp += 3 * a["count"] + 7 * a["correctCount"]
        hits += int(a["last"])
        if a.get("lastAt"):
            counts[datetime.fromtimestamp(a["lastAt"] / 1000, tz).date().isoformat()] += 1
        q = bank.get(qid) or a.get("examMeta")
        if q:
            if "domain" not in q:
                q = dict(q, domain=catalog.get(q["skill"], {}).get("domain"))
            rows.append((q, a))
    times = []
    for s in state["sessions"]:
        session_metrics(s, bank, times)
    done = [s for s in state["sessions"] if s["status"] == "done" and s["config"].get("mode") != "retry"]
    tests = sorted([s for s in done if s["score"]], key=lambda s: s["finishedAt"] or 0)
    xp += 50 * len(done)
    level = floor(sqrt(xp / 125)) + 1
    dates = sorted(date.fromisoformat(day) for day in set(state["activity"]))
    run = best = 0
    previous = None
    for day in dates:
        run = run + 1 if previous and day - previous == timedelta(days=1) else 1
        best = max(run, best)
        previous = day
    if previous and (now.date() - previous).days > 1:
        run = 0
    periods = {}
    for days in (0, 7, 30, 90):
        since = ms(now - timedelta(days=days)) if days else 0
        recent = [(q, a) for q, a in rows if (a["lastAt"] or 0) >= since]
        skills = aggregate(recent, lambda q: q["skill"])
        ranked = sorted([k for k, v in skills.items() if v["attempted"] >= 3], key=lambda k: skills[k]["pct"])
        periods[str(days)] = dict(
            skills=skills, subjects=aggregate(recent, subject), domains=aggregate(recent, lambda q: q.get("domain")),
            weak=[k for k in ranked if skills[k]["pct"] < 75][:3],
            strong=[k for k in reversed(ranked) if skills[k]["pct"] >= 75][:3],
            pace=pace([r for r in times if r["finishedAt"] >= since]),
            points=[dict(score=s["score"], at=s["finishedAt"]) for s in tests if (s["finishedAt"] or 0) >= since
                    and len(s["qids"]) >= 20 and all(s["score"].get(k) is not None for k in ("math", "rw"))])
    due, review = review_queue(state["mistakes"], reviews or {}, bank, now, tz)
    ranked = ranking(periods["0"]["skills"], catalog)
    focus = next((x for x in ranked if x["attempted"] >= 3 and x["pct"] < 80), None)
    profile = state["user"]["profile"]
    exam = profile.get("examDate")
    n = counts[today.isoformat()]
    latest = max(state["mistakes"], key=lambda qid: state["mistakes"][qid]["at"], default=None)
    recommendation = dict(kind="diagnostic" if not attempts else "review" if due else "skill" if focus else "smart",
                          skill=focus["id"] if focus else None, count=min(5, max(1, profile["dailyGoal"] - n)) if n < profile["dailyGoal"] else 5)
    return dict(latestMistake=latest, recommendation=recommendation, periods=periods, estimate=estimate(rows, tests), ranked=ranked, focus=focus, due=due, review=review,
                streak=run, bestStreak=best, byDay=counts, today=n, total=len(attempts), accuracy=pct(hits, len(attempts)),
                week=sum(counts[(today - timedelta(days=i)).isoformat()] for i in range(7)),
                daysLeft=max(0, (date.fromisoformat(exam) - today).days) if exam else None,
                remaining=max(0, profile["dailyGoal"] - n), dailyPct=min(100, pct(n, profile["dailyGoal"])),
                xp=dict(xp=xp, level=level, into=xp - 125 * (level - 1)**2, need=125 * (2 * level - 1)))
