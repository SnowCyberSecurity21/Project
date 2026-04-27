"""Job orchestration service.

Handles job creation, file type routing, dedup, and task dispatch.
"""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.db.repository import JobRepository
from app.config import settings
from app.core.celery_app import dispatch_task
from app.domain.enums import ArtifactKind, JobStatus

logger = logging.getLogger(__name__)

# Map artifact kinds to Celery task names and queues
_TASK_ROUTING: dict[ArtifactKind, tuple[str, str]] = {
    ArtifactKind.URL: ("app.tasks.analyze_url.analyze_url", "url"),
    ArtifactKind.APK: ("app.tasks.analyze_apk.analyze_apk", "apk"),
}
# Everything else goes to the file queue
_DEFAULT_TASK = ("app.tasks.analyze_file.analyze_file", "file")


class JobService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = JobRepository(db)

    async def create_url_job(
        self,
        url: str,
        timeout: int = 300,
        tags: list[str] | None = None,
        callback_url: str | None = None,
        options: dict[str, Any] | None = None,
        submitted_by: str | None = None,
    ):
        job = await self.repo.create(
            artifact_kind=ArtifactKind.URL.value,
            url=url,
            timeout=timeout,
            tags=tags,
            callback_url=callback_url,
            options=options,
            submitted_by=submitted_by,
        )

        task_name, queue = _TASK_ROUTING[ArtifactKind.URL]
        try:
            dispatch_task(task_name, kwargs={"job_id": job.id}, queue=queue)
        except Exception as exc:
            logger.error("Failed to dispatch URL analysis task: %s", exc)

        return job

    async def create_file_job(
        self,
        content: bytes,
        file_name: str,
        sha256: str,
        file_size: int,
        detected_kind: ArtifactKind,
        confidence: float,
        timeout: int = 300,
        tags: list[str] | None = None,
        callback_url: str | None = None,
        options: dict[str, Any] | None = None,
        submitted_by: str | None = None,
    ):
        # Store file to MinIO if available
        storage_key = None
        try:
            from app.adapters.storage.minio_client import storage_client
            if storage_client and settings.MINIO_ENABLED:
                storage_key = await storage_client.upload_bytes(
                    f"uploads/{sha256}/{file_name}",
                    content,
                )
        except Exception as exc:
            logger.warning("MinIO upload failed (continuing without): %s", exc)

        job = await self.repo.create(
            artifact_kind=detected_kind.value,
            file_name=file_name,
            file_sha256=sha256,
            file_size=file_size,
            mime_type=None,
            storage_key=storage_key,
            timeout=timeout,
            tags=tags,
            callback_url=callback_url,
            options=options,
            submitted_by=submitted_by,
        )

        task_name, queue = _TASK_ROUTING.get(detected_kind, _DEFAULT_TASK)
        try:
            dispatch_task(task_name, kwargs={"job_id": job.id}, queue=queue)
        except Exception as exc:
            logger.error("Failed to dispatch file analysis task: %s", exc)

        return job
