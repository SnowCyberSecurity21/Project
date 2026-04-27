"""PE (Windows executable) analyzer."""

from __future__ import annotations

import json
import logging
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer
from app.adapters.sandbox.docker_runner import get_docker_runner
from app.config import settings

logger = logging.getLogger(__name__)

# Suspicious import functions
_SUSPICIOUS_IMPORTS = {
    "VirtualAlloc", "VirtualProtect", "WriteProcessMemory",
    "CreateRemoteThread", "NtUnmapViewOfSection", "IsDebuggerPresent",
    "GetProcAddress", "LoadLibraryA", "LoadLibraryW",
    "URLDownloadToFile", "InternetOpenA", "InternetOpenUrlA",
    "ShellExecuteA", "WinExec", "CreateProcessA",
    "RegSetValueExA", "RegCreateKeyExA",
    "CryptEncrypt", "CryptDecrypt",
}


class PEAnalyzer(BaseAnalyzer):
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
            image=settings.ANALYZER_IMAGE_PE,
            input_path_host=input_path,
            environment={"JOB_ID": job_id},
            timeout=options.get("timeout", 180),
        )
        result = AnalyzerResult(raw_logs=container_result.stdout)
        if "result.json" in container_result.output_files:
            try:
                data = json.loads(container_result.output_files["result.json"])
                result.threat_score = data.get("threat_score", 0.0)
                result.verdict_reason = data.get("verdict_reason")
                result.type_specific = data.get("pe_details", {})
                result.signatures_matched = data.get("signatures_matched", [])
                result.yara_matches = data.get("yara_matches", [])
            except json.JSONDecodeError:
                result.error = "Failed to parse container output"
        return result

    async def _analyze_local(self, job_id: str, input_path: str | None, input_data: bytes | None, options: dict) -> AnalyzerResult:
        """Static PE analysis using pefile if available, otherwise header heuristics."""
        result = AnalyzerResult()

        data = input_data
        if data is None and input_path:
            try:
                with open(input_path, "rb") as f:
                    data = f.read()
            except Exception as exc:
                result.error = f"Cannot read PE file: {exc}"
                return result

        if data is None:
            result.error = "No PE data provided"
            return result

        pe_details: Dict[str, Any] = {}

        try:
            import pefile  # type: ignore[import-untyped]

            pe = pefile.PE(data=data)

            pe_details["imphash"] = pe.get_imphash()
            pe_details["is_dll"] = pe.is_dll()
            pe_details["is_exe"] = pe.is_exe()
            pe_details["compilation_timestamp"] = pe.FILE_HEADER.TimeDateStamp

            # Sections
            sections = []
            for section in pe.sections:
                name = section.Name.decode("utf-8", errors="replace").strip("\x00")
                sections.append({
                    "name": name,
                    "virtual_size": section.Misc_VirtualSize,
                    "raw_size": section.SizeOfRawData,
                    "entropy": round(section.get_entropy(), 2),
                })
            pe_details["sections"] = sections

            # Imports
            suspicious_found = []
            imports = []
            if hasattr(pe, "DIRECTORY_ENTRY_IMPORT"):
                for entry in pe.DIRECTORY_ENTRY_IMPORT:
                    dll_name = entry.dll.decode("utf-8", errors="replace")
                    funcs = []
                    for imp in entry.imports:
                        fname = imp.name.decode("utf-8", errors="replace") if imp.name else str(imp.ordinal)
                        funcs.append(fname)
                        if fname in _SUSPICIOUS_IMPORTS:
                            suspicious_found.append(f"{dll_name}:{fname}")
                    imports.append({"dll": dll_name, "functions": funcs})
            pe_details["imports"] = imports

            # Packing detection (high entropy sections)
            high_entropy = [s for s in sections if s["entropy"] > 7.0]
            pe_details["is_packed"] = len(high_entropy) > 0

            # Scoring
            score = 0.0
            reasons = []

            if suspicious_found:
                score += min(len(suspicious_found) * 5, 40)
                reasons.append(f"{len(suspicious_found)} suspicious imports: {suspicious_found[:5]}")
                result.signatures_matched.extend([f"suspicious_import:{s}" for s in suspicious_found[:10]])

            if pe_details["is_packed"]:
                score += 20
                reasons.append("High entropy sections (possibly packed)")
                result.signatures_matched.append("packed_binary")

            # Check for unusual section names
            unusual = [s["name"] for s in sections if s["name"] not in (".text", ".rdata", ".data", ".rsrc", ".reloc", ".pdata", ".idata", ".edata")]
            if unusual:
                score += 10
                reasons.append(f"Unusual sections: {unusual}")

            result.threat_score = min(score, 100.0)
            result.verdict_reason = "; ".join(reasons) if reasons else "No obvious threats in static PE analysis"
            result.type_specific = pe_details

            pe.close()

        except ImportError:
            # pefile not installed -- basic header analysis
            logger.info("pefile not installed, performing basic PE header analysis")
            if data[:2] == b"MZ":
                pe_details["magic"] = "MZ"
                pe_details["size"] = len(data)
                # Check for high entropy (rough packing indicator)
                import math
                entropy = _calculate_entropy(data[:4096])
                pe_details["header_entropy"] = round(entropy, 2)
                pe_details["is_packed"] = entropy > 7.0

                score = 5.0 if entropy > 7.0 else 0.0
                result.threat_score = score
                result.verdict_reason = "Basic PE analysis (install pefile for detailed analysis)"
                result.type_specific = pe_details
            else:
                result.error = "Not a valid PE file"

        except Exception as exc:
            result.error = f"PE analysis failed: {exc}"
            logger.error("PE analysis error for job %s: %s", job_id, exc)

        return result


def _calculate_entropy(data: bytes) -> float:
    import math
    if not data:
        return 0.0
    freq = [0] * 256
    for b in data:
        freq[b] += 1
    length = len(data)
    entropy = 0.0
    for count in freq:
        if count:
            p = count / length
            entropy -= p * math.log2(p)
    return entropy
