from typing import Any, Literal

from pydantic import EmailStr, Field, model_validator

from .base import CamelModel


class AdminUserCreate(CamelModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["student", "admin"] = "student"


class AdminUserPatch(CamelModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    role: Literal["student", "admin"] | None = None
    is_active: bool | None = None


class AdminPasswordReset(CamelModel):
    new_password: str = Field(min_length=8, max_length=128)


class QuestionIn(CamelModel):
    id: str | None = Field(default=None, min_length=1, max_length=40, pattern=r"^[A-Za-z0-9_.-]+$")
    skill: str = Field(max_length=32)
    difficulty: Literal["easy", "medium", "hard"]
    region: Literal["US", "Asia"] = "US"
    source: str = Field(default="imported", max_length=16)
    type: Literal["mcq", "spr"] = "mcq"
    passage: str | None = Field(default=None, max_length=12000)
    prompt: str = Field(min_length=1, max_length=4000)
    choices: list[str] | None = None
    answer: str | int
    explanation: str = Field(default="", max_length=6000)
    extra: dict[str, Any] | None = None
    is_active: bool = True
    exam_only: bool | None = None

    @model_validator(mode="after")
    def check_answer(self):
        if self.type == "mcq":
            if not self.choices or len(self.choices) != 4 or any(not c.strip() for c in self.choices):
                raise ValueError("Multiple-choice questions need exactly 4 non-empty choices")
            try:
                i = int(self.answer)
            except ValueError:
                raise ValueError("Answer must be the index (0-3) of the correct choice")
            if not 0 <= i < 4:
                raise ValueError("Answer must be between 0 and 3")
            self.answer = str(i)
        else:
            self.choices = None
            a = str(self.answer).strip().replace("−", "-")
            try:
                if "/" in a:
                    n, d = a.split("/", 1)
                    float(n), float(d)
                else:
                    float(a)
            except ValueError:
                raise ValueError("Student-produced answers must be a number or a fraction like 3/4")
            self.answer = a
        return self
