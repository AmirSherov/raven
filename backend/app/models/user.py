from datetime import date, datetime, timedelta

from sqlalchemy import JSON, Boolean, Date, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, UTCDateTime, utcnow


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(16), default="student", index=True)  # student | admin
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    avatar: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(UTCDateTime)

    profile: Mapped["StudentProfile"] = relationship(back_populates="user", cascade="all, delete-orphan", uselist=False, lazy="joined")

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"

    @property
    def is_staff(self) -> bool:
        """May run groups: the platform has a single teacher, the administrator."""
        return self.role == "admin"


class StudentProfile(Base):
    """Study plan and UI preferences of a student."""

    __tablename__ = "student_profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    goal: Mapped[int] = mapped_column(Integer, default=1500)
    exam_date: Mapped[date | None] = mapped_column(Date, default=lambda: date.today() + timedelta(days=90))
    region: Mapped[str] = mapped_column(String(8), default="US")  # US | Asia | all
    lang: Mapped[str] = mapped_column(String(4), default="en")
    theme: Mapped[str | None] = mapped_column(String(8))  # light | dark | None = follow device
    daily_goal: Mapped[int | None] = mapped_column(Integer)  # questions per day; None = default (20)
    onboarding_draft: Mapped[dict | None] = mapped_column(JSON)
    score_collapsed: Mapped[bool | None] = mapped_column(Boolean)
    tutor_context: Mapped[bool | None] = mapped_column(Boolean)
    tutor_mode: Mapped[str | None] = mapped_column(String(16))
    tutor_provider: Mapped[str | None] = mapped_column(String(24))
    onboarded_at: Mapped[datetime | None] = mapped_column(UTCDateTime)  # finished (or skipped) the first-run setup

    user: Mapped[User] = relationship(back_populates="profile")


class RefreshToken(Base):
    """Opaque refresh tokens, stored only as SHA-256 hashes and rotated on every use."""

    __tablename__ = "refresh_tokens"
    __table_args__ = (Index("ix_refresh_user_active", "user_id", "revoked_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    session_key: Mapped[str | None] = mapped_column(String(32))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime)
    revoked_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    user_agent: Mapped[str | None] = mapped_column(String(255))
    ip: Mapped[str | None] = mapped_column(String(64))
