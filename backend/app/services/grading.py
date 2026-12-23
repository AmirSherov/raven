"""Server-side grading and scoring (the single source of truth; the client never decides correctness)."""
from collections.abc import Iterable
from math import exp

from ..models import Question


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


# One scale for every test, homework, live exam and the forecast: an item response model. The same number of correct
# answers is worth more on harder questions, so tests of different difficulty land on one 200-800 scale.
# An approximation: the College Board does not publish its own parameters.
DIFFICULTY = {"easy": -1.1, "medium": 0.0, "hard": 1.1}
SLOPE, MAX_ABILITY = 1.3, 3.5


def section_score(items: list[tuple[str, bool]], correct: int) -> int:
    """Scaled section score: the ability at which ``correct`` right answers are expected on these items.

    ``items`` holds (difficulty, has_choices) of every question; choices leave room for guessing.
    """
    def expected(ability: float) -> float:
        total = 0.0
        for level, choices in items:
            guess = 0.2 if choices else 0.0
            total += guess + (1 - guess) / (1 + exp(-SLOPE * (ability - DIFFICULTY.get(level, 0.0))))
        return total

    lo, hi = -MAX_ABILITY, MAX_ABILITY
    if correct >= expected(hi):
        lo = hi
    elif correct > expected(lo):
        for _ in range(30):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if expected(mid) < correct else (lo, mid)
    return int(round((500 + 300 * lo / MAX_ABILITY) / 10.0)) * 10


def score_answers(rows: Iterable[tuple[str, str, str, bool]]) -> dict:
    """Score graded answers given as (section, difficulty, question type, is it correct)."""
    per = {"rw": [], "math": []}
    for section, difficulty, kind, ok in rows:
        per[section].append((difficulty, kind != "spr", bool(ok)))

    def scaled(items):
        return section_score([x[:2] for x in items], sum(x[2] for x in items)) if items else None

    rw, math = scaled(per["rw"]), scaled(per["math"])
    # Single-section tests project the other section at the same level.
    total = 400 if rw is None and math is None else (rw if rw is not None else math) + (math if math is not None else rw)
    graded = per["rw"] + per["math"]
    return {"rw": rw, "math": math, "total": total, "correct": sum(x[2] for x in graded), "count": len(graded)}


def score_session(questions: Iterable[tuple[Question, str | None]]) -> dict:
    return score_answers((q.section, q.difficulty, q.type, is_correct(q, resp)) for q, resp in questions)
