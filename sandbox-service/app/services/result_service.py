"""Result normalization service.

Converts per-analyzer output into the unified AnalysisResult schema.
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.db.repository import JobRepository, ResultRepository
from app.domain.enums import ArtifactKind, JobStatus, ThreatLevel
from app.domain.result_schema import AnalysisResult, FileMetadata

logger = logging.getLogger(__name__)


class ResultService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.job_repo = JobRepository(db)
        self.result_repo = ResultRepository(db)

    async def save_result(
        self,
        job_id: str,
        result: AnalysisResult,
    ) -> None:
        """Persist an analysis result and update the job status."""
        result_json = result.model_dump_json()

        await self.result_repo.save(
            job_id=job_id,
            result_json=result_json,
            threat_level=result.threat_level.value,
            score=result.score,
        )

        await self.job_repo.update_status(
            job_id=job_id,
            status=JobStatus.COMPLETED.value,
            threat_level=result.threat_level.value,
        )

    async def mark_failed(self, job_id: str, error: str) -> None:
        await self.job_repo.update_status(
            job_id=job_id,
            status=JobStatus.FAILED.value,
            error=error,
        )

    @staticmethod
    def build_stub_result(
        job_id: str,
        artifact_kind: ArtifactKind,
        file_name: str | None = None,
        sha256: str | None = None,
    ) -> AnalysisResult:
        """Build a minimal stub result for when no real analyzer runs."""
        return AnalysisResult(
            job_id=uuid.UUID(job_id),
            artifact_kind=artifact_kind,
            threat_level=ThreatLevel.CLEAN,
            score=0.0,
            verdict_reason="Stub analysis -- no sandbox available",
            file_metadata=FileMetadata(
                sha256=sha256,
                file_name=file_name,
            ),
            analysis_started_at=datetime.now(timezone.utc),
            analysis_finished_at=datetime.now(timezone.utc),
            duration_seconds=0.0,
        )
