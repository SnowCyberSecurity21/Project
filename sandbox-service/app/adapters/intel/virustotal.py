"""VirusTotal threat intelligence lookup."""

from __future__ import annotations

import json
import logging
from typing import Any, Dict, Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

VT_BASE = "https://www.virustotal.com/api/v3"


class VirusTotalClient:
    def __init__(self) -> None:
        self.api_key = settings.VIRUSTOTAL_API_KEY
        self.enabled = bool(self.api_key)

    async def lookup_hash(self, sha256: str) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    f"{VT_BASE}/files/{sha256}",
                    headers={"x-apikey": self.api_key},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    attrs = data.get("data", {}).get("attributes", {})
                    stats = attrs.get("last_analysis_stats", {})
                    return {
                        "source": "virustotal",
                        "verdict": "malicious" if stats.get("malicious", 0) > 5 else "clean",
                        "score": stats.get("malicious", 0),
                        "details": {
                            "malicious": stats.get("malicious", 0),
                            "suspicious": stats.get("suspicious", 0),
                            "undetected": stats.get("undetected", 0),
                            "harmless": stats.get("harmless", 0),
                            "popular_threat_name": attrs.get("popular_threat_classification", {}).get("suggested_threat_label"),
                        },
                        "link": f"https://www.virustotal.com/gui/file/{sha256}",
                    }
                elif resp.status_code == 404:
                    return {"source": "virustotal", "verdict": "not_found", "score": 0, "details": {}}
        except Exception as exc:
            logger.warning("VirusTotal lookup failed for %s: %s", sha256, exc)
        return None

    async def lookup_url(self, url: str) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        try:
            import base64
            url_id = base64.urlsafe_b64encode(url.encode()).decode().rstrip("=")
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    f"{VT_BASE}/urls/{url_id}",
                    headers={"x-apikey": self.api_key},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    attrs = data.get("data", {}).get("attributes", {})
                    stats = attrs.get("last_analysis_stats", {})
                    return {
                        "source": "virustotal",
                        "verdict": "malicious" if stats.get("malicious", 0) > 3 else "clean",
                        "score": stats.get("malicious", 0),
                        "details": stats,
                        "link": f"https://www.virustotal.com/gui/url/{url_id}",
                    }
                elif resp.status_code == 404:
                    return {"source": "virustotal", "verdict": "not_found", "score": 0, "details": {}}
        except Exception as exc:
            logger.warning("VirusTotal URL lookup failed: %s", exc)
        return None
