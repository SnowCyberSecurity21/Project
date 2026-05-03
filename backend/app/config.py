import logging
import secrets
from pydantic_settings import BaseSettings

logger = logging.getLogger(__name__)

_PLACEHOLDER_SECRET = "change-me-in-production-use-a-real-secret"


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://safetalk:safetalk@localhost:5432/safetalk_drp"
    DATABASE_URL_SYNC: str = "postgresql+psycopg://safetalk:safetalk@localhost:5432/safetalk_drp"

    # JWT — MUST be overridden in production via JWT_SECRET env var
    JWT_SECRET: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Initial admin credentials (only used when no admin user exists in DB)
    INITIAL_ADMIN_EMAIL: str = "admin@sqb.uz"
    INITIAL_ADMIN_PASSWORD: str = ""  # If empty, a random password is generated and printed once

    # Ingest endpoint protection — set a shared secret that mobile apps must send
    # as the X-Api-Key header. Leave empty to allow unauthenticated ingest (dev only).
    INGEST_API_KEY: str = ""

    # AI provider: "gemini" or "claude"
    AI_PROVIDER: str = "gemini"

    # Claude AI (used when AI_PROVIDER=claude)
    ANTHROPIC_API_KEY: str = ""

    # Gemini (used when AI_PROVIDER=gemini) — uses REST API, no gRPC
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"

    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"

    # MinIO
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_PUBLIC_ENDPOINT: str = ""  # browser-reachable host, e.g. "localhost:9000"
    MINIO_ACCESS_KEY: str = "safetalk"
    MINIO_SECRET_KEY: str = "safetalk123"
    MINIO_BUCKET: str = "screenshots"
    MINIO_USE_SSL: bool = False

    # SMTP (for Central Bank reports)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    CB_EMAIL: str = "cybersecurity@cbu.uz"

    # App
    APP_NAME: str = "SafeTalk DRP"
    DEBUG: bool = False
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:5173"]

    model_config = {"env_file": ".env"}

    def get_jwt_secret(self) -> str:
        """Return the effective JWT secret, generating one if not configured."""
        if self.JWT_SECRET and self.JWT_SECRET != _PLACEHOLDER_SECRET:
            return self.JWT_SECRET
        # Generate a per-process secret so the server still starts in dev mode,
        # but every restart invalidates all sessions — a strong incentive to set it.
        generated = secrets.token_hex(32)
        logger.critical(
            "\n"
            "=" * 70 + "\n"
            "  SECURITY WARNING: JWT_SECRET is not set or is the placeholder.\n"
            "  A random secret has been generated for this process run.\n"
            "  All sessions will be invalidated on restart.\n"
            "  Set JWT_SECRET in your .env file for production!\n"
            "=" * 70
        )
        return generated


settings = Settings()

# Resolve the JWT secret once at import time so it stays stable across the process.
_resolved_jwt_secret = settings.get_jwt_secret()


def get_jwt_secret() -> str:
    return _resolved_jwt_secret
