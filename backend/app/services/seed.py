"""First-run data: taxonomy + question bank from seed/questions.json, and the initial admin account."""
import json
import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Domain, Question, Skill, StudentProfile, User
from ..security import hash_password

log = logging.getLogger("raven.seed")


def seed_content(db: Session) -> None:
    s = get_settings()
    if db.scalar(select(func.count(Question.id))) or not s.seed_file.exists():
        return
    data = json.loads(s.seed_file.read_text(encoding="utf-8"))
    for di, d in enumerate(data["domains"]):
        db.add(Domain(id=d["id"], section=d["section"], name=d["name"], position=di))
        for si, sk in enumerate(d["skills"]):
            db.add(Skill(id=sk["id"], domain_id=d["id"], name=sk["name"], position=si))
    db.flush()
    for q in data["questions"]:
        db.add(Question(
            id=q["id"], number=q.get("number", 0), skill_id=q["skill"], domain_id=q["domain"], section=q["section"],
            difficulty=q["difficulty"], region=q.get("region", "US"), source=q.get("source", "imported"),
            type=q.get("type", "mcq"), passage=q.get("passage"), prompt=q["prompt"], choices=q.get("choices"),
            answer=str(q["answer"]), explanation=q.get("explanation", ""), extra=q.get("extra"),
        ))
    db.commit()
    log.info("Seeded %d questions", len(data["questions"]))


def ensure_admin(db: Session) -> None:
    s = get_settings()
    if not (s.admin_email and s.admin_password):
        return
    email = s.admin_email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        return
    user = User(email=email, name=s.admin_name, password_hash=hash_password(s.admin_password), role="admin", profile=StudentProfile())
    db.add(user)
    db.commit()
    log.info("Created admin account %s", email)
