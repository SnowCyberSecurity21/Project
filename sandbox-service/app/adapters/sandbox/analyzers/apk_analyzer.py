"""APK analyzer -- inspects Android packages for permissions, components, and suspicious patterns."""

from __future__ import annotations

import json
import logging
import zipfile
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer
from app.adapters.sandbox.docker_runner import get_docker_runner
from app.config import settings

logger = logging.getLogger(__name__)

# Dangerous permissions that raise threat score
_DANGEROUS_PERMISSIONS = {
    "android.permission.SEND_SMS",
    "android.permission.READ_SMS",
    "android.permission.RECEIVE_SMS",
    "android.permission.READ_CONTACTS",
    "android.permission.READ_CALL_LOG",
    "android.permission.RECORD_AUDIO",
    "android.permission.CAMERA",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.READ_PHONE_STATE",
    "android.permission.CALL_PHONE",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.INSTALL_PACKAGES",
    "android.permission.REQUEST_INSTALL_PACKAGES",
    "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.BIND_ACCESSIBILITY_SERVICE",
    "android.permission.BIND_DEVICE_ADMIN",
}


class APKAnalyzer(BaseAnalyzer):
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
            image=settings.ANALYZER_IMAGE_APK,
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
                result.type_specific = data.get("apk_details", {})
                result.signatures_matched = data.get("signatures_matched", [])
                result.yara_matches = data.get("yara_matches", [])
            except json.JSONDecodeError:
                result.error = "Failed to parse container output"
        return result

    async def _analyze_local(self, job_id: str, input_path: str | None, input_data: bytes | None, options: dict) -> AnalyzerResult:
        """Static analysis fallback without Docker."""
        result = AnalyzerResult()

        try:
            import io

            if input_path:
                zf = zipfile.ZipFile(input_path, "r")
            elif input_data:
                zf = zipfile.ZipFile(io.BytesIO(input_data), "r")
            else:
                result.error = "No APK data provided"
                return result

            with zf:
                names = set(zf.namelist())

                # Check if it's a valid APK
                has_manifest = "AndroidManifest.xml" in names
                has_dex = any(n.endswith(".dex") for n in names)

                apk_details: Dict[str, Any] = {
                    "has_manifest": has_manifest,
                    "has_dex": has_dex,
                    "file_count": len(names),
                    "dex_files": [n for n in names if n.endswith(".dex")],
                    "native_libs": [n for n in names if n.startswith("lib/") and n.endswith(".so")],
                }

                # Try to extract permissions from binary XML (basic heuristic)
                permissions_found: list[dict] = []
                dangerous_count = 0

                # Without aapt/androguard, we do basic string scanning of the manifest
                if has_manifest:
                    try:
                        manifest_bytes = zf.read("AndroidManifest.xml")
                        # Binary XML -- look for permission strings
                        for perm in _DANGEROUS_PERMISSIONS:
                            perm_short = perm.split(".")[-1]
                            if perm_short.encode() in manifest_bytes:
                                permissions_found.append({
                                    "name": perm,
                                    "dangerous": True,
                                })
                                dangerous_count += 1
                    except Exception:
                        pass

                apk_details["permissions"] = permissions_found

                # Scoring
                score = 0.0
                reasons = []

                if dangerous_count >= 5:
                    score += 30.0
                    reasons.append(f"{dangerous_count} dangerous permissions")
                elif dangerous_count >= 2:
                    score += 15.0
                    reasons.append(f"{dangerous_count} dangerous permissions")

                # Check for suspicious native libraries
                native_libs = apk_details["native_libs"]
                if native_libs:
                    score += 5.0
                    reasons.append(f"{len(native_libs)} native libraries")

                # Check for multiple DEX files (potential multidex obfuscation)
                dex_count = len(apk_details["dex_files"])
                if dex_count > 3:
                    score += 10.0
                    reasons.append(f"{dex_count} DEX files (possible obfuscation)")

                # Check for suspicious file names
                suspicious_names = [n for n in names if any(s in n.lower() for s in ["encrypt", "payload", "exploit", "root", "inject"])]
                if suspicious_names:
                    score += 20.0
                    reasons.append(f"Suspicious file names: {suspicious_names[:5]}")
                    result.signatures_matched.extend([f"suspicious_filename:{n}" for n in suspicious_names[:5]])

                result.threat_score = min(score, 100.0)
                result.verdict_reason = "; ".join(reasons) if reasons else "No obvious threats in static analysis"
                result.type_specific = apk_details

        except Exception as exc:
            result.error = f"APK analysis failed: {exc}"
            logger.error("APK analysis error for job %s: %s", job_id, exc)

        return result
