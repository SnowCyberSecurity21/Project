"""SQLAlchemy ORM models (2.x mapped_column style)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, Index, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_uuid() -> str:
    return str(uuid.uuid4())


class JobRow(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    status: Mapped[str] = mapped_column(String(20), default="QUEUED", index=True)
    artifact_kind: Mapped[str | None] = mapped_column(String(30), nullable=True)
    threat_level: Mapped[str | None] = mapped_column(String(20), nullable=True)

    # Submission info
    url: Mapped[str | None] = mapped_column(Text, nullable=True)
    file_name: Mapped[str | None] = mapped_column(String(512), nullable=True)
    file_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    file_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    mime_type: Mapped[str | None] = mapped_column(String(128), nullable=True)

    # Storage
    storage_key: Mapped[str | None] = mapped_column(String(512), nullable=True)

    # Options
    timeout: Mapped[int] = mapped_column(Integer, default=300)
    tags: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON array stored as text
    callback_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    options_json: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON

    # User tracking
    submitted_by: Mapped[str | None] = mapped_column(String(256), nullable=True)

    # Error
    error: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, onupdate=_utcnow)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        Index("ix_jobs_created", "created_at"),
        Index("ix_jobs_submitted_by_created", "submitted_by", "created_at"),
    )


class AnalysisResultRow(Base):
    __tablename__ = "analysis_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    job_id: Mapped[str] = mapped_column(String(36), index=True, unique=True)
    result_json: Mapped[str] = mapped_column(Text)  # Full AnalysisResult as JSON
    threat_level: Mapped[str | None] = mapped_column(String(20), nullable=True)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class IntelCacheRow(Base):
    __tablename__ = "intel_cache"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    source: Mapped[str] = mapped_column(String(50))
    lookup_key: Mapped[str] = mapped_column(String(512), index=True)  # sha256 or url
    response_json: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        Index("ix_intel_cache_source_key", "source", "lookup_key"),
    )
