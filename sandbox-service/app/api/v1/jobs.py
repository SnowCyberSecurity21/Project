"""Job submission and management endpoints."""

from __future__ import annotations

import hashlib
import json
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.db.repository import JobRepository
from app.api.deps import get_db, require_auth
from app.config import settings
from app.core.file_detection import detect_file_type
from app.domain.enums import ArtifactKind, JobStatus
from app.domain.models import (
    APKJobRequest,
    FileJobRequest,
    JobCreatedResponse,
    JobListResponse,
    JobResponse,
    URLJobRequest,
)
from app.services.job_service import JobService

router = APIRouter(prefix="/api/v1/jobs", tags=["jobs"])


def _job_row_to_response(row) -> JobResponse:
    return JobResponse(
        job_id=uuid.UUID(row.id),
        status=JobStatus(row.status),
        artifact_kind=ArtifactKind(row.artifact_kind) if row.artifact_kind else None,
        created_at=row.created_at,
        updated_at=row.updated_at,
        tags=json.loads(row.tags) if row.tags else [],
        file_name=row.file_name,
        file_sha256=row.file_sha256,
        url=row.url,
        threat_level=row.threat_level,
        error=row.error,
    )


@router.post("/url", response_model=JobCreatedResponse, status_code=status.HTTP_202_ACCEPTED)
async def submit_url(
    request: URLJobRequest,
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """Submit a URL for analysis."""
    svc = JobService(db)
    job = await svc.create_url_job(
        url=str(request.url),
        timeout=request.timeout or settings.JOB_DEFAULT_TIMEOUT,
        tags=request.tags,
        callback_url=str(request.callback_url) if request.callback_url else None,
        options=request.options,
    )
    return JobCreatedResponse(job_id=uuid.UUID(job.id))


@router.post("/file", response_model=JobCreatedResponse, status_code=status.HTTP_202_ACCEPTED)
async def submit_file(
    file: UploadFile = File(...),
    timeout: Optional[int] = Form(None),
    tags: Optional[str] = Form(None),
    callback_url: Optional[str] = Form(None),
    claimed_kind: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """Submit a file for analysis. Server auto-detects type."""
    content = await file.read()

    if len(content) > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.MAX_FILE_SIZE_MB}MB limit",
        )

    sha256 = hashlib.sha256(content).hexdigest()
    detected_kind, confidence = detect_file_type(
        file_name=file.filename,
        content=content,
    )

    tag_list = json.loads(tags) if tags else []

    svc = JobService(db)
    job = await svc.create_file_job(
        content=content,
        file_name=file.filename or "unknown",
        sha256=sha256,
        file_size=len(content),
        detected_kind=detected_kind,
        confidence=confidence,
        timeout=timeout or settings.JOB_DEFAULT_TIMEOUT,
        tags=tag_list,
        callback_url=callback_url,
        options={"claimed_kind": claimed_kind} if claimed_kind else {},
    )
    return JobCreatedResponse(job_id=uuid.UUID(job.id))


@router.post("/apk", response_model=JobCreatedResponse, status_code=status.HTTP_202_ACCEPTED)
async def submit_apk(
    file: UploadFile = File(...),
    timeout: Optional[int] = Form(None),
    tags: Optional[str] = Form(None),
    callback_url: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """Submit an APK for analysis."""
    content = await file.read()

    if len(content) > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.MAX_FILE_SIZE_MB}MB limit",
        )

    sha256 = hashlib.sha256(content).hexdigest()
    tag_list = json.loads(tags) if tags else []

    svc = JobService(db)
    job = await svc.create_file_job(
        content=content,
        file_name=file.filename or "unknown.apk",
        sha256=sha256,
        file_size=len(content),
        detected_kind=ArtifactKind.APK,
        confidence=0.99,
        timeout=timeout or settings.JOB_DEFAULT_TIMEOUT,
        tags=tag_list,
        callback_url=callback_url,
        options={},
    )
    return JobCreatedResponse(job_id=uuid.UUID(job.id))


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """Get job status."""
    repo = JobRepository(db)
    job = await repo.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return _job_row_to_response(job)


@router.get("", response_model=JobListResponse)
async def list_jobs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """List jobs with pagination."""
    repo = JobRepository(db)
    jobs, total = await repo.list_jobs(page=page, page_size=page_size, status_filter=status_filter)
    return JobListResponse(
        jobs=[_job_row_to_response(j) for j in jobs],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/{job_id}/cancel", status_code=status.HTTP_200_OK)
async def cancel_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """Cancel a queued job."""
    repo = JobRepository(db)
    job = await repo.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status != JobStatus.QUEUED:
        raise HTTPException(status_code=409, detail=f"Cannot cancel job in '{job.status}' state")

    await repo.update_status(job_id, JobStatus.CANCELLED)
    return {"job_id": job_id, "status": "CANCELLED"}
