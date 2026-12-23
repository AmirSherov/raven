"""Question serialisation for the client plus a cached bulk payload with ETag."""
import hashlib
import json
import threading

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Question

_lock = threading.Lock()
_cache: dict = {"stamp": None, "body": b"", "etag": ""}


def question_to_client(q: Question) -> dict:
    """Shape used by the frontend: extras (table, passageHtml...) are flattened in, mcq answer is an int."""
    out = {
        "id": q.id, "number": q.number, "skill": q.skill_id, "domain": q.domain_id, "section": q.section,
        "difficulty": q.difficulty, "region": q.region, "source": q.source, "type": q.type,
        "prompt": q.prompt, "answer": int(q.answer) if q.type == "mcq" and q.answer.lstrip("-").isdigit() else q.answer,
        "explanation": q.explanation or "",
    }
    if q.passage:
        out["passage"] = q.passage
    if q.choices is not None:
        out["choices"] = q.choices
    if q.extra:
        for k, v in q.extra.items():
            out.setdefault(k, v)
    return out


def _snapshot(db: Session) -> dict:
    """All active questions as JSON bytes + ETag. Rebuilt only when the question table changes."""
    count, last = db.execute(select(func.count(Question.id), func.max(Question.updated_at)).where(Question.is_active, Question.exam_only.is_not(True))).one()
    stamp = (count, last.isoformat() if last else None)
    with _lock:
        if _cache["stamp"] != stamp:
            rows = db.scalars(select(Question).where(Question.is_active, Question.exam_only.is_not(True)).order_by(Question.skill_id, Question.number, Question.id)).all()
            from .practice import numbered_forms
            bank = {q.id: question_to_client(q) for q in rows}
            forms = numbered_forms(bank)
            body = json.dumps({"questions": list(bank.values())}, separators=(",", ":"), ensure_ascii=False).encode()
            _cache.update(stamp=stamp, body=body, bank=bank, forms=forms, etag='"' + hashlib.sha1(body).hexdigest()[:20] + '"')
        return _cache.copy()


def bank_payload(db: Session) -> tuple[bytes, str]:
    data = _snapshot(db)
    return data["body"], data["etag"]


def catalog(db: Session):
    # Read-only shared snapshot, invalidated together with the question bank ETag.
    data = _snapshot(db)
    return data["bank"], data["forms"]
