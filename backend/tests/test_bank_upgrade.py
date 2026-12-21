import json

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base
from app.models import AppMeta, Question
from app.services import blueprint, seed


def test_bank_upgrade_preserves_exam_split(tmp_path, monkeypatch):
    settings = get_settings()
    current = settings.seed_file
    old = json.loads(current.read_text(encoding="utf-8"))
    old["version"] = "2026-12-v2"
    old["questions"] = [q for q in old["questions"] if q["number"] <= 120]
    previous = tmp_path / "old.json"
    previous.write_text(json.dumps(old), encoding="utf-8")
    monkeypatch.setattr(settings, "seed_file", previous)

    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        seed.seed_content(db)
        reserved = set()
        for row in db.scalars(select(Question).where(Question.number > 90)):
            reserved.add(row.id)
            row.exam_only = True
        db.add(AppMeta(key="exam_pool_v1", value="1"))
        db.commit()
        assert len(reserved) == 780

        monkeypatch.setattr(settings, "seed_file", current)
        for _ in range(2):
            seed.seed_content(db)
            blueprint.reserve(db)
            pool = {q.id for q in blueprint.pool(db)}
            assert len(pool) == 1020
            assert reserved <= pool
            active = set(db.scalars(select(Question.id).where(Question.is_active)))
            assert {q["id"] for q in old["questions"]} <= active
            assert len(active - pool) == 3120
