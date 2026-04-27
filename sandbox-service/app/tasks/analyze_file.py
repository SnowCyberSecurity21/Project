"""Celery task for generic file analysis (PE, ELF, Office, PDF, scripts, archives)."""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


def _get_celery():
    try:
        from app.core.celery_app import celery
        return celery
    except Exception:
        return None


def analyze_file(job_id: str) -> None:
    """Analyze a submitted file (any non-URL, non-APK type)."""
    logger.info("Starting file analysis for job %s", job_id)
    try:
        asyncio.get_event_loop().run_until_complete(_analyze_file_async(job_id))
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        loop.run_until_complete(_analyze_file_async(job_id))


async def _analyze_file_async(job_id: str) -> None:
    from app.adapters.db.session import async_session_factory
    from app.adapters.db.repository import JobRepository
    from app.domain.enums import ArtifactKind, JobStatus, ThreatLevel
    from app.domain.result_schema import AnalysisResult, FileMetadata
    from app.services.result_service import ResultService

    async with async_session_factory() as db:
        job_repo = JobRepository(db)
        result_svc = ResultService(db)

        job = await job_repo.get(job_id)
        if not job:
            logger.error("Job %s not found", job_id)
            return

        await job_repo.update_status(job_id, JobStatus.RUNNING.value)
        start = datetime.now(timezone.utc)

        try:
            artifact_kind = ArtifactKind(job.artifact_kind) if job.artifact_kind else ArtifactKind.UNKNOWN_BINARY

            result = AnalysisResult(
                job_id=uuid.UUID(job_id),
                artifact_kind=artifact_kind,
                threat_level=ThreatLevel.CLEAN,
                score=0.0,
                verdict_reason=f"File analysis stub for {artifact_kind.value} -- sandbox not available",
                file_metadata=FileMetadata(
                    sha256=job.file_sha256,
                    file_name=job.file_name,
                    file_size=job.file_size,
                ),
                analysis_started_at=start,
                analysis_finished_at=datetime.now(timezone.utc),
                duration_seconds=0.0,
            )
            await result_svc.save_result(job_id, result)
            logger.info("File analysis completed for job %s (kind=%s)", job_id, artifact_kind.value)

        except Exception as exc:
            logger.error("File analysis failed for job %s: %s", job_id, exc)
            await result_svc.mark_failed(job_id, str(exc))


_celery = _get_celery()
if _celery is not None:
    analyze_file = _celery.task(name="app.tasks.analyze_file.analyze_file", bind=False)(analyze_file)
