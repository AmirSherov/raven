import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="raven-test-")
os.environ.update(
    DATA_DIR=_tmp, ENV="test", ADMIN_EMAIL="admin@example.com", ADMIN_PASSWORD="AdminPass123", SECRET_KEY="test-only-secret-for-raven-integration-suite",
    GEMINI_API_KEY="", GROQ_API_KEY="", OPENROUTER_API_KEY="", NVIDIA_API_KEY="",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def register(client, email, name="Student One", password="password123"):
    r = client.post("/api/auth/register", json={"email": email, "name": name, "password": password})
    assert r.status_code == 201, r.text
    return r.json()


def auth(tokens):
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


@pytest.fixture(scope="session")
def admin(client):
    r = client.post("/api/auth/login", json={"email": "admin@example.com", "password": "AdminPass123"})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    """Every test starts with empty rate-limit windows (they are process-global)."""
    from app.routers.public import waitlist_limiter
    from app.security import login_limiter, register_limiter, tutor_limiter

    for lim in (login_limiter, register_limiter, tutor_limiter, waitlist_limiter):
        lim.hits.clear()
    yield
