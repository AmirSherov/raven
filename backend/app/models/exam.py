from sqlalchemy import JSON, Column, Float, ForeignKey, Index, Integer, String

from ..database import Base, UTCDateTime, utcnow


def user_key():
    return Column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)


def exam_key():
    return Column(ForeignKey("exams.id", ondelete="CASCADE"), primary_key=True)


class Exam(Base):
    __tablename__ = "exams"
    __table_args__ = (Index("ix_exam_group_status", "group_id", "status"),)
    id = Column(Integer, primary_key=True)
    group_id = Column(ForeignKey("groups.id", ondelete="CASCADE"), nullable=False)
    created_by = Column(ForeignKey("users.id", ondelete="SET NULL"))
    title = Column(String(120), nullable=False)
    format = Column(String(12))
    blueprint = Column(JSON)
    modules = Column(JSON)
    rules = Column(JSON)
    assignee_ids = Column(JSON)
    status = Column(String(16), index=True)
    scheduled_at = Column(UTCDateTime)
    lobby_opened_at = Column(UTCDateTime)
    starts_at = Column(UTCDateTime)
    ends_at = Column(UTCDateTime)
    paused_at = Column(UTCDateTime)
    paused_total_sec = Column(Float, default=0)
    results_published_at = Column(UTCDateTime)
    join_code = Column(String(6), unique=True)
    created_at = Column(UTCDateTime, default=utcnow)
    updated_at = Column(UTCDateTime, default=utcnow, onupdate=utcnow)


class Participant(Base):
    __tablename__ = "exam_participants"
    exam_id = exam_key()
    user_id = user_key()
    status = Column(String(20), default="invited", index=True)
    joined_at = Column(UTCDateTime)
    ready_at = Column(UTCDateTime)
    started_at = Column(UTCDateTime)
    finished_at = Column(UTCDateTime)
    extra_seconds = Column(Integer, default=0)
    violations_count = Column(Integer, default=0)
    nav_attempts = Column(Integer, default=0)
    disqualified_at = Column(UTCDateTime)
    disqualify_reason = Column(String(60))
    restored_by = Column(Integer)
    restored_at = Column(UTCDateTime)
    device = Column(JSON)
    last_seen_at = Column(UTCDateTime)
    connection = Column(String(16), default="offline")
    current = Column(Integer, default=0)
    answered = Column(Integer, default=0)
    score = Column(JSON)
    rank = Column(Integer)


class ExamItem(Base):
    __tablename__ = "exam_items"
    exam_id = exam_key()
    user_id = user_key()
    position = Column(Integer, primary_key=True)
    question_id = Column(ForeignKey("questions.id"), nullable=False)
    slot = Column(JSON)
    snapshot = Column(JSON)
    module_index = Column(Integer)
    choice_perm = Column(JSON)
    revision = Column(Integer, default=0)
    answer = Column(String(64))
    answered_at = Column(UTCDateTime)
    time_spent = Column(Integer, default=0)
    flagged = Column(Integer, default=0)
    eliminated = Column(JSON)


class ExamEvent(Base):
    __tablename__ = "exam_events"
    __table_args__ = (Index("ix_exam_event_time", "exam_id", "at"),)
    id = Column(Integer, primary_key=True)
    exam_id = Column(ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(ForeignKey("users.id", ondelete="SET NULL"))
    kind = Column(String(60))
    detail = Column(JSON)
    at = Column(UTCDateTime, default=utcnow)
    by_user_id = Column(Integer)
