from fastapi import APIRouter, Body, Depends, Query, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..models import Domain, User
from ..services.questions import bank_payload, catalog
from ..schemas.study import PracticeFilters
from ..services.practice import browse, ledger

router = APIRouter(prefix="/api", tags=["content"])


@router.get("/questions")
def questions(request: Request, _: User = Depends(current_user), db: Session = Depends(get_db)):
    """The whole active question bank. ETag + gzip make repeat loads a cheap 304."""
    body, etag = bank_payload(db)
    headers = {"ETag": etag, "Cache-Control": "private, no-cache"}
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    return Response(content=body, media_type="application/json", headers=headers)


@router.post("/questions/batch")
def question_batch(ids: list[str] = Body(max_length=3500), user: User = Depends(current_user), db: Session = Depends(get_db)):
    bank, _ = catalog(db)
    return {"questions": [bank[qid] for qid in dict.fromkeys(ids) if qid in bank]}


@router.post("/questions/page")
def question_page(filters: PracticeFilters, page: int = Query(0, ge=0, le=100000), size: int = Query(30, ge=1, le=100),
                  user: User = Depends(current_user), db: Session = Depends(get_db)):
    bank, _ = catalog(db)
    return browse(bank, ledger(db, user.id), filters.model_dump(), page, size)


@router.get("/taxonomy")
def taxonomy(db: Session = Depends(get_db)):
    domains = db.scalars(select(Domain).order_by(Domain.position)).unique().all()
    return [
        {"id": d.id, "section": d.section, "name": d.name, "skills": [{"id": s.id, "name": s.name} for s in d.skills]}
        for d in domains
    ]
