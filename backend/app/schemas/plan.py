import re
from typing import Literal

from pydantic import Field, field_validator

from .base import CamelModel


class PlanSettings(CamelModel):
    days: list[int] = Field(default_factory=lambda: [0, 1, 2, 3, 4, 5], min_length=1, max_length=7)
    minutes_per_day: int = Field(default=45, ge=10, le=600)
    intensity: Literal["light", "steady", "intense"] = "steady"
    test_every: Literal[1, 2, 4] = 2
    focus: Literal["balanced", "rw", "math"] = "balanced"
    reminder_time: str | None = Field(default="18:00", max_length=5)

    @field_validator("days")
    @classmethod
    def _days(cls, v: list[int]) -> list[int]:
        out = sorted({d for d in v if 0 <= d <= 6})
        if not out:
            raise ValueError("Pick at least one study day")
        return out

    @field_validator("reminder_time")
    @classmethod
    def _time(cls, v):
        if v in (None, ""):
            return None
        if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", v):
            raise ValueError("Time must look like 18:30")
        return v


class TaskPatch(CamelModel):
    status: Literal["todo", "done", "skipped"]
