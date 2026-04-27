"""Archive analyzer -- inspects ZIP/RAR/7Z contents for suspicious files."""

from __future__ import annotations

import io
import logging
import zipfile
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer

logger = logging.getLogger(__name__)

_SUSPICIOUS_EXTENSIONS = {
    ".exe", ".dll", ".scr", ".bat", ".cmd", ".ps1", ".vbs", ".js",
    ".hta", ".wsf", ".com", ".pif", ".msi", ".jar", ".lnk",
}


class ArchiveAnalyzer(BaseAnalyzer):
    async def analyze(
        self,
        job_id: str,
        input_path: str | None = None,
        input_url: str | None = None,
        input_data: bytes | None = None,
        options: Dict[str, Any] | None = None,
    ) -> AnalyzerResult:
        result = AnalyzerResult()

        data = input_data
        if data is None and input_path:
            try:
                with open(input_path, "rb") as f:
                    data = f.read()
            except Exception as exc:
                result.error = f"Cannot read archive: {exc}"
                return result

        if data is None:
            result.error = "No archive data provided"
            return result

        # Determine archive type
        if data[:4] in (b"PK\x03\x04", b"PK\x05\x06"):
            return await self._analyze_zip(data, result)
        elif data[:7] == b"Rar!\x1a\x07\x00" or data[:7] == b"Rar!\x1a\x07\x01":
            return self._stub_rar(data, result)
        elif data[:6] == b"7z\xbc\xaf\x27\x1c":
            return self._stub_7z(data, result)

        result.error = "Unrecognized archive format"
        return result

    async def _analyze_zip(self, data: bytes, result: AnalyzerResult) -> AnalyzerResult:
        details: Dict[str, Any] = {"format": "ZIP"}
        score = 0.0
        reasons = []

        try:
            with zipfile.ZipFile(io.BytesIO(data), "r") as zf:
                entries = zf.namelist()
                details["entry_count"] = len(entries)
                details["entries"] = entries[:50]

                # Check for password protection
                for info in zf.infolist():
                    if info.flag_bits & 0x1:
                        details["password_protected"] = True
                        score += 15
                        reasons.append("Password-protected archive")
                        break

                # Check for suspicious files
                suspicious = []
                for name in entries:
                    ext = ("." + name.rsplit(".", 1)[-1]).lower() if "." in name else ""
                    if ext in _SUSPICIOUS_EXTENSIONS:
                        suspicious.append(name)

                if suspicious:
                    score += min(len(suspicious) * 10, 40)
                    reasons.append(f"Contains {len(suspicious)} executable files: {suspicious[:5]}")
                    result.signatures_matched.extend([f"archive_executable:{n}" for n in suspicious[:5]])
                    details["suspicious_entries"] = suspicious

                # Check for double extensions (e.g., document.pdf.exe)
                double_ext = [n for n in entries if n.count(".") >= 2 and
                              ("." + n.rsplit(".", 1)[-1]).lower() in _SUSPICIOUS_EXTENSIONS]
                if double_ext:
                    score += 20
                    reasons.append(f"Double extensions detected: {double_ext[:5]}")
                    result.signatures_matched.append("double_extension")

                # Check for very deep nesting
                deep = [n for n in entries if n.count("/") > 10]
                if deep:
                    score += 10
                    reasons.append("Deeply nested directory structure")

                # Check total uncompressed size (zip bomb indicator)
                total_uncompressed = sum(info.file_size for info in zf.infolist())
                total_compressed = sum(info.compress_size for info in zf.infolist())
                if total_compressed > 0:
                    ratio = total_uncompressed / total_compressed
                    details["compression_ratio"] = round(ratio, 2)
                    if ratio > 100:
                        score += 30
                        reasons.append(f"Extreme compression ratio ({ratio:.0f}x) -- possible zip bomb")
                        result.signatures_matched.append("zip_bomb_indicator")

        except zipfile.BadZipFile:
            result.error = "Invalid ZIP file"
            return result
        except Exception as exc:
            result.error = f"ZIP analysis failed: {exc}"
            return result

        result.threat_score = min(score, 100.0)
        result.verdict_reason = "; ".join(reasons) if reasons else "No obvious threats in archive"
        result.type_specific = details
        return result

    def _stub_rar(self, data: bytes, result: AnalyzerResult) -> AnalyzerResult:
        # TODO: implement RAR analysis (requires rarfile or unrar)
        result.type_specific = {"format": "RAR", "size": len(data)}
        result.verdict_reason = "RAR analysis requires additional tooling (stub)"
        return result

    def _stub_7z(self, data: bytes, result: AnalyzerResult) -> AnalyzerResult:
        # TODO: implement 7z analysis (requires py7zr)
        result.type_specific = {"format": "7Z", "size": len(data)}
        result.verdict_reason = "7Z analysis requires additional tooling (stub)"
        return result
