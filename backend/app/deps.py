from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import get_db, utcnow
from .models import User, RefreshToken
from .security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def client_ip(request: Request) -> str:
    # Proxy headers are handled by the ASGI server for trusted peers.
    return (request.client.host if request.client else "unknown")[:64]


def authenticated_user(db: Session, token: str) -> User | None:
    claims = decode_access_token(token)
    if not claims:
        return None
    uid, sid = claims
    return db.scalar(select(User).join(RefreshToken).where(
        User.id == uid, User.is_active, RefreshToken.session_key == sid,
        RefreshToken.revoked_at.is_(None), RefreshToken.expires_at > utcnow(),
    ))


def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)
) -> User:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated", headers={"WWW-Authenticate": "Bearer"})
    if not creds:
        raise unauthorized
    user = authenticated_user(db, creds.credentials)
    if not user:
        raise unauthorized
    if not user.is_staff:
        db.info["practice_only"] = True
    return user


def admin_user(user: User = Depends(current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Administrator access required")
    return user


def staff_user(user: User = Depends(current_user)) -> User:
    if not user.is_staff:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Administrator access required")
    return user
