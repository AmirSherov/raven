"""Personal study plan: the student's availability and the dated tasks generated from it."""
from datetime import date, datetime

from sqlalchemy import JSON, Date, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base, UTCDateTime, utcnow


class StudyPlan(Base):
    __tablename__ = "study_plans"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    # {"days": [0..6], "minutesPerDay": int, "intensity": light|steady|intense, "testEvery": 1|2|4,
    #  "focus": balanced|rw|math, "reminderTime": "HH:MM" | null}
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
    reminded_on: Mapped[date | None] = mapped_column(Date)
    generated_on: Mapped[date | None] = mapped_column(Date)  # last day the plan was (re)built
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)


class StudyTask(Base):
    """One dated item of the plan: a skill set, a mistake review or a practice test."""

    __tablename__ = "study_tasks"
    __table_args__ = (Index("ix_study_tasks_user_day", "user_id", "day"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    day: Mapped[date] = mapped_column(Date)
    position: Mapped[int] = mapped_column(Integer, default=0)
    kind: Mapped[str] = mapped_column(String(16))  # skill | review | test | checkin
    section: Mapped[str | None] = mapped_column(String(8))  # rw | math | None (both)
    skill: Mapped[str | None] = mapped_column(String(32))
    difficulty: Mapped[str | None] = mapped_column(String(8))
    count: Mapped[int] = mapped_column(Integer, default=0)  # questions
    minutes: Mapped[int] = mapped_column(Integer, default=0)
    title: Mapped[str] = mapped_column(String(160), default="")
    status: Mapped[str] = mapped_column(String(12), default="todo")  # todo | done | skipped | missed
    session_id: Mapped[str | None] = mapped_column(String(24))
    result: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))  # {"correct", "count"}
    done_at: Mapped[datetime | None] = mapped_column(UTCDateTime)


class AppMeta(Base):
    """Small key/value store for deployment state (e.g. which question-bank version is loaded)."""

    __tablename__ = "app_meta"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(255), default="")
