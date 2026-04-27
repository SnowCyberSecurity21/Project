"""Application configuration via environment variables with Pydantic Settings."""

from __future__ import annotations

from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Application ──────────────────────────────────────────────────────
    APP_NAME: str = "sandbox-service"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "json"  # "json" or "console"

    # ── API ──────────────────────────────────────────────────────────────
    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8080
    CORS_ORIGINS: List[str] = ["*"]
    API_KEYS: List[str] = []  # empty = auth disabled (dev mode)

    # ── Database ─────────────────────────────────────────────────────────
    DATABASE_URL: str = "sqlite+aiosqlite:///./sandbox.db"
    DB_ECHO: bool = False
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10

    # ── Redis / Celery ───────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: Optional[str] = None  # defaults to REDIS_URL
    CELERY_RESULT_BACKEND: Optional[str] = None  # defaults to REDIS_URL

    # ── MinIO / Object Storage ───────────────────────────────────────────
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "minioadmin"
    MINIO_BUCKET: str = "sandbox-artifacts"
    MINIO_SECURE: bool = False
    MINIO_ENABLED: bool = False  # set True when MinIO is available

    # ── Docker / Sandbox ─────────────────────────────────────────────────
    DOCKER_HOST: str = "unix:///var/run/docker.sock"
    DOCKER_ENABLED: bool = False  # set True when Docker is available
    SANDBOX_MEMORY_LIMIT: str = "512m"
    SANDBOX_CPU_PERIOD: int = 100000
    SANDBOX_CPU_QUOTA: int = 50000
    SANDBOX_NETWORK_ENABLED: bool = False
    SANDBOX_TIMEOUT_SECONDS: int = 300
    SANDBOX_TMPFS_SIZE: str = "256m"

    # ── Analyzer images ──────────────────────────────────────────────────
    ANALYZER_IMAGE_URL: str = "sandbox/analyzer-url:latest"
    ANALYZER_IMAGE_APK: str = "sandbox/analyzer-apk:latest"
    ANALYZER_IMAGE_PE: str = "sandbox/analyzer-pe:latest"
    ANALYZER_IMAGE_ELF: str = "sandbox/analyzer-generic:latest"
    ANALYZER_IMAGE_OFFICE: str = "sandbox/analyzer-office:latest"
    ANALYZER_IMAGE_PDF: str = "sandbox/analyzer-pdf:latest"
    ANALYZER_IMAGE_SCRIPT: str = "sandbox/analyzer-generic:latest"
    ANALYZER_IMAGE_ARCHIVE: str = "sandbox/analyzer-generic:latest"
    ANALYZER_IMAGE_GENERIC: str = "sandbox/analyzer-generic:latest"

    # ── Job limits ───────────────────────────────────────────────────────
    MAX_FILE_SIZE_MB: int = 100
    MAX_JOBS_PER_USER_PER_HOUR: int = 20
    JOB_DEFAULT_TIMEOUT: int = 300
    JOB_MAX_TIMEOUT: int = 600

    # ── Threat Intel API keys ────────────────────────────────────────────
    VIRUSTOTAL_API_KEY: Optional[str] = None
    URLHAUS_ENABLED: bool = True
    THREATFOX_API_KEY: Optional[str] = None
    OTX_API_KEY: Optional[str] = None

    # ── Telegram notifications ───────────────────────────────────────────
    TELEGRAM_BOT_TOKEN: Optional[str] = None
    TELEGRAM_CHAT_ID: Optional[str] = None

    # ── Prometheus ───────────────────────────────────────────────────────
    PROMETHEUS_ENABLED: bool = True

    @property
    def celery_broker(self) -> str:
        return self.CELERY_BROKER_URL or self.REDIS_URL

    @property
    def celery_backend(self) -> str:
        return self.CELERY_RESULT_BACKEND or self.REDIS_URL

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")


settings = Settings()
