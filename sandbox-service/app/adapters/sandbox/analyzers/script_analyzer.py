"""Script analyzer for PS1, JS, VBS, Python, Bash scripts."""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Tuple

from app.adapters.sandbox.analyzers.base import AnalyzerResult, BaseAnalyzer

logger = logging.getLogger(__name__)

# Pattern: (regex, description, score_weight)
_POWERSHELL_PATTERNS: List[Tuple[str, str, float]] = [
    (r"Invoke-Expression|IEX\s", "Invoke-Expression (code execution)", 20),
    (r"Net\.WebClient|Invoke-WebRequest|wget|curl", "Network download", 15),
    (r"DownloadFile|DownloadString", "File download", 15),
    (r"-enc\s|-EncodedCommand", "Encoded command", 25),
    (r"FromBase64String|ToBase64String", "Base64 encoding", 15),
    (r"Start-Process|Invoke-Item", "Process execution", 10),
    (r"Add-MpPreference\s+-ExclusionPath", "Defender exclusion", 25),
    (r"Set-MpPreference\s+-Disable", "Defender disable", 30),
    (r"New-Object\s+System\.Net", "Network object creation", 10),
    (r"Hidden|WindowStyle\s+Hidden", "Hidden window", 15),
]

_JAVASCRIPT_PATTERNS: List[Tuple[str, str, float]] = [
    (r"eval\s*\(", "eval() call", 15),
    (r"document\.write\s*\(", "document.write", 10),
    (r"unescape\s*\(", "unescape (possible obfuscation)", 15),
    (r"fromCharCode", "String.fromCharCode", 10),
    (r"ActiveXObject|WScript\.Shell", "ActiveX/WScript", 25),
    (r"new\s+Function\s*\(", "Dynamic function creation", 15),
    (r"\\x[0-9a-f]{2}", "Hex-encoded strings", 10),
    (r"atob\s*\(", "Base64 decode", 10),
]

_VBS_PATTERNS: List[Tuple[str, str, float]] = [
    (r"CreateObject\s*\(", "CreateObject", 15),
    (r"WScript\.Shell", "WScript.Shell", 20),
    (r"Shell\.Application", "Shell.Application", 20),
    (r"Scripting\.FileSystemObject", "FileSystemObject", 15),
    (r"ADODB\.Stream", "ADODB.Stream", 15),
    (r"Execute\s", "Execute statement", 20),
    (r"Powershell|cmd\.exe", "System command execution", 20),
]

_PYTHON_PATTERNS: List[Tuple[str, str, float]] = [
    (r"exec\s*\(|eval\s*\(", "Dynamic code execution", 15),
    (r"subprocess|os\.system|os\.popen", "System command execution", 15),
    (r"socket\.socket", "Raw socket", 10),
    (r"base64\.b64decode", "Base64 decode", 10),
    (r"__import__\s*\(", "Dynamic import", 10),
    (r"ctypes\.", "ctypes usage", 10),
    (r"requests\.get|urllib\.request", "HTTP request", 5),
]

_BASH_PATTERNS: List[Tuple[str, str, float]] = [
    (r"curl\s.*\|\s*(?:bash|sh)", "Pipe to shell", 25),
    (r"wget\s.*&&.*(?:bash|sh|chmod)", "Download and execute", 25),
    (r"base64\s+-d|base64\s+--decode", "Base64 decode", 15),
    (r"/dev/tcp/", "Bash TCP redirect", 25),
    (r"nc\s+-[el]|ncat\s", "Netcat usage", 20),
    (r"chmod\s+\+x", "Make executable", 10),
    (r"crontab|/etc/cron", "Cron manipulation", 15),
    (r"iptables|ufw", "Firewall manipulation", 15),
]


class ScriptAnalyzer(BaseAnalyzer):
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
                result.error = f"Cannot read script file: {exc}"
                return result

        if data is None:
            result.error = "No script data provided"
            return result

        try:
            text = data.decode("utf-8", errors="replace")
        except Exception:
            result.error = "Cannot decode script as text"
            return result

        # Determine script type
        script_type = options.get("script_type", "") if options else ""
        if not script_type:
            script_type = self._detect_script_type(text, input_path)

        patterns = self._get_patterns(script_type)

        score = 0.0
        reasons = []
        details: Dict[str, Any] = {
            "script_type": script_type,
            "line_count": text.count("\n") + 1,
            "size": len(data),
        }

        # Obfuscation indicators
        avg_line_length = len(text) / max(text.count("\n") + 1, 1)
        if avg_line_length > 500:
            score += 15
            reasons.append(f"Very long average line length ({avg_line_length:.0f} chars) -- possible obfuscation")

        # String entropy check (simplified)
        long_strings = re.findall(r'["\']([^"\']{100,})["\']', text)
        if long_strings:
            details["long_strings_count"] = len(long_strings)
            score += min(len(long_strings) * 5, 15)
            reasons.append(f"{len(long_strings)} very long strings (possible encoded payloads)")

        # Pattern matching
        for pattern, desc, weight in patterns:
            matches = re.findall(pattern, text, re.IGNORECASE)
            if matches:
                score += weight
                reasons.append(desc)
                result.signatures_matched.append(f"script_pattern:{desc}")

        result.threat_score = min(score, 100.0)
        result.verdict_reason = "; ".join(reasons) if reasons else "No suspicious patterns detected"
        result.type_specific = details

        return result

    def _detect_script_type(self, text: str, path: str | None) -> str:
        if path:
            ext = path.rsplit(".", 1)[-1].lower() if "." in path else ""
            ext_map = {"ps1": "powershell", "js": "javascript", "vbs": "vbscript", "py": "python", "sh": "bash"}
            if ext in ext_map:
                return ext_map[ext]

        first_line = text.split("\n", 1)[0].lower()
        if "powershell" in first_line or "pwsh" in first_line:
            return "powershell"
        if first_line.startswith("#!") and ("python" in first_line):
            return "python"
        if first_line.startswith("#!") and ("bash" in first_line or "sh" in first_line):
            return "bash"
        if "wscript" in text.lower()[:200] or "cscript" in text.lower()[:200]:
            return "vbscript"

        return "unknown"

    def _get_patterns(self, script_type: str) -> List[Tuple[str, str, float]]:
        mapping = {
            "powershell": _POWERSHELL_PATTERNS,
            "javascript": _JAVASCRIPT_PATTERNS,
            "vbscript": _VBS_PATTERNS,
            "python": _PYTHON_PATTERNS,
            "bash": _BASH_PATTERNS,
        }
        # If unknown, combine all patterns with reduced weights
        if script_type not in mapping:
            combined = []
            for pats in mapping.values():
                combined.extend([(p, d, w * 0.5) for p, d, w in pats])
            return combined
        return mapping[script_type]
