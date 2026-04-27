"""AlienVault OTX threat intelligence lookup."""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

OTX_BASE = "https://otx.alienvault.com/api/v1"


class OTXClient:
    def __init__(self) -> None:
        self.api_key = settings.OTX_API_KEY
        self.enabled = bool(self.api_key)

    def _headers(self) -> dict:
        h = {"Accept": "application/json"}
        if self.api_key:
            h["X-OTX-API-KEY"] = self.api_key
        return h

    async def lookup_hash(self, sha256: str) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    f"{OTX_BASE}/indicators/file/{sha256}/analysis",
                    headers=self._headers(),
                )
                if resp.status_code == 200:
                    data = resp.json()
                    analysis = data.get("analysis", {})
                    info = analysis.get("info", {}).get("results", {})
                    pulses = data.get("pulse_info", {})
                    pulse_count = pulses.get("count", 0)
                    return {
                        "source": "otx",
                        "verdict": "malicious" if pulse_count > 2 else "clean",
                        "score": min(pulse_count * 10, 100),
                        "details": {
                            "pulse_count": pulse_count,
                            "file_type": info.get("file_type"),
                            "file_class": info.get("file_class"),
                            "tags": pulses.get("tags", [])[:10],
                        },
                        "link": f"https://otx.alienvault.com/indicator/file/{sha256}",
                    }
                elif resp.status_code == 404:
                    return {"source": "otx", "verdict": "not_found", "score": 0, "details": {}}
        except Exception as exc:
            logger.warning("OTX hash lookup failed: %s", exc)
        return None

    async def lookup_url(self, url: str) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            from urllib.parse import urlparse
            parsed = urlparse(url)
            hostname = parsed.hostname or ""
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    f"{OTX_BASE}/indicators/hostname/{hostname}/general",
                    headers=self._headers(),
                )
                if resp.status_code == 200:
                    data = resp.json()
                    pulse_count = data.get("pulse_info", {}).get("count", 0)
                    return {
                        "source": "otx",
                        "verdict": "malicious" if pulse_count > 2 else "clean",
                        "score": min(pulse_count * 10, 100),
                        "details": {
                            "pulse_count": pulse_count,
                            "tags": data.get("pulse_info", {}).get("tags", [])[:10],
                        },
                        "link": f"https://otx.alienvault.com/indicator/hostname/{hostname}",
                    }
        except Exception as exc:
            logger.warning("OTX URL lookup failed: %s", exc)
        return None
