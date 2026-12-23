from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, UTCDateTime, utcnow


class Attempt(Base):
    """Per-student ledger of how many times each question was answered and how often correctly."""

    __tablename__ = "attempts"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id"), primary_key=True)
    count: Mapped[int] = mapped_column(Integer, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)
    last_correct: Mapped[bool] = mapped_column(Boolean, default=False)
    last_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class Mistake(Base):
    """Questions whose latest answer is wrong; removed once answered correctly."""

    __tablename__ = "mistakes"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id"), primary_key=True)
    response: Mapped[str | None] = mapped_column(String(32))
    at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class Review(Base):
    """Spaced repetition for missed questions: a fixed mistake comes back until it is recalled at growing intervals."""

    __tablename__ = "reviews"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True)
    stage: Mapped[int] = mapped_column(Integer, default=0)  # index into progress.REVIEW_DAYS
    due_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class ActivityDay(Base):
    """One row per day a student practiced (drives streaks and the heatmap)."""

    __tablename__ = "activity_days"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)


class TestSession(Base):
    """A practice test, drill, or mistake review ("retry") belonging to a student."""

    __tablename__ = "test_sessions"
    __test__ = False  # not a pytest class
    __table_args__ = (Index("ix_sessions_user_status", "user_id", "status", "updated_at"),)

    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    config: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(16), default="in_progress")  # in_progress | done
    module_state: Mapped[dict | None] = mapped_column(JSON)
    highlights: Mapped[dict | None] = mapped_column(JSON)
    stage: Mapped[str | None] = mapped_column(String(16))  # retry sessions: retry | checked | explained
    current: Mapped[int] = mapped_column(Integer, default=0)
    elapsed: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[dict | None] = mapped_column(JSON)
    started_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime)

    items: Mapped[list["SessionQuestion"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", order_by="SessionQuestion.position"
    )


class SessionQuestion(Base):
    __tablename__ = "session_questions"

    session_id: Mapped[str] = mapped_column(ForeignKey("test_sessions.id", ondelete="CASCADE"), primary_key=True)
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id"), primary_key=True)
    position: Mapped[int] = mapped_column(Integer)
    answer: Mapped[str | None] = mapped_column(String(32))
    flagged: Mapped[bool] = mapped_column(Boolean, default=False)
    eliminated: Mapped[list[int] | None] = mapped_column(JSON)
    time_spent: Mapped[int | None] = mapped_column(Integer)  # seconds the student spent on this question

    session: Mapped[TestSession] = relationship(back_populates="items")
    question: Mapped["Question"] = relationship()  # noqa: F821


class TutorMessage(Base):
    __tablename__ = "tutor_messages"
    __table_args__ = (Index("ix_tutor_user_time", "user_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(String(8))  # user | model
    text: Mapped[str] = mapped_column(String)
    provider: Mapped[str | None] = mapped_column(String(24))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class Bookmark(Base):
    """A question the student saved for later, with an optional personal note."""

    __tablename__ = "bookmarks"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    question_id: Mapped[str] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True)
    note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)
