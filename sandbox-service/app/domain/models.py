"""Pydantic request / response models for the API layer."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, HttpUrl

from app.domain.enums import ArtifactKind, JobStatus, ThreatLevel


# ── Requests ─────────────────────────────────────────────────────────────────


class URLJobRequest(BaseModel):
    url: HttpUrl
    timeout: Optional[int] = Field(None, ge=10, le=600, description="Seconds")
    tags: List[str] = Field(default_factory=list)
    callback_url: Optional[HttpUrl] = None
    options: Dict[str, Any] = Field(default_factory=dict)


class FileJobRequest(BaseModel):
    """Metadata sent alongside the multipart file upload."""
    timeout: Optional[int] = Field(None, ge=10, le=600)
    tags: List[str] = Field(default_factory=list)
    callback_url: Optional[HttpUrl] = None
    options: Dict[str, Any] = Field(default_factory=dict)


class APKJobRequest(BaseModel):
    """Metadata for APK-specific submissions."""
    timeout: Optional[int] = Field(None, ge=10, le=600)
    tags: List[str] = Field(default_factory=list)
    callback_url: Optional[HttpUrl] = None
    options: Dict[str, Any] = Field(default_factory=dict)


# ── Responses ────────────────────────────────────────────────────────────────


class JobResponse(BaseModel):
    job_id: uuid.UUID
    status: JobStatus
    artifact_kind: Optional[ArtifactKind] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    tags: List[str] = Field(default_factory=list)
    file_name: Optional[str] = None
    file_sha256: Optional[str] = None
    url: Optional[str] = None
    threat_level: Optional[ThreatLevel] = None
    error: Optional[str] = None


class JobListResponse(BaseModel):
    jobs: List[JobResponse]
    total: int
    page: int
    page_size: int


class JobCreatedResponse(BaseModel):
    job_id: uuid.UUID
    status: JobStatus = JobStatus.QUEUED
    message: str = "Job accepted"


class HealthResponse(BaseModel):
    status: str
    version: str
    uptime_seconds: float


class ReadinessResponse(BaseModel):
    status: str
    db: str
    redis: str
