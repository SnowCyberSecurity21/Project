"""PDF analyzer -- detects JavaScript, embedded files, and suspicious actions."""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer
from app.adapters.sandbox.docker_runner import get_docker_runner
from app.config import settings

logger = logging.getLogger(__name__)

# Suspicious PDF keywords
_SUSPICIOUS_KEYWORDS = {
    b"/JavaScript": 20,
    b"/JS": 15,
    b"/Launch": 20,
    b"/SubmitForm": 15,
    b"/ImportData": 10,
    b"/RichMedia": 10,
    b"/OpenAction": 15,
    b"/AA": 10,
    b"/AcroForm": 5,
    b"/EmbeddedFile": 15,
    b"/XFA": 10,
    b"/ObjStm": 10,
    b"/URI": 5,
    b"eval": 15,
    b"unescape": 15,
    b"fromCharCode": 15,
    b"getAnnots": 10,
    b"getPageNumWords": 10,
    b"app.alert": 5,
}


class PDFAnalyzer(BaseAnalyzer):
    async def analyze(
        self,
        job_id: str,
        input_path: str | None = None,
        input_url: str | None = None,
        input_data: bytes | None = None,
        options: Dict[str, Any] | None = None,
    ) -> AnalyzerResult:
        runner = get_docker_runner()
        options = options or {}

        if runner.available and input_path:
            return await self._analyze_docker(job_id, input_path, options)
        return await self._analyze_local(job_id, input_path, input_data, options)

    async def _analyze_docker(self, job_id: str, input_path: str, options: dict) -> AnalyzerResult:
        runner = get_docker_runner()
        container_result = runner.run_analysis(
            image=settings.ANALYZER_IMAGE_PDF,
            input_path_host=input_path,
            environment={"JOB_ID": job_id},
            timeout=options.get("timeout", 120),
        )
        result = AnalyzerResult(raw_logs=container_result.stdout)
        if "result.json" in container_result.output_files:
            try:
                data = json.loads(container_result.output_files["result.json"])
                result.threat_score = data.get("threat_score", 0.0)
                result.verdict_reason = data.get("verdict_reason")
                result.signatures_matched = data.get("signatures_matched", [])
            except json.JSONDecodeError:
                result.error = "Failed to parse container output"
        return result

    async def _analyze_local(self, job_id: str, input_path: str | None, input_data: bytes | None, options: dict) -> AnalyzerResult:
        result = AnalyzerResult()

        data = input_data
        if data is None and input_path:
            try:
                with open(input_path, "rb") as f:
                    data = f.read()
            except Exception as exc:
                result.error = f"Cannot read PDF file: {exc}"
                return result

        if data is None:
            result.error = "No PDF data provided"
            return result

        if not data.lstrip()[:5].startswith(b"%PDF"):
            result.error = "Not a valid PDF file"
            return result

        details: Dict[str, Any] = {}
        score = 0.0
        reasons = []

        # Count objects
        obj_count = len(re.findall(rb"\d+ \d+ obj", data))
        stream_count = data.count(b"stream")
        details["object_count"] = obj_count
        details["stream_count"] = stream_count

        # Check PDF version
        version_match = re.match(rb"%PDF-(\d+\.\d+)", data[:20])
        if version_match:
            details["version"] = version_match.group(1).decode()

        # Scan for suspicious keywords
        found_keywords = []
        for keyword, weight in _SUSPICIOUS_KEYWORDS.items():
            count = data.count(keyword)
            if count > 0:
                found_keywords.append(keyword.decode("utf-8", errors="replace"))
                score += weight
                result.signatures_matched.append(f"pdf_keyword:{keyword.decode('utf-8', errors='replace')}")

        details["suspicious_keywords"] = found_keywords

        # Check for encrypted content
        if b"/Encrypt" in data:
            details["encrypted"] = True
            score += 10
            reasons.append("PDF is encrypted")
        else:
            details["encrypted"] = False

        # Check for embedded files
        if b"/EmbeddedFile" in data or b"/EmbeddedFiles" in data:
            details["has_embedded_files"] = True
            reasons.append("Contains embedded files")

        # Detect URLs
        urls = re.findall(rb"(https?://[^\s<>\"\'\\)]+)", data)
        if urls:
            details["urls_found"] = len(urls)
            details["url_samples"] = [u.decode("utf-8", errors="replace") for u in urls[:10]]

        if found_keywords:
            reasons.append(f"Suspicious keywords: {found_keywords}")

        result.threat_score = min(score, 100.0)
        result.verdict_reason = "; ".join(reasons) if reasons else "No obvious threats in PDF"
        result.type_specific = details

        return result
