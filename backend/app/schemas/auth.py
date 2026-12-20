from datetime import date, datetime
from typing import Literal

from pydantic import EmailStr, Field, field_validator

from .base import CamelModel


class ProfileOut(CamelModel):
    goal: int
    exam_date: date | None
    region: str
    lang: str
    theme: str | None
    daily_goal: int = 20
    onboarded: bool = True


class UserOut(CamelModel):
    id: int
    email: str
    name: str
    role: str
    avatar_url: str | None
    created_at: datetime
    profile: ProfileOut


class RegisterIn(CamelModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=8, max_length=128)
    lang: Literal["en", "ru"] = "en"

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Name is required")
        return v


class LoginIn(CamelModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


class RefreshIn(CamelModel):
    refresh_token: str = Field(max_length=200)


class TokenOut(CamelModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class ChangePasswordIn(CamelModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class DeleteAccountIn(CamelModel):
    password: str = Field(max_length=128)


class ProfileUpdate(CamelModel):
    """PATCH body: only the fields that are sent change."""

    name: str | None = Field(default=None, min_length=1, max_length=60)
    goal: int | None = Field(default=None, ge=400, le=1600)
    exam_date: date | None = None
    region: Literal["US", "Asia", "all"] | None = None
    lang: Literal["en", "ru"] | None = None
    theme: Literal["light", "dark"] | None = None
    daily_goal: int | None = Field(default=None, ge=5, le=200)
    onboarded: bool | None = None
