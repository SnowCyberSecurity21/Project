"""Result retrieval endpoint."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.db.repository import ResultRepository
from app.api.deps import get_db, require_auth
from app.domain.result_schema import AnalysisResult

router = APIRouter(prefix="/api/v1/results", tags=["results"])


@router.get("/{job_id}", response_model=AnalysisResult)
async def get_result(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    _auth: str | None = Depends(require_auth),
):
    """Get the full unified analysis result for a completed job."""
    repo = ResultRepository(db)
    row = await repo.get_by_job_id(job_id)
    if not row:
        raise HTTPException(status_code=404, detail="Result not found (job may still be running)")

    try:
        data = json.loads(row.result_json)
        return AnalysisResult(**data)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Corrupt result data: {exc}")
