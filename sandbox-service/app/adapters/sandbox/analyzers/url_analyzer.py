"""URL analyzer -- uses Playwright inside a Docker sandbox (or locally) to visit a URL."""

from __future__ import annotations

import json
import logging
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer
from app.adapters.sandbox.docker_runner import get_docker_runner
from app.config import settings

logger = logging.getLogger(__name__)


class URLAnalyzer(BaseAnalyzer):
    async def analyze(
        self,
        job_id: str,
        input_path: str | None = None,
        input_url: str | None = None,
        input_data: bytes | None = None,
        options: Dict[str, Any] | None = None,
    ) -> AnalyzerResult:
        if not input_url:
            return AnalyzerResult(error="No URL provided")

        runner = get_docker_runner()
        options = options or {}

        if runner.available:
            return await self._analyze_docker(job_id, input_url, options)
        return await self._analyze_local(job_id, input_url, options)

    async def _analyze_docker(self, job_id: str, url: str, options: dict) -> AnalyzerResult:
        runner = get_docker_runner()
        env = {
            "TARGET_URL": url,
            "JOB_ID": job_id,
            "TIMEOUT": str(options.get("timeout", 60)),
        }

        container_result = runner.run_analysis(
            image=settings.ANALYZER_IMAGE_URL,
            environment=env,
            timeout=options.get("timeout", 120),
            network_enabled=True,
        )

        result = AnalyzerResult(raw_logs=container_result.stdout)

        if container_result.timed_out:
            result.error = "URL analysis timed out"
            return result

        # Parse JSON output from container
        if "result.json" in container_result.output_files:
            try:
                data = json.loads(container_result.output_files["result.json"])
                result.threat_score = data.get("threat_score", 0.0)
                result.verdict_reason = data.get("verdict_reason")
                result.network_indicators = data.get("network_indicators", [])
                result.screenshots = data.get("screenshots", [])
                result.type_specific = data.get("url_details", {})
                result.signatures_matched = data.get("signatures_matched", [])
            except json.JSONDecodeError:
                result.error = "Failed to parse container output"

        return result

    async def _analyze_local(self, job_id: str, url: str, options: dict) -> AnalyzerResult:
        """Local fallback: use httpx to fetch headers and basic info."""
        result = AnalyzerResult()

        try:
            import httpx

            timeout_sec = options.get("timeout", 30)
            async with httpx.AsyncClient(
                follow_redirects=True,
                timeout=timeout_sec,
                verify=False,
            ) as client:
                resp = await client.get(url)

                redirect_chain = [str(r.url) for r in resp.history]
                final_url = str(resp.url)

                result.type_specific = {
                    "final_url": final_url,
                    "redirect_chain": redirect_chain,
                    "status_code": resp.status_code,
                    "server_header": resp.headers.get("server"),
                    "page_title": _extract_title(resp.text),
                    "content_type": resp.headers.get("content-type"),
                    "content_length": resp.headers.get("content-length"),
                }

                result.network_indicators = [
                    {
                        "kind": "http_request",
                        "url": final_url,
                        "method": "GET",
                        "status_code": resp.status_code,
                        "hostname": resp.url.host,
                    }
                ]

                # Basic heuristic scoring
                score = 0.0
                body_lower = resp.text.lower()
                suspicious_patterns = [
                    "eval(", "document.write(unescape",
                    "fromcharcode", "window.location.replace",
                    "<iframe src=", "visibility:hidden",
                ]
                for pat in suspicious_patterns:
                    if pat in body_lower:
                        score += 10.0
                        result.signatures_matched.append(f"suspicious_pattern:{pat.strip()}")

                result.threat_score = min(score, 100.0)
                if score >= 30:
                    result.verdict_reason = "Multiple suspicious patterns detected in page content"
                elif score > 0:
                    result.verdict_reason = "Minor suspicious indicators found"
                else:
                    result.verdict_reason = "No obvious threats detected"

        except Exception as exc:
            result.error = f"URL fetch failed: {exc}"
            logger.error("URL analysis error for %s: %s", url, exc)

        return result


def _extract_title(html: str) -> str | None:
    """Extract <title> from HTML."""
    import re
    match = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    return match.group(1).strip() if match else None
