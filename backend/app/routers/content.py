from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..models import Domain, User
from ..services.questions import bank_payload

router = APIRouter(prefix="/api", tags=["content"])


@router.get("/questions")
def questions(request: Request, _: User = Depends(current_user), db: Session = Depends(get_db)):
    """The whole active question bank. ETag + gzip make repeat loads a cheap 304."""
    body, etag = bank_payload(db)
    headers = {"ETag": etag, "Cache-Control": "private, no-cache"}
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    return Response(content=body, media_type="application/json", headers=headers)


@router.get("/taxonomy")
def taxonomy(db: Session = Depends(get_db)):
    domains = db.scalars(select(Domain).order_by(Domain.position)).unique().all()
    return [
        {"id": d.id, "section": d.section, "name": d.name, "skills": [{"id": s.id, "name": s.name} for s in d.skills]}
        for d in domains
    ]
