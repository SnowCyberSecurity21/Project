"""Threat intelligence enrichment service.

Runs all intel lookups in parallel and returns combined hits.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from app.domain.result_schema import IntelHit

logger = logging.getLogger(__name__)


class IntelEnrichmentService:
    """Queries configured intel sources for IOCs extracted from analysis."""

    def __init__(self) -> None:
        self._sources: list[Any] = []
        self._init_sources()

    def _init_sources(self) -> None:
        try:
            from app.adapters.intel.virustotal import VirusTotalSource
            from app.adapters.intel.urlhaus import URLhausSource
            from app.adapters.intel.threatfox import ThreatFoxSource
            from app.adapters.intel.otx import OTXSource

            self._sources = [
                VirusTotalSource(),
                URLhausSource(),
                ThreatFoxSource(),
                OTXSource(),
            ]
        except Exception as exc:
            logger.warning("Failed to initialize intel sources: %s", exc)

    async def enrich_hash(self, sha256: str) -> list[IntelHit]:
        return await self._lookup_all("sha256", sha256)

    async def enrich_url(self, url: str) -> list[IntelHit]:
        return await self._lookup_all("url", url)

    async def enrich_domain(self, domain: str) -> list[IntelHit]:
        return await self._lookup_all("domain", domain)

    async def enrich_ip(self, ip: str) -> list[IntelHit]:
        return await self._lookup_all("ip", ip)

    async def _lookup_all(self, indicator_type: str, value: str) -> list[IntelHit]:
        if not self._sources:
            return []

        tasks = []
        for source in self._sources:
            tasks.append(self._safe_lookup(source, indicator_type, value))

        results = await asyncio.gather(*tasks, return_exceptions=True)
        hits = []
        for r in results:
            if isinstance(r, IntelHit):
                hits.append(r)
            elif isinstance(r, Exception):
                logger.debug("Intel lookup failed: %s", r)
        return hits

    @staticmethod
    async def _safe_lookup(source: Any, indicator_type: str, value: str) -> IntelHit | None:
        try:
            return await source.lookup(indicator_type, value)
        except Exception as exc:
            logger.debug("Intel source %s failed: %s", getattr(source, "name", "?"), exc)
            return None
