"""Application settings, read from environment variables (or a .env file)."""
import secrets
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: str = "production"
    # Everything persistent (database, avatars, generated secret) lives here: mount it as a volume.
    data_dir: Path = Path("/data")
    database_url: str | None = None  # default: SQLite file in data_dir
    secret_key: str | None = None  # default: generated once and stored in data_dir/.secret_key

    access_token_minutes: int = 15
    refresh_token_days: int = 30
    allow_registration: bool = True

    # First administrator, created at startup when the account does not exist yet.
    admin_email: str | None = None
    admin_password: str | None = None
    admin_name: str = "Admin"

    cors_origins: list[str] = Field(default_factory=list)
    enable_docs: bool = True
    static_dir: Path = BASE_DIR / "static"  # built frontend (copied here by the Dockerfile)
    seed_file: Path = BASE_DIR / "seed" / "questions.json"

    # AI tutor providers (any one is enough; all are free). They are tried in this order, falling back on failure.
    # gpt4free (https://github.com/xtekky/gpt4free): an OpenAI-compatible gateway to free models, no keys needed.
    # docker compose runs it as the "g4f" service; models are tried left to right, "model@Provider" pins a provider.
    # Chosen by benchmarking every g4f model without keys (Dec 2026): nemotron on KiloCode is the steadiest (~3 s a
    # step), smart and follows the agent's tool protocol; it is pinned because g4f's other nemotron provider (DeepInfra)
    # opens a visible Chrome window on the host. Yqcloud (gpt-4, 3-5 s a step) is the keyless fallback; Gemini gets
    # throttled per IP. OpenRouter's free models are smart but slow (10-70 s a step) and capped at 50 requests a day, so
    # with OPENROUTER_API_KEY set they are only the last resort.
    g4f_base_url: str | None = None  # e.g. http://g4f:8080/v1
    g4f_models: str = "nvidia/nemotron-3.5-super-vl:free@KiloCode,gpt-4@Yqcloud,gemini-3.5-flash-thinking@Gemini"
    g4f_api_key: str | None = None
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-flash-latest"
    groq_api_key: str | None = None
    groq_model: str = "qwen/qwen3.6-27b"
    openrouter_api_key: str | None = None
    openrouter_model: str = "nvidia/nemotron-3.5-super-vl:free,z-ai/glm-5.3:free"
    nvidia_api_key: str | None = None
    nvidia_model: str = "nvidia/nemotron-3.5-super-vl-120b-a12b"
    nvidia_text_model: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    tutor_timeout_s: float = 25.0

    # Desmos graphing calculator in tests. The default is Desmos' public demo key, fine for development;
    # request a free production key at https://www.desmos.com/api and set DESMOS_API_KEY.
    desmos_api_key: str = "10c87f61c9274c6287cd8217a7c5d323"

    @property
    def db_url(self) -> str:
        return self.database_url or f"sqlite:///{(self.data_dir / 'raven.db').as_posix()}"

    @property
    def tutor_dir(self) -> Path:
        return self.data_dir / "tutor"

    @property
    def avatars_dir(self) -> Path:
        return self.data_dir / "avatars"

    @property
    def is_sqlite(self) -> bool:
        return self.db_url.startswith("sqlite")

    def resolved_secret(self) -> str:
        if self.secret_key:
            return self.secret_key
        path = self.data_dir / ".secret_key"
        if path.exists():
            return path.read_text().strip()
        path.parent.mkdir(parents=True, exist_ok=True)
        key = secrets.token_urlsafe(64)
        path.write_text(key)
        try:
            path.chmod(0o600)
        except OSError:
            pass
        return key


@lru_cache
def get_settings() -> Settings:
    return Settings()
