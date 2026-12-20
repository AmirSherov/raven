"""Read-only demand report for the configured, migrated database."""

from collections import Counter

from app.database import SessionLocal
from app.schemas.exam import Config
from app.services.blueprint import LEVELS, build, pool

if __name__ == "__main__":
    with SessionLocal() as db:
        bank = pool(db)
        slots, _ = build(Config(title="SAT"), bank)
        available = Counter((q.skill_id, q.difficulty) for q in bank)
        need = Counter((s["skill"], s["difficulty"]) for s in slots)
        print("skill,difficulty,available,needed_for_30,minimum_reuses")
        for skill in sorted({s["skill"] for s in slots}):
            for level in LEVELS:
                n = available[skill, level]
                wanted = 30 * need[skill, level]
                print(f"{skill},{level},{n},{wanted},{max(0, wanted - n)}")
