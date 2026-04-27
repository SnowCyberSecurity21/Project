"""ELF (Linux executable) analyzer."""

from __future__ import annotations

import logging
import struct
from typing import Any, Dict

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer

logger = logging.getLogger(__name__)


class ELFAnalyzer(BaseAnalyzer):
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
                result.error = f"Cannot read ELF file: {exc}"
                return result

        if data is None or len(data) < 64:
            result.error = "No or insufficient ELF data provided"
            return result

        if data[:4] != b"\x7fELF":
            result.error = "Not a valid ELF file"
            return result

        elf_details: Dict[str, Any] = {}

        try:
            # Parse ELF header basics
            ei_class = data[4]  # 1=32bit, 2=64bit
            ei_data = data[5]   # 1=LE, 2=BE
            elf_details["class"] = "ELF64" if ei_class == 2 else "ELF32"
            elf_details["endian"] = "little" if ei_data == 1 else "big"

            fmt = "<" if ei_data == 1 else ">"

            if ei_class == 2:
                # 64-bit header
                e_type = struct.unpack(f"{fmt}H", data[16:18])[0]
                e_machine = struct.unpack(f"{fmt}H", data[18:20])[0]
            else:
                e_type = struct.unpack(f"{fmt}H", data[16:18])[0]
                e_machine = struct.unpack(f"{fmt}H", data[18:20])[0]

            type_map = {0: "ET_NONE", 1: "ET_REL", 2: "ET_EXEC", 3: "ET_DYN", 4: "ET_CORE"}
            elf_details["type"] = type_map.get(e_type, f"UNKNOWN({e_type})")
            elf_details["size"] = len(data)

            # String scanning for suspicious patterns
            score = 0.0
            reasons = []
            suspicious = []

            text_segment = data[:min(len(data), 65536)]
            suspicious_strings = [
                b"/bin/sh", b"/bin/bash", b"socket", b"connect",
                b"exec", b"system", b"popen", b"fork",
                b"/etc/passwd", b"/etc/shadow", b"ptrace",
                b"LD_PRELOAD", b"dlopen",
            ]

            for s in suspicious_strings:
                if s in text_segment:
                    suspicious.append(s.decode())

            if suspicious:
                score += min(len(suspicious) * 5, 40)
                reasons.append(f"Suspicious strings: {suspicious[:10]}")
                result.signatures_matched.extend([f"suspicious_string:{s}" for s in suspicious[:10]])

            # Check if stripped
            if b".symtab" not in data:
                elf_details["stripped"] = True
                score += 5
                reasons.append("Binary is stripped")
            else:
                elf_details["stripped"] = False

            result.threat_score = min(score, 100.0)
            result.verdict_reason = "; ".join(reasons) if reasons else "No obvious threats in ELF analysis"
            result.type_specific = elf_details

        except Exception as exc:
            result.error = f"ELF analysis failed: {exc}"
            logger.error("ELF analysis error for job %s: %s", job_id, exc)

        return result
