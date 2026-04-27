"""Celery task for URL analysis."""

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


def analyze_url(job_id: str) -> None:
    """Analyze a submitted URL.

    This is the Celery task entry point. It bridges async code.
    """
    logger.info("Starting URL analysis for job %s", job_id)
    try:
        asyncio.get_event_loop().run_until_complete(_analyze_url_async(job_id))
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        loop.run_until_complete(_analyze_url_async(job_id))


async def _analyze_url_async(job_id: str) -> None:
    from app.adapters.db.session import async_session_factory
    from app.adapters.db.repository import JobRepository
    from app.domain.enums import ArtifactKind, JobStatus, ThreatLevel
    from app.domain.result_schema import AnalysisResult, URLDetails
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
            # Build a stub result (real analysis would use Playwright here)
            result = AnalysisResult(
                job_id=uuid.UUID(job_id),
                artifact_kind=ArtifactKind.URL,
                threat_level=ThreatLevel.CLEAN,
                score=0.0,
                verdict_reason="URL analysis stub -- sandbox not available",
                url_details=URLDetails(
                    final_url=job.url,
                    redirect_chain=[job.url] if job.url else [],
                    status_code=200,
                ),
                analysis_started_at=start,
                analysis_finished_at=datetime.now(timezone.utc),
                duration_seconds=0.0,
            )
            await result_svc.save_result(job_id, result)
            logger.info("URL analysis completed for job %s", job_id)

        except Exception as exc:
            logger.error("URL analysis failed for job %s: %s", job_id, exc)
            await result_svc.mark_failed(job_id, str(exc))


# Register as Celery task if Celery is available
_celery = _get_celery()
if _celery is not None:
    analyze_url = _celery.task(name="app.tasks.analyze_url.analyze_url", bind=False)(analyze_url)
