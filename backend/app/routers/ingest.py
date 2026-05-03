"""Mobile app ingestion endpoint — no JWT auth, uses X-Device-Id + optional X-Api-Key."""

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.deps import get_db, rate_limit
from app.schemas.threat import BulkSyncRequest, BulkSyncResponse
from app.services.threat_service import ingest_bulk

router = APIRouter()


def _verify_ingest_key(x_api_key: str | None) -> None:
    """If INGEST_API_KEY is configured, require the header to match."""
    required = settings.INGEST_API_KEY
    if not required:
        return  # key not configured — open endpoint (dev mode)
    if x_api_key != required:
        raise HTTPException(status_code=401, detail="Invalid or missing X-Api-Key")


@router.post(
    "/threats/bulk",
    response_model=BulkSyncResponse,
    dependencies=[Depends(rate_limit(120, 60, "ingest"))],
)
async def bulk_sync(
    body: BulkSyncRequest,
    request: Request,
    x_device_id: str = Header(..., alias="X-Device-Id"),
    x_api_key: str | None = Header(None, alias="X-Api-Key"),
    db: AsyncSession = Depends(get_db),
):
    """
    Receive a batch of threats from a SafeTalk Android device.

    - Optional API key auth via X-Api-Key header (set INGEST_API_KEY in .env)
    - Identified by X-Device-Id header
    - Deduplicates by mobile_id
    - Runs rule-based auto-tagging (no AI)
    - Payload capped at 100 items (enforced in schema)
    """
    _verify_ingest_key(x_api_key)
    client_ip = request.client.host if request.client else None
    result = await ingest_bulk(db, body, client_ip=client_ip)
    return result
