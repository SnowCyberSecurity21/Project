"""URLhaus threat intelligence lookup (abuse.ch)."""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

URLHAUS_API = "https://urlhaus-api.abuse.ch/v1"


class URLHausClient:
    def __init__(self) -> None:
        self.enabled = settings.URLHAUS_ENABLED

    async def lookup_url(self, url: str) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.post(
                    f"{URLHAUS_API}/url/",
                    data={"url": url},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    status = data.get("query_status")
                    if status == "ok":
                        return {
                            "source": "urlhaus",
                            "verdict": data.get("threat", "unknown"),
                            "score": 80.0 if data.get("threat") else 0.0,
                            "details": {
                                "url_status": data.get("url_status"),
                                "threat": data.get("threat"),
                                "tags": data.get("tags"),
                                "date_added": data.get("date_added"),
                            },
                            "link": data.get("urlhaus_reference"),
                        }
                    return {"source": "urlhaus", "verdict": "not_found", "score": 0, "details": {}}
        except Exception as exc:
            logger.warning("URLhaus lookup failed: %s", exc)
        return None

    async def lookup_hash(self, sha256: str) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.post(
                    f"{URLHAUS_API}/payload/",
                    data={"sha256_hash": sha256},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if data.get("query_status") == "ok":
                        return {
                            "source": "urlhaus",
                            "verdict": "malicious" if data.get("signature") else "unknown",
                            "score": 70.0 if data.get("signature") else 0.0,
                            "details": {
                                "signature": data.get("signature"),
                                "file_type": data.get("file_type"),
                                "first_seen": data.get("firstseen"),
                                "url_count": data.get("url_count"),
                            },
                            "link": data.get("urlhaus_reference"),
                        }
        except Exception as exc:
            logger.warning("URLhaus hash lookup failed: %s", exc)
        return None
