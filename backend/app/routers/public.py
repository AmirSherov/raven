"""Unauthenticated endpoints used by the landing page."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import EmailStr
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import client_ip
from ..models import Domain, Question, Skill, WaitlistEntry
from ..schemas.base import CamelModel
from ..security import RateLimiter

router = APIRouter(prefix="/api", tags=["public"])
waitlist_limiter = RateLimiter(limit=10, window_s=60 * 60)


@router.get("/public/stats")
def public_stats(response: Response, db: Session = Depends(get_db)):
    """Live numbers for the landing page (question bank size, skills, domains)."""
    response.headers["Cache-Control"] = "public, max-age=300"
    return {
        "questions": db.scalar(select(func.count(Question.id)).where(Question.is_active)) or 0,
        "skills": db.scalar(select(func.count(Skill.id))) or 0,
        "domains": db.scalar(select(func.count(Domain.id))) or 0,
    }


@router.get("/public/config")
def public_config(response: Response):
    """Client configuration that is not secret (third-party widget keys)."""
    response.headers["Cache-Control"] = "public, max-age=600"
    return {"desmosKey": get_settings().desmos_api_key}


class WaitlistIn(CamelModel):
    email: EmailStr
    lang: str = "en"


@router.post("/waitlist", status_code=204)
def join_waitlist(body: WaitlistIn, request: Request, db: Session = Depends(get_db)):
    """Idempotent: signing up twice with the same email is fine and reveals nothing."""
    ip = client_ip(request)
    if waitlist_limiter.blocked(ip):
        raise HTTPException(429, "Too many requests. Try again later.")
    waitlist_limiter.hit(ip)
    email = body.email.strip().lower()
    if not db.scalar(select(WaitlistEntry.id).where(WaitlistEntry.email == email)):
        db.add(WaitlistEntry(email=email, lang="ru" if body.lang == "ru" else "en"))
        db.commit()
    return Response(status_code=204)
