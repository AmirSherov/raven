"""Classroom: groups run by a teacher, their members, lessons and homework."""
from datetime import datetime

from sqlalchemy import JSON, Boolean, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, UTCDateTime, utcnow


class Group(Base):
    __tablename__ = "groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text, default="")
    color: Mapped[str] = mapped_column(String(16), default="gold")
    # Weekly timetable: [{"day": 0-6 (Mon=0), "start": "HH:MM", "duration": minutes}]
    schedule: Mapped[list] = mapped_column(JSON, default=list)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC")
    meeting_url: Mapped[str | None] = mapped_column(String(500))  # default room for online lessons
    join_code: Mapped[str] = mapped_column(String(12), unique=True, index=True)
    allow_join: Mapped[bool] = mapped_column(Boolean, default=True)  # students may join with the code
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class GroupMember(Base):
    __tablename__ = "group_members"

    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    joined_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class Lesson(Base):
    __tablename__ = "lessons"
    __table_args__ = (Index("ix_lessons_group_time", "group_id", "starts_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(120), default="")
    starts_at: Mapped[datetime] = mapped_column(UTCDateTime)
    duration: Mapped[int] = mapped_column(Integer, default=90)  # minutes
    meeting_url: Mapped[str | None] = mapped_column(String(500))
    notes: Mapped[str] = mapped_column(Text, default="")  # topic / plan / summary visible to students
    is_cancelled: Mapped[bool] = mapped_column(Boolean, default=False)


class Assignment(Base):
    """Homework for a group: text, links and files, optionally attached to a lesson."""

    __tablename__ = "assignments"
    __table_args__ = (Index("ix_assignments_group_created", "group_id", "created_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"))
    lesson_id: Mapped[int | None] = mapped_column(ForeignKey("lessons.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(Text, default="")
    links: Mapped[list] = mapped_column(JSON, default=list)  # [{"title": str, "url": str}]
    due_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    # In-app practice set: {"qids": [...], "minutes": int | None, "section"/"skill"/"difficulty": filters used}
    practice: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    # Who must do it: a list of student ids, or NULL for everyone in the group.
    assignee_ids: Mapped[list | None] = mapped_column(JSON(none_as_null=True))
    max_attempts: Mapped[int | None] = mapped_column(Integer)  # practice-set tries allowed; NULL = unlimited
    # When students may see correct answers of the practice set: "submit" (default) | "due" | "never"
    show_answers: Mapped[str | None] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)

    files: Mapped[list["AssignmentFile"]] = relationship(cascade="all, delete-orphan", order_by="AssignmentFile.id", lazy="selectin")


class AssignmentFile(Base):
    __tablename__ = "assignment_files"

    id: Mapped[int] = mapped_column(primary_key=True)
    assignment_id: Mapped[int] = mapped_column(ForeignKey("assignments.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(200))  # original file name
    stored: Mapped[str] = mapped_column(String(80))  # name on disk
    size: Mapped[int] = mapped_column(Integer)
    mime: Mapped[str] = mapped_column(String(100), default="application/octet-stream")


class AssignmentProgress(Base):
    """A student's status on one assignment, plus the teacher's feedback."""

    __tablename__ = "assignment_progress"

    assignment_id: Mapped[int] = mapped_column(ForeignKey("assignments.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    done_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    comment: Mapped[str] = mapped_column(Text, default="")  # student's note / answer
    feedback: Mapped[str] = mapped_column(Text, default="")  # teacher's reply
    grade: Mapped[str | None] = mapped_column(String(16))
    # Auto-graded result of the practice set: {"correct", "count", "total", "rw", "math", "sessionId"}
    score: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    extra_attempts: Mapped[int | None] = mapped_column(Integer)  # tries the teacher granted on top of max_attempts
    reviewed_at: Mapped[datetime | None] = mapped_column(UTCDateTime)  # when the teacher last gave feedback
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)


class HomeworkAttempt(Base):
    """One finished run of a homework practice set, kept with every answer so the teacher can review it later.

    Stored apart from TestSession because old sessions are pruned from a student's history.
    """

    __tablename__ = "homework_attempts"
    __table_args__ = (Index("ix_hw_attempts_assignment_user", "assignment_id", "user_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    assignment_id: Mapped[int] = mapped_column(ForeignKey("assignments.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    session_id: Mapped[str | None] = mapped_column(String(24))
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    finished_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    elapsed: Mapped[int] = mapped_column(Integer, default=0)  # seconds
    correct: Mapped[int] = mapped_column(Integer, default=0)
    count: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))  # {"rw", "math", "total"}
    # [{"q": question id, "a": answer | None, "ok": bool, "t": seconds | None, "f": flagged}]
    answers: Mapped[list] = mapped_column(JSON, default=list)
    late: Mapped[bool] = mapped_column(Boolean, default=False)


ATTENDANCE_STATUSES = ("present", "late", "absent", "excused")


class Attendance(Base):
    """Whether a student came to a lesson: present | late | absent | excused, with an optional note."""

    __tablename__ = "attendance"

    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    status: Mapped[str] = mapped_column(String(16))
    note: Mapped[str] = mapped_column(String(300), default="")
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)
