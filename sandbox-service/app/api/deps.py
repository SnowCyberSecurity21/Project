"""FastAPI dependencies: DB session, auth."""

from __future__ import annotations

from typing import AsyncGenerator

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.db.session import get_session
from app.core.security import verify_api_key


async def get_db(session: AsyncSession = Depends(get_session)) -> AsyncGenerator[AsyncSession, None]:
    """Yield an async DB session."""
    yield session


async def require_auth(api_key: str | None = Depends(verify_api_key)) -> str | None:
    """Dependency that enforces API key auth (when configured)."""
    return api_key
