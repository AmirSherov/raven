from typing import Any, Literal

from pydantic import Field

from .base import CamelModel


class AnswerIn(CamelModel):
    question_id: str = Field(max_length=40)
    response: str | int | float | None = None


class AnswerOut(CamelModel):
    correct: bool
    attempt: dict | None = None
    mistake: dict | None = None


class SessionCreate(CamelModel):
    id: str | None = Field(default=None, pattern=r"^s[0-9a-f]{14}$")  # client-chosen so the UI can open it instantly
    config: dict[str, Any]
    qids: list[str] = Field(min_length=1, max_length=250)


class ModuleState(CamelModel):
    m: int = Field(ge=0, lt=250)
    el: int = Field(ge=0, le=86400)
    brk: int | None = Field(default=None, ge=0, le=600)
    review: bool = False


class SessionPatch(CamelModel):
    module_state: ModuleState | None = None
    highlights: dict[str, list[tuple[int, int]]] | None = Field(default=None, max_length=250)
    current: int | None = Field(default=None, ge=0, le=1000)
    elapsed: int | None = Field(default=None, ge=0, le=60 * 60 * 24)
    stage: Literal["retry", "checked", "explained"] | None = None


class SessionQuestionPatch(CamelModel):
    """Partial update of one question inside a session; only the fields sent are applied."""

    answer: str | int | float | None = None
    flagged: bool | None = None
    eliminated: list[int] | None = Field(default=None, max_length=8)
    time_spent: int | None = Field(default=None, ge=0, le=60 * 60 * 6)  # cumulative seconds on this question


class SessionFinish(CamelModel):
    elapsed: int | None = Field(default=None, ge=0, le=60 * 60 * 24)
    stage: Literal["retry", "checked", "explained"] | None = None


Mode = Literal["explain", "hint", "similar", "check", "chat"]


class TutorChatCreate(CamelModel):
    title: str | None = Field(default=None, max_length=120)
    mode: Mode = "explain"
    question_id: str | None = Field(default=None, max_length=40)
    student_answer: str | None = Field(default=None, max_length=32)


class TutorChatPatch(CamelModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    pinned: bool | None = None
    mode: Mode | None = None


class TutorSendIn(CamelModel):
    text: str = Field(default="", max_length=12000)
    images: list[str] = Field(default_factory=list, max_length=3)  # data URLs
    mode: Mode = "explain"
    lang: Literal["en", "ru"] = "en"
    provider: str | None = Field(default=None, max_length=24)


class TutorRegenIn(CamelModel):
    mode: Mode = "explain"
    lang: Literal["en", "ru"] = "en"
    provider: str | None = Field(default=None, max_length=24)


class LegacyImport(CamelModel):
    """Progress saved by the previous, browser-only version (localStorage) of the app."""

    profile: dict[str, Any] = Field(default_factory=dict)
    attempts: dict[str, dict[str, Any]] = Field(default_factory=dict)
    mistakes: dict[str, dict[str, Any]] = Field(default_factory=dict)
    sessions: list[dict[str, Any]] = Field(default_factory=list)
    activity: list[str] = Field(default_factory=list)


class BookmarkIn(CamelModel):
    note: str = Field(default="", max_length=4000)
