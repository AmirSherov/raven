"""Server-side grading and scoring (the single source of truth; the client never decides correctness)."""
from collections.abc import Iterable

from ..models import Question

WEIGHT = {"easy": 1.0, "medium": 1.3, "hard": 1.6}


def _parse_number(v) -> float:
    s = str(v).strip().replace(" ", "").replace("−", "-")
    try:
        if "/" in s:
            n, d = s.split("/", 1)
            return float(n) / float(d) if float(d) else float("nan")
        return float(s)
    except ValueError:
        return float("nan")


def is_correct(q: Question, response) -> bool:
    if response is None or response == "":
        return False
    if q.type == "spr":
        a, r = _parse_number(q.answer), _parse_number(response)
        return a == a and r == r and abs(a - r) < 1e-6
    try:
        return int(float(response)) == int(float(q.answer))
    except (ValueError, OverflowError):
        return False


def normalize_response(q: Question, response) -> str | None:
    """Clean a client response before storing it."""
    if response is None:
        return None
    s = str(response).strip()
    if s == "":
        return None
    if q.type == "spr":
        return s[:7]
    try:
        i = int(float(s))
    except (ValueError, OverflowError):
        return None
    return str(i) if 0 <= i < max(len(q.choices or []), 1) else None


def score_session(questions: Iterable[tuple[Question, str | None]]) -> dict:
    per = {"rw": {"got": 0.0, "tot": 0.0, "n": 0, "c": 0}, "math": {"got": 0.0, "tot": 0.0, "n": 0, "c": 0}}
    for q, resp in questions:
        p = per[q.section]
        w = WEIGHT.get(q.difficulty, 1.0)
        p["tot"] += w
        p["n"] += 1
        if is_correct(q, resp):
            p["got"] += w
            p["c"] += 1

    def scaled(p):
        return int(round((200 + 600 * (p["got"] / p["tot"])) / 10.0)) * 10 if p["n"] else None

    rw, math = scaled(per["rw"]), scaled(per["math"])
    # Single-section tests project the other section at the same level.
    total = 400 if rw is None and math is None else (rw if rw is not None else math) + (math if math is not None else rw)
    return {"rw": rw, "math": math, "total": total, "correct": per["rw"]["c"] + per["math"]["c"], "count": per["rw"]["n"] + per["math"]["n"]}
