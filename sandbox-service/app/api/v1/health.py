"""Health and readiness endpoints."""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.config import settings
from app.domain.models import HealthResponse, ReadinessResponse

router = APIRouter(tags=["health"])

_start_time = time.time()


@router.get("/healthz", response_model=HealthResponse)
async def liveness():
    return HealthResponse(
        status="ok",
        version=settings.APP_VERSION,
        uptime_seconds=round(time.time() - _start_time, 2),
    )


@router.get("/readyz", response_model=ReadinessResponse)
async def readiness(db: AsyncSession = Depends(get_db)):
    db_status = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = f"error: {exc}"

    redis_status = "disabled"
    try:
        import redis as redis_lib
        r = redis_lib.from_url(settings.REDIS_URL, socket_connect_timeout=2)
        r.ping()
        redis_status = "ok"
    except Exception:
        redis_status = "unavailable"

    overall = "ok" if db_status == "ok" else "degraded"
    return ReadinessResponse(status=overall, db=db_status, redis=redis_status)
