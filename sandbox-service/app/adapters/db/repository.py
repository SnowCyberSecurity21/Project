"""Repository layer for DB CRUD operations."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Sequence

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.db.models import AnalysisResultRow, IntelCacheRow, JobRow
from app.domain.enums import JobStatus


class JobRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(
        self,
        *,
        status: str = JobStatus.QUEUED,
        artifact_kind: str | None = None,
        url: str | None = None,
        file_name: str | None = None,
        file_sha256: str | None = None,
        file_size: int | None = None,
        mime_type: str | None = None,
        storage_key: str | None = None,
        timeout: int = 300,
        tags: list[str] | None = None,
        callback_url: str | None = None,
        options: dict | None = None,
        submitted_by: str | None = None,
    ) -> JobRow:
        job = JobRow(
            id=str(uuid.uuid4()),
            status=status,
            artifact_kind=artifact_kind,
            url=url,
            file_name=file_name,
            file_sha256=file_sha256,
            file_size=file_size,
            mime_type=mime_type,
            storage_key=storage_key,
            timeout=timeout,
            tags=json.dumps(tags or []),
            callback_url=callback_url,
            options_json=json.dumps(options or {}),
            submitted_by=submitted_by,
        )
        self.session.add(job)
        await self.session.commit()
        await self.session.refresh(job)
        return job

    async def get(self, job_id: str) -> Optional[JobRow]:
        result = await self.session.execute(select(JobRow).where(JobRow.id == job_id))
        return result.scalar_one_or_none()

    async def list_jobs(
        self,
        page: int = 1,
        page_size: int = 20,
        status_filter: str | None = None,
    ) -> tuple[Sequence[JobRow], int]:
        query = select(JobRow)
        count_query = select(func.count()).select_from(JobRow)

        if status_filter:
            query = query.where(JobRow.status == status_filter)
            count_query = count_query.where(JobRow.status == status_filter)

        query = query.order_by(JobRow.created_at.desc())
        query = query.offset((page - 1) * page_size).limit(page_size)

        result = await self.session.execute(query)
        jobs = result.scalars().all()

        count_result = await self.session.execute(count_query)
        total = count_result.scalar() or 0

        return jobs, total

    async def update_status(
        self,
        job_id: str,
        status: str,
        error: str | None = None,
        threat_level: str | None = None,
    ) -> None:
        values: dict = {
            "status": status,
            "updated_at": datetime.now(timezone.utc),
        }
        if error is not None:
            values["error"] = error
        if threat_level is not None:
            values["threat_level"] = threat_level
        if status == JobStatus.RUNNING:
            values["started_at"] = datetime.now(timezone.utc)
        if status in (JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.TIMEOUT):
            values["finished_at"] = datetime.now(timezone.utc)

        await self.session.execute(
            update(JobRow).where(JobRow.id == job_id).values(**values)
        )
        await self.session.commit()

    async def count_recent_by_user(self, submitted_by: str, since: datetime) -> int:
        result = await self.session.execute(
            select(func.count())
            .select_from(JobRow)
            .where(JobRow.submitted_by == submitted_by, JobRow.created_at >= since)
        )
        return result.scalar() or 0


class ResultRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def save(self, job_id: str, result_json: str, threat_level: str | None = None, score: float | None = None) -> AnalysisResultRow:
        row = AnalysisResultRow(
            id=str(uuid.uuid4()),
            job_id=job_id,
            result_json=result_json,
            threat_level=threat_level,
            score=score,
        )
        self.session.add(row)
        await self.session.commit()
        return row

    async def get_by_job_id(self, job_id: str) -> Optional[AnalysisResultRow]:
        result = await self.session.execute(
            select(AnalysisResultRow).where(AnalysisResultRow.job_id == job_id)
        )
        return result.scalar_one_or_none()


class IntelCacheRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_cached(self, source: str, lookup_key: str) -> Optional[str]:
        result = await self.session.execute(
            select(IntelCacheRow)
            .where(IntelCacheRow.source == source, IntelCacheRow.lookup_key == lookup_key)
            .order_by(IntelCacheRow.created_at.desc())
            .limit(1)
        )
        row = result.scalar_one_or_none()
        if row is None:
            return None
        if row.expires_at and row.expires_at < datetime.now(timezone.utc):
            return None
        return row.response_json

    async def set_cached(
        self,
        source: str,
        lookup_key: str,
        response_json: str,
        expires_at: datetime | None = None,
    ) -> None:
        row = IntelCacheRow(
            id=str(uuid.uuid4()),
            source=source,
            lookup_key=lookup_key,
            response_json=response_json,
            expires_at=expires_at,
        )
        self.session.add(row)
        await self.session.commit()
