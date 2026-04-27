"""Abstract base class for all sandbox analyzers."""

from __future__ import annotations

import abc
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class AnalyzerResult:
    """Raw output produced by an analyzer before normalisation."""

    threat_score: float = 0.0  # 0-100
    verdict_reason: Optional[str] = None

    # Observations
    network_indicators: List[Dict[str, Any]] = field(default_factory=list)
    dropped_files: List[Dict[str, Any]] = field(default_factory=list)
    processes: List[Dict[str, Any]] = field(default_factory=list)
    screenshots: List[Dict[str, Any]] = field(default_factory=list)

    # Detection
    yara_matches: List[Dict[str, Any]] = field(default_factory=list)
    signatures_matched: List[str] = field(default_factory=list)

    # Type-specific extras
    type_specific: Dict[str, Any] = field(default_factory=dict)

    # Raw log output
    raw_logs: str = ""

    # Arbitrary extra data
    extra: Dict[str, Any] = field(default_factory=dict)

    # Error
    error: Optional[str] = None


class BaseAnalyzer(abc.ABC):
    """Every analyzer must implement ``analyze``."""

    @abc.abstractmethod
    async def analyze(
        self,
        job_id: str,
        input_path: str | None = None,
        input_url: str | None = None,
        input_data: bytes | None = None,
        options: Dict[str, Any] | None = None,
    ) -> AnalyzerResult:
        """Run analysis and return an AnalyzerResult.

        Exactly one of ``input_path``, ``input_url``, or ``input_data``
        will be provided depending on artifact type.
        """
        ...
