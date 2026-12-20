from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Rules(BaseModel):
    preset: Literal["strict", "normal", "soft"] = "strict"
    fullscreen: bool = True
    blockCopy: bool = True
    allowMobile: bool = False
    lateJoinMinutes: int = Field(0, ge=0, le=240)
    offlineGraceSec: int = Field(60, ge=15, le=3600)
    showResults: Literal["now", "manual"] = "manual"
    leaderboard: Literal["off", "anon", "names"] = "off"
    calculator: bool = True
    reference: bool = True
    liveAccuracy: bool = False
    maxViolations: int | None = Field(None, ge=0, le=20)
    allowReentry: bool = False
    earlySubmit: bool = False


class Slot(BaseModel):
    skill: str
    difficulty: Literal["easy", "medium", "hard"]
    count: int = Field(1, ge=1, le=150)


class Config(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=120)
    format: Literal["full", "half", "rw", "math", "custom", "fixed"] = "full"
    moduleCount: Literal[1, 2] = 2
    minutes: int | None = Field(None, ge=1, le=600)
    blueprint: list[Slot] = Field(default_factory=list, max_length=150)
    qids: list[str] = Field(default_factory=list, max_length=150)
    rules: Rules = Field(default_factory=Rules)
    assigneeIds: list[int] | None = None
    scheduledAt: datetime | None = None


class Action(BaseModel):
    minutes: int = Field(5, ge=1, le=180)
    userId: int | None = None
    text: str = Field("", max_length=500)
    device: str = Field("", max_length=500)
    touch: bool = False
    width: int = Field(1024, ge=0, le=100000)


class Answer(BaseModel):
    revision: int | None = Field(None, ge=1, le=2147483647)
    answer: str | int | None = None
    answeredAt: int | None = None
    timeSpent: int = Field(0, ge=0, le=86400)
    flagged: bool = False
    eliminated: list[int] = Field(default_factory=list, max_length=10)


class Signal(BaseModel):
    kind: Literal[
        "hidden",
        "blur",
        "pagehide",
        "fullscreen",
        "copy",
        "cut",
        "paste",
        "contextmenu",
        "shortcut",
        "resize",
        "devtools_attempt",
        "devtools",
        "devtools_suspected",
        "nav_attempt",
        "second_tab",
        "ping",
        "dragstart",
    ]
    detail: str = Field("", max_length=300)
    nonce: str = Field("", max_length=80)
    current: int = Field(0, ge=0, le=150)
    focus: bool = True
    visible: bool = True
    fullscreen: bool = False
    devtoolsSignals: list[Literal["size", "console", "debugger"]] = Field(default_factory=list, max_length=3)
    route: str = Field("", max_length=120)
