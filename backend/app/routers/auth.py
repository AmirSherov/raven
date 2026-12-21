import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db, utcnow
from ..deps import client_ip, current_user
from ..models import RefreshToken, StudentProfile, User
from ..schemas.auth import ChangePasswordIn, LoginIn, RefreshIn, RegisterIn, TokenOut
from ..security import (
    DUMMY_HASH, create_access_token, hash_password, hash_token, login_limiter, needs_rehash,
    new_refresh_token, register_limiter, verify_password,
)
from ..services.serialize import user_out

router = APIRouter(prefix="/api/auth", tags=["auth"])
REUSE_GRACE = timedelta(seconds=30)  # two tabs refreshing at once must not look like token theft


COOKIE = "raven_refresh"
COOKIE_PATH = "/api/auth"


def browser_session(request: Request) -> bool:
    return request.headers.get("x-raven-session") == "cookie"


def presented_token(request: Request, body: RefreshIn) -> str:
    token = body.refresh_token
    if browser_session(request):
        token = token or request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "Session expired")
    return token


def issue_tokens(db: Session, user: User, request: Request, sid: str | None = None):
    sid = sid or secrets.token_hex(16)
    s = get_settings()
    raw, digest = new_refresh_token()
    db.add(RefreshToken(
        session_key=sid, user_id=user.id, token_hash=digest, expires_at=utcnow() + timedelta(days=s.refresh_token_days),
        user_agent=(request.headers.get("user-agent") or "")[:255], ip=client_ip(request),
    ))
    db.execute(delete(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.expires_at < utcnow()))
    db.commit()
    access, ttl = create_access_token(user.id, sid)
    web = browser_session(request)
    data = TokenOut(access_token=access, refresh_token=None if web else raw,
                    expires_in=ttl, user=user_out(user)).model_dump(by_alias=True, mode="json")
    if not web:
        return data
    response = JSONResponse(data, status_code=201 if request.url.path.endswith("/register") else 200)
    response.set_cookie(COOKIE, raw, max_age=s.refresh_token_days * 86400, path=COOKIE_PATH,
                        secure=request.url.scheme == "https" or request.headers.get("x-raven-https") == "1",
                        httponly=True, samesite="strict")
    return response


@router.post("/register", status_code=201, response_model=TokenOut)
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    if not get_settings().allow_registration:
        raise HTTPException(403, "Registration is closed")
    ip = client_ip(request)
    if register_limiter.blocked(ip):
        raise HTTPException(429, "Too many sign-ups from this address. Try again later.")
    email = body.email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists")
    register_limiter.hit(ip)
    user = User(email=email, name=body.name, password_hash=hash_password(body.password), last_login_at=utcnow(), profile=StudentProfile(lang=body.lang))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        if db.scalar(select(User.id).where(User.email == email)):
            raise HTTPException(409, "An account with this email already exists")
        raise
    return issue_tokens(db, user, request)


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    key = f"{client_ip(request)}|{email}"
    if login_limiter.blocked(key):
        raise HTTPException(429, "Too many failed attempts. Try again in a few minutes.")
    user = db.scalar(select(User).where(User.email == email))
    ok = verify_password(body.password, user.password_hash if user else DUMMY_HASH)
    if not (user and ok):
        login_limiter.hit(key)
        raise HTTPException(401, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(403, "This account has been disabled")
    login_limiter.reset(key)
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(body.password)
    user.last_login_at = utcnow()
    return issue_tokens(db, user, request)


@router.post("/refresh", response_model=TokenOut)
def refresh(body: RefreshIn, request: Request, db: Session = Depends(get_db)):
    invalid = HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired. Please sign in again.")
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(presented_token(request, body))))
    if row is None:
        raise invalid
    now = utcnow()
    if row.revoked_at is not None:
        # A rotated token was presented again: after the grace window that means it leaked, so end every session.
        if now - row.revoked_at > REUSE_GRACE:
            db.execute(delete(RefreshToken).where(RefreshToken.user_id == row.user_id))
            db.commit()
        raise invalid
    if row.expires_at < now:
        raise invalid
    user = db.get(User, row.user_id)
    if not user or not user.is_active:
        raise invalid
    changed = db.execute(update(RefreshToken).where(
        RefreshToken.id == row.id, RefreshToken.token_hash == row.token_hash,
        RefreshToken.revoked_at.is_(None),
    ).values(revoked_at=now))
    if changed.rowcount != 1:
        raise invalid
    return issue_tokens(db, user, request, row.session_key)


@router.post("/logout", status_code=204)
def logout(body: RefreshIn, request: Request, db: Session = Depends(get_db)):
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(presented_token(request, body))))
    if row:
        if row.session_key:
            db.execute(delete(RefreshToken).where(
                RefreshToken.user_id == row.user_id, RefreshToken.session_key == row.session_key))
        else:
            db.delete(row)
        db.commit()
    response = Response(status_code=204)
    if browser_session(request):
        response.delete_cookie(COOKIE, path=COOKIE_PATH)
    return response


@router.post("/logout-all", status_code=204)
def logout_all(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.execute(delete(RefreshToken).where(RefreshToken.user_id == user.id))
    db.commit()
    response = Response(status_code=204)
    if browser_session(request):
        response.delete_cookie(COOKIE, path=COOKIE_PATH)
    return response


@router.post("/change-password", response_model=TokenOut)
def change_password(body: ChangePasswordIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    key = f"pw|{user.id}"
    if login_limiter.blocked(key):
        raise HTTPException(429, "Too many failed attempts. Try again in a few minutes.")
    if not verify_password(body.current_password, user.password_hash):
        login_limiter.hit(key)
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    db.execute(delete(RefreshToken).where(RefreshToken.user_id == user.id))  # sign out every other device
    return issue_tokens(db, user, request)
