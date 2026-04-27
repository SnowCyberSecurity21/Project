"""ThreatFox (abuse.ch) IOC lookup."""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

THREATFOX_API = "https://threatfox-api.abuse.ch/api/v1/"


class ThreatFoxClient:
    def __init__(self) -> None:
        self.enabled = bool(settings.THREATFOX_API_KEY)
        self.api_key = settings.THREATFOX_API_KEY

    async def lookup_ioc(self, ioc_value: str, ioc_type: str = "sha256_hash") -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.post(
                    THREATFOX_API,
                    json={
                        "query": "search_ioc",
                        "search_term": ioc_value,
                    },
                    headers={"API-KEY": self.api_key} if self.api_key else {},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if data.get("query_status") == "ok" and data.get("data"):
                        entries = data["data"]
                        first = entries[0] if entries else {}
                        return {
                            "source": "threatfox",
                            "verdict": first.get("threat_type", "unknown"),
                            "score": 75.0,
                            "details": {
                                "ioc_type": first.get("ioc_type"),
                                "threat_type": first.get("threat_type"),
                                "malware": first.get("malware"),
                                "confidence_level": first.get("confidence_level"),
                                "tags": first.get("tags"),
                                "reporter": first.get("reporter"),
                            },
                            "link": first.get("reference"),
                        }
                    return {"source": "threatfox", "verdict": "not_found", "score": 0, "details": {}}
        except Exception as exc:
            logger.warning("ThreatFox lookup failed: %s", exc)
        return None

    async def lookup_hash(self, sha256: str) -> Optional[Dict[str, Any]]:
        return await self.lookup_ioc(sha256, ioc_type="sha256_hash")

    async def lookup_url(self, url: str) -> Optional[Dict[str, Any]]:
        return await self.lookup_ioc(url, ioc_type="url")
