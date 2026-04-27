"""Generic analyzer -- fallback for unrecognized or unsupported file types.

Performs basic entropy analysis, YARA scanning, and string extraction.
"""

from __future__ import annotations

import logging
import math
import re
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer

logger = logging.getLogger(__name__)


class GenericAnalyzer(BaseAnalyzer):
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
                result.error = f"Cannot read file: {exc}"
                return result

        if data is None:
            result.error = "No data provided"
            return result

        details: Dict[str, Any] = {"size": len(data)}
        score = 0.0
        reasons = []

        # Entropy analysis
        entropy = _calculate_entropy(data)
        details["entropy"] = round(entropy, 3)
        if entropy > 7.5:
            score += 15
            reasons.append(f"High entropy ({entropy:.2f}) -- possibly encrypted/compressed")

        # String extraction
        strings = _extract_strings(data, min_length=6)
        details["string_count"] = len(strings)

        # Look for suspicious strings
        suspicious_patterns = [
            (r"https?://\d+\.\d+\.\d+\.\d+", "IP-based URL"),
            (r"cmd\.exe|powershell|/bin/sh|/bin/bash", "Shell reference"),
            (r"password|passwd|credential", "Credential reference"),
            (r"HKEY_|RegSetValue|RegCreateKey", "Registry manipulation"),
            (r"bitcoin|monero|wallet|ransom", "Cryptocurrency/ransom reference"),
        ]

        for pattern, desc in suspicious_patterns:
            matches = [s for s in strings if re.search(pattern, s, re.IGNORECASE)]
            if matches:
                score += 10
                reasons.append(f"{desc}: {matches[:3]}")
                result.signatures_matched.append(f"string_pattern:{desc}")

        # YARA scanning (if yara-python is available)
        yara_matches = await _scan_yara(data)
        if yara_matches:
            result.yara_matches = yara_matches
            score += len(yara_matches) * 15
            reasons.append(f"{len(yara_matches)} YARA rule matches")

        result.threat_score = min(score, 100.0)
        result.verdict_reason = "; ".join(reasons) if reasons else "No threats detected in generic analysis"
        result.type_specific = details

        return result


def _calculate_entropy(data: bytes) -> float:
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


def _extract_strings(data: bytes, min_length: int = 4) -> list[str]:
    """Extract ASCII and UTF-16 strings from binary data."""
    # ASCII strings
    ascii_strings = re.findall(
        rb"[\x20-\x7e]{%d,}" % min_length, data[:65536]
    )
    result = [s.decode("ascii") for s in ascii_strings]

    # UTF-16 LE strings
    utf16_strings = re.findall(
        rb"(?:[\x20-\x7e]\x00){%d,}" % min_length, data[:65536]
    )
    result.extend(s.decode("utf-16-le", errors="replace") for s in utf16_strings)

    return result[:200]  # Cap at 200


async def _scan_yara(data: bytes) -> list[Dict[str, Any]]:
    """Scan with YARA rules if available."""
    try:
        import yara  # type: ignore[import-untyped]
    except ImportError:
        return []

    import os
    rules_dir = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "yara_rules")
    rules_dir = os.path.abspath(rules_dir)

    if not os.path.isdir(rules_dir):
        return []

    matches = []
    for fname in os.listdir(rules_dir):
        if not fname.endswith(".yar") and not fname.endswith(".yara"):
            continue
        try:
            rules = yara.compile(filepath=os.path.join(rules_dir, fname))
            for m in rules.match(data=data):
                matches.append({
                    "rule": m.rule,
                    "namespace": m.namespace,
                    "tags": list(m.tags),
                    "meta": dict(m.meta),
                    "strings": [str(s) for s in (m.strings or [])[:10]],
                })
        except Exception as exc:
            logger.debug("YARA scan error for %s: %s", fname, exc)

    return matches
