"""Password hashing, JWT access tokens, opaque refresh tokens, and a tiny login rate limiter."""
import hashlib
import secrets
import threading
import time
from collections import defaultdict, deque
from datetime import timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from .config import get_settings
from .database import utcnow

_hasher = PasswordHasher()
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def needs_rehash(hashed: str) -> bool:
    return _hasher.check_needs_rehash(hashed)


# Verifying against this when the account doesn't exist keeps response time uniform (no user enumeration).
DUMMY_HASH = hash_password("raven-dummy-password")


def create_access_token(user_id: int, sid: str) -> tuple[str, int]:
    s = get_settings()
    now = utcnow()
    exp = now + timedelta(minutes=s.access_token_minutes)
    token = jwt.encode(
        {"sid": sid, "sub": str(user_id), "iat": now, "exp": exp, "typ": "access", "jti": secrets.token_hex(8)},
        s.resolved_secret(), algorithm=ALGORITHM,
    )
    return token, s.access_token_minutes * 60


def decode_access_token(token: str) -> tuple[int, str] | None:
    try:
        data = jwt.decode(token, get_settings().resolved_secret(), algorithms=[ALGORITHM], options={"require": ["exp", "sub"]})
    except jwt.PyJWTError:
        return None
    if data.get("typ") != "access":
        return None
    try:
        return int(data["sub"]), data["sid"]
    except (KeyError, ValueError):
        return None


def new_refresh_token() -> tuple[str, str]:
    raw = secrets.token_urlsafe(48)
    return raw, hash_token(raw)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


class RateLimiter:
    """Sliding-window limiter, in memory (the app runs as a single process)."""

    def __init__(self, limit: int, window_s: int):
        self.limit, self.window = limit, window_s
        self.hits: dict[str, deque[float]] = defaultdict(deque)
        self.lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque[float]:
        q = self.hits[key]
        while q and q[0] < now - self.window:
            q.popleft()
        if not q:
            self.hits.pop(key, None)
            return deque()
        return q

    def blocked(self, key: str) -> bool:
        with self.lock:
            return len(self._prune(key, time.monotonic())) >= self.limit

    def hit(self, key: str) -> None:
        with self.lock:
            now = time.monotonic()
            self._prune(key, now)
            self.hits[key].append(now)

    def reset(self, key: str) -> None:
        with self.lock:
            self.hits.pop(key, None)


login_limiter = RateLimiter(limit=8, window_s=15 * 60)      # failed logins per (ip, email)
register_limiter = RateLimiter(limit=10, window_s=60 * 60)  # sign-ups per ip
tutor_limiter = RateLimiter(limit=80, window_s=60 * 60)     # AI tutor requests per user
