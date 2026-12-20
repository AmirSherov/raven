"""AI tutor conversations: many chats per student, each with its own history (like a real assistant app)."""
from datetime import datetime

from sqlalchemy import JSON, Boolean, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base, UTCDateTime, utcnow


class TutorChat(Base):
    __tablename__ = "tutor_chats"
    __table_args__ = (Index("ix_tutor_chats_user_updated", "user_id", "updated_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(120), default="New chat")
    mode: Mapped[str] = mapped_column(String(12), default="explain")
    # Optional platform question this chat is about (its text is given to the model as context).
    question_id: Mapped[str | None] = mapped_column(ForeignKey("questions.id", ondelete="SET NULL"))
    context: Mapped[dict | None] = mapped_column(JSON)  # e.g. {"studentAnswer": "2"}
    pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class TutorChatMessage(Base):
    __tablename__ = "tutor_chat_messages"
    __table_args__ = (Index("ix_tutor_msgs_chat", "chat_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    chat_id: Mapped[int] = mapped_column(ForeignKey("tutor_chats.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(String(10))  # user | assistant
    text: Mapped[str] = mapped_column(Text, default="")
    images: Mapped[list | None] = mapped_column(JSON)  # stored file names under data_dir/tutor
    tools: Mapped[list | None] = mapped_column(JSON)
    provider: Mapped[str | None] = mapped_column(String(24))
    model: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(10), default="done")  # done | stopped | error
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
