from datetime import datetime

from sqlalchemy import JSON, Boolean, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, UTCDateTime, utcnow


class Domain(Base):
    __tablename__ = "domains"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    section: Mapped[str] = mapped_column(String(8))  # rw | math
    name: Mapped[str] = mapped_column(String(120))
    position: Mapped[int] = mapped_column(Integer, default=0)

    skills: Mapped[list["Skill"]] = relationship(back_populates="domain", order_by="Skill.position")


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    domain_id: Mapped[str] = mapped_column(ForeignKey("domains.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    position: Mapped[int] = mapped_column(Integer, default=0)

    domain: Mapped[Domain] = relationship(back_populates="skills")


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (
        Index("ix_questions_filter", "section", "difficulty", "region", "source"),
        Index("ix_questions_skill", "skill_id", "is_active"),
    )

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    number: Mapped[int] = mapped_column(Integer, default=0)
    skill_id: Mapped[str] = mapped_column(ForeignKey("skills.id"))
    domain_id: Mapped[str] = mapped_column(ForeignKey("domains.id"))
    section: Mapped[str] = mapped_column(String(8))  # rw | math
    difficulty: Mapped[str] = mapped_column(String(8))  # easy | medium | hard
    region: Mapped[str] = mapped_column(String(8), default="US")  # US | Asia
    source: Mapped[str] = mapped_column(String(16), default="imported")
    type: Mapped[str] = mapped_column(String(8), default="mcq")  # mcq | spr (student-produced response)
    passage: Mapped[str | None] = mapped_column(Text)
    prompt: Mapped[str] = mapped_column(Text)
    choices: Mapped[list[str] | None] = mapped_column(JSON)
    answer: Mapped[str] = mapped_column(String(64))  # mcq: choice index; spr: number or fraction
    explanation: Mapped[str] = mapped_column(Text, default="")
    extra: Mapped[dict | None] = mapped_column(JSON)  # table, passageHtml, ...
    exam_only: Mapped[bool | None] = mapped_column(Boolean)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)
