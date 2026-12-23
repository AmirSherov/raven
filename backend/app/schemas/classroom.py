import re
from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import EmailStr, Field, field_validator

from .base import CamelModel

COLORS = ("gold", "blue", "green", "violet", "rose", "orange", "teal", "slate")
_HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _http_url(v: str | None) -> str | None:
    v = (v or "").strip()
    if not v:
        return None
    if not re.match(r"^https?://[^\s]+$", v, re.I):
        raise ValueError("Links must start with http:// or https://")
    return v


class Slot(CamelModel):
    day: int = Field(ge=0, le=6)  # Monday = 0
    start: str
    duration: int = Field(default=90, ge=15, le=480)

    @field_validator("start")
    @classmethod
    def _start(cls, v: str) -> str:
        if not _HHMM.match(v):
            raise ValueError("Time must look like 18:30")
        return v


class Link(CamelModel):
    title: str = Field(default="", max_length=120)
    url: str = Field(max_length=500)

    @field_validator("url")
    @classmethod
    def _url(cls, v: str) -> str:
        out = _http_url(v)
        if not out:
            raise ValueError("Link address is required")
        return out


class GroupIn(CamelModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=4000)
    color: str = "gold"
    schedule: list[Slot] = Field(default_factory=list, max_length=14)
    timezone: str = Field(default="UTC", max_length=64)
    meeting_url: str | None = Field(default=None, max_length=500)
    allow_join: bool = True

    @field_validator("color")
    @classmethod
    def _color(cls, v: str) -> str:
        if v not in COLORS:
            raise ValueError("Unknown color")
        return v

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v: str) -> str:
        try:
            ZoneInfo(v)
        except Exception:
            raise ValueError("Unknown time zone")
        return v

    @field_validator("meeting_url")
    @classmethod
    def _meeting(cls, v):
        return _http_url(v)


class GroupPatch(GroupIn):
    name: str | None = Field(default=None, min_length=1, max_length=80)  # type: ignore[assignment]
    description: str | None = Field(default=None, max_length=4000)  # type: ignore[assignment]
    color: str | None = None  # type: ignore[assignment]
    schedule: list[Slot] | None = Field(default=None, max_length=14)  # type: ignore[assignment]
    timezone: str | None = Field(default=None, max_length=64)  # type: ignore[assignment]
    allow_join: bool | None = None  # type: ignore[assignment]
    is_archived: bool | None = None
    teacher_id: int | None = None  # administrators can hand a group to another teacher

    @field_validator("color")
    @classmethod
    def _color(cls, v):
        if v is not None and v not in COLORS:
            raise ValueError("Unknown color")
        return v

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v):
        if v is None:
            return v
        try:
            ZoneInfo(v)
        except Exception:
            raise ValueError("Unknown time zone")
        return v


class AddMember(CamelModel):
    email: EmailStr | None = None
    user_id: int | None = None


class NewStudent(CamelModel):
    name: str = Field(min_length=1, max_length=60)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LessonIn(CamelModel):
    title: str = Field(default="", max_length=120)
    starts_at: datetime
    duration: int = Field(default=90, ge=15, le=480)
    meeting_url: str | None = Field(default=None, max_length=500)
    notes: str = Field(default="", max_length=8000)
    is_cancelled: bool = False

    @field_validator("meeting_url")
    @classmethod
    def _meeting(cls, v):
        return _http_url(v)


class LessonPatch(CamelModel):
    title: str | None = Field(default=None, max_length=120)
    starts_at: datetime | None = None
    duration: int | None = Field(default=None, ge=15, le=480)
    meeting_url: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=8000)
    is_cancelled: bool | None = None

    @field_validator("meeting_url")
    @classmethod
    def _meeting(cls, v):
        return _http_url(v)


class GenerateLessons(CamelModel):
    weeks: int = Field(default=4, ge=1, le=12)


class PracticeSpec(CamelModel):
    """An in-app question set attached to homework. Give explicit qids, or filters for the server to pick from."""

    kind: Literal["set", "full", "half"] = "set"  # a custom set, or a Bluebook-style full / half practice test
    section: Literal["rw", "math", "all"] = "all"
    domain: str | None = Field(default=None, max_length=32)
    skill: str | None = Field(default=None, max_length=32)
    skills: list[str] = Field(default_factory=list, max_length=6)  # several topics in equal parts; replaces section/domain/skill
    difficulty: Literal["easy", "medium", "hard", "all"] = "all"
    count: int = Field(default=10, ge=1, le=100)
    minutes: int | None = Field(default=None, ge=1, le=240)
    qids: list[str] | None = Field(default=None, max_length=100)


ShowAnswers = Literal["submit", "due", "never"]


class AssignmentIn(CamelModel):
    title: str = Field(min_length=1, max_length=160)
    body: str = Field(default="", max_length=12000)
    links: list[Link] = Field(default_factory=list, max_length=20)
    due_at: datetime | None = None
    lesson_id: int | None = None
    practice: PracticeSpec | None = None
    assignee_ids: list[int] | None = Field(default=None, max_length=500)  # None or [] = the whole group
    max_attempts: int | None = Field(default=None, ge=1, le=20)
    show_answers: ShowAnswers = "submit"


class AssignmentPatch(CamelModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    body: str | None = Field(default=None, max_length=12000)
    links: list[Link] | None = Field(default=None, max_length=20)
    due_at: datetime | None = None
    lesson_id: int | None = None
    practice: PracticeSpec | None = None
    assignee_ids: list[int] | None = Field(default=None, max_length=500)
    max_attempts: int | None = Field(default=None, ge=1, le=20)
    show_answers: ShowAnswers | None = None


class MyProgressIn(CamelModel):
    done: bool
    comment: str = Field(default="", max_length=4000)


class FeedbackIn(CamelModel):
    feedback: str = Field(default="", max_length=4000)
    grade: str | None = Field(default=None, max_length=16)


class JoinIn(CamelModel):
    code: str = Field(min_length=4, max_length=12)


class AttendanceMark(CamelModel):
    user_id: int
    status: Literal["present", "late", "absent", "excused"] | None = None  # None clears the mark
    note: str = Field(default="", max_length=300)


class AttendanceIn(CamelModel):
    marks: list[AttendanceMark] = Field(min_length=1, max_length=500)
