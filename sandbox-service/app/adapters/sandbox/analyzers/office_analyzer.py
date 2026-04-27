"""Office document analyzer (OOXML and OLE2)."""

from __future__ import annotations

import json
import logging
import zipfile
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer
from app.adapters.sandbox.docker_runner import get_docker_runner
from app.config import settings

logger = logging.getLogger(__name__)

_VBA_SUSPICIOUS = [
    "Shell", "WScript.Shell", "CreateObject", "Environ",
    "PowerShell", "cmd.exe", "AutoOpen", "Document_Open",
    "Auto_Open", "Workbook_Open", "URLDownloadToFile",
    "XMLHTTP", "ADODB.Stream", "Msxml2", "WinHttp",
]


class OfficeAnalyzer(BaseAnalyzer):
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
            image=settings.ANALYZER_IMAGE_OFFICE,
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
                result.yara_matches = data.get("yara_matches", [])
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
                result.error = f"Cannot read office file: {exc}"
                return result

        if data is None:
            result.error = "No office document data provided"
            return result

        score = 0.0
        reasons = []
        details: Dict[str, Any] = {}

        # Check OLE2 (legacy .doc/.xls)
        if data[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
            details["format"] = "OLE2"
            # Scan for VBA indicators
            suspicious_found = []
            for keyword in _VBA_SUSPICIOUS:
                if keyword.encode() in data or keyword.lower().encode() in data:
                    suspicious_found.append(keyword)

            if suspicious_found:
                score += min(len(suspicious_found) * 10, 60)
                reasons.append(f"Suspicious VBA keywords: {suspicious_found}")
                result.signatures_matched.extend([f"vba_suspicious:{k}" for k in suspicious_found])

            if b"VBA" in data or b"_VBA_PROJECT" in data:
                details["has_vba"] = True
                score += 20
                reasons.append("Contains VBA macros")
            else:
                details["has_vba"] = False

        # Check OOXML (ZIP-based .docx/.xlsx)
        elif data[:4] in (b"PK\x03\x04", b"PK\x05\x06"):
            details["format"] = "OOXML"
            try:
                import io
                with zipfile.ZipFile(io.BytesIO(data), "r") as zf:
                    names = zf.namelist()
                    details["entry_count"] = len(names)

                    # Check for macros
                    has_macros = any("vbaProject" in n for n in names)
                    details["has_macros"] = has_macros
                    if has_macros:
                        score += 25
                        reasons.append("Contains VBA macros (vbaProject.bin)")

                    # Check for embedded OLE objects
                    ole_objects = [n for n in names if "oleObject" in n or "embeddings" in n.lower()]
                    if ole_objects:
                        score += 15
                        reasons.append(f"Embedded OLE objects: {len(ole_objects)}")
                        details["ole_objects"] = ole_objects

                    # Check for external relationships
                    for rel_name in [n for n in names if n.endswith(".rels")]:
                        try:
                            rel_content = zf.read(rel_name).decode("utf-8", errors="replace")
                            if "External" in rel_content or "http" in rel_content.lower():
                                score += 15
                                reasons.append("External relationships detected")
                                result.signatures_matched.append("external_relationship")
                                break
                        except Exception:
                            pass

            except zipfile.BadZipFile:
                result.error = "Invalid ZIP/OOXML structure"
                return result
        else:
            details["format"] = "unknown"

        result.threat_score = min(score, 100.0)
        result.verdict_reason = "; ".join(reasons) if reasons else "No obvious threats in office document"
        result.type_specific = details

        return result
