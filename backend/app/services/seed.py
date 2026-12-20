"""First-run data: taxonomy + question bank from seed/questions.json, and the initial admin account."""
import json
import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import utcnow
from ..models import AppMeta, Domain, Question, Skill, StudentProfile, User
from ..security import hash_password

log = logging.getLogger("raven.seed")


SEED_VERSION_KEY = "seed_version"


def _meta(db: Session, key: str) -> str | None:
    row = db.get(AppMeta, key)
    return row.value if row else None


def _set_meta(db: Session, key: str, value: str) -> None:
    row = db.get(AppMeta, key)
    if row:
        row.value = value
    else:
        db.add(AppMeta(key=key, value=value))


def _question_fields(q: dict) -> dict:
    return dict(
        number=q.get("number", 0), skill_id=q["skill"], domain_id=q["domain"], section=q["section"],
        difficulty=q["difficulty"], region=q.get("region", "US"), source=q.get("source", "imported"),
        type=q.get("type", "mcq"), passage=q.get("passage"), prompt=q["prompt"], choices=q.get("choices"),
        answer=str(q["answer"]), explanation=q.get("explanation", ""), extra=q.get("extra"),
    )


def seed_content(db: Session) -> None:
    """Load the bank on first run; on later runs, re-sync it when the seed file carries a new ``version``.

    Re-sync updates questions in place by id (so students' attempts keep pointing at them), adds new ones and
    deactivates questions that are no longer in the seed (they are kept for history, never deleted).
    """
    s = get_settings()
    if not s.seed_file.exists():
        return
    data = json.loads(s.seed_file.read_text(encoding="utf-8"))
    version = str(data.get("version") or "")
    empty = not db.scalar(select(func.count(Question.id)))
    if not empty and (not version or _meta(db, SEED_VERSION_KEY) == version):
        return

    domains = {d.id: d for d in db.scalars(select(Domain))}
    skills = {k.id: k for k in db.scalars(select(Skill))}
    for di, d in enumerate(data["domains"]):
        row = domains.get(d["id"]) or Domain(id=d["id"])
        row.section, row.name, row.position = d["section"], d["name"], di
        db.add(row)
        for si, sk in enumerate(d["skills"]):
            srow = skills.get(sk["id"]) or Skill(id=sk["id"])
            srow.domain_id, srow.name, srow.position = d["id"], sk["name"], si
            db.add(srow)
    db.flush()

    existing = {q.id: q for q in db.scalars(select(Question))} if not empty else {}
    seen = set()
    added = updated = 0
    for q in data["questions"]:
        seen.add(q["id"])
        row = existing.get(q["id"])
        if row is None:
            db.add(Question(id=q["id"], is_active=True, **_question_fields(q)))
            added += 1
        else:
            for k, v in _question_fields(q).items():
                setattr(row, k, v)
            row.is_active, row.updated_at = True, utcnow()
            updated += 1
    retired = 0
    for qid, row in existing.items():
        if qid not in seen and row.is_active and not qid.startswith("c-"):  # c-… = written in the admin panel
            row.is_active = False
            retired += 1
    if version:
        _set_meta(db, SEED_VERSION_KEY, version)
    db.commit()
    log.info("Question bank %s: %d added, %d updated, %d retired", version or "(unversioned)", added, updated, retired)


def backfill_onboarding(db: Session) -> None:
    """Accounts that existed before onboarding was introduced skip it (one-time migration)."""
    if _meta(db, "onboarding_backfill"):
        return
    for p in db.scalars(select(StudentProfile).where(StudentProfile.onboarded_at.is_(None))):
        p.onboarded_at = utcnow()
    _set_meta(db, "onboarding_backfill", "1")
    db.commit()


def ensure_admin(db: Session) -> None:
    s = get_settings()
    if not (s.admin_email and s.admin_password):
        return
    email = s.admin_email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        return
    user = User(email=email, name=s.admin_name, password_hash=hash_password(s.admin_password), role="admin", profile=StudentProfile(onboarded_at=utcnow()))
    db.add(user)
    db.commit()
    log.info("Created admin account %s", email)
