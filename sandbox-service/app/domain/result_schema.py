"""Unified analysis result schema -- the JSON contract returned by GET /results/{job_id}."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.domain.enums import ArtifactKind, ThreatLevel


class FileMetadata(BaseModel):
    sha256: Optional[str] = None
    sha1: Optional[str] = None
    md5: Optional[str] = None
    ssdeep: Optional[str] = None
    file_size: Optional[int] = None
    file_name: Optional[str] = None
    mime_type: Optional[str] = None
    magic_description: Optional[str] = None


class NetworkIndicator(BaseModel):
    kind: str  # dns_query, http_request, tls_handshake, raw_tcp, raw_udp
    src: Optional[str] = None
    dst: Optional[str] = None
    dst_port: Optional[int] = None
    protocol: Optional[str] = None
    hostname: Optional[str] = None
    url: Optional[str] = None
    method: Optional[str] = None
    status_code: Optional[int] = None
    payload_preview: Optional[str] = None
    timestamp: Optional[datetime] = None


class DroppedFile(BaseModel):
    path: str
    sha256: Optional[str] = None
    size: Optional[int] = None
    mime_type: Optional[str] = None
    description: Optional[str] = None


class ProcessInfo(BaseModel):
    pid: Optional[int] = None
    name: Optional[str] = None
    cmd_line: Optional[str] = None
    parent_pid: Optional[int] = None
    children: List[int] = Field(default_factory=list)


class YaraMatch(BaseModel):
    rule: str
    namespace: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    meta: Dict[str, Any] = Field(default_factory=dict)
    strings: List[str] = Field(default_factory=list)


class IntelHit(BaseModel):
    source: str  # virustotal, urlhaus, threatfox, otx
    verdict: Optional[str] = None
    score: Optional[float] = None
    details: Dict[str, Any] = Field(default_factory=dict)
    link: Optional[str] = None
    cached: bool = False


class ScreenshotRef(BaseModel):
    url: Optional[str] = None
    timestamp: Optional[datetime] = None
    description: Optional[str] = None


class APKPermission(BaseModel):
    name: str
    protection_level: Optional[str] = None
    dangerous: bool = False


class APKComponent(BaseModel):
    kind: str  # activity, service, receiver, provider
    name: str
    exported: bool = False
    intent_filters: List[str] = Field(default_factory=list)


class APKDetails(BaseModel):
    package_name: Optional[str] = None
    version_name: Optional[str] = None
    version_code: Optional[int] = None
    min_sdk: Optional[int] = None
    target_sdk: Optional[int] = None
    permissions: List[APKPermission] = Field(default_factory=list)
    components: List[APKComponent] = Field(default_factory=list)
    signing_info: Dict[str, Any] = Field(default_factory=dict)


class PEDetails(BaseModel):
    imphash: Optional[str] = None
    compilation_timestamp: Optional[datetime] = None
    sections: List[Dict[str, Any]] = Field(default_factory=list)
    imports: List[Dict[str, Any]] = Field(default_factory=list)
    exports: List[str] = Field(default_factory=list)
    resources: List[Dict[str, Any]] = Field(default_factory=list)
    is_packed: Optional[bool] = None
    packer_name: Optional[str] = None
    is_signed: Optional[bool] = None
    signature_valid: Optional[bool] = None


class URLDetails(BaseModel):
    final_url: Optional[str] = None
    redirect_chain: List[str] = Field(default_factory=list)
    page_title: Optional[str] = None
    status_code: Optional[int] = None
    server_header: Optional[str] = None
    tls_certificate: Dict[str, Any] = Field(default_factory=dict)
    dom_snapshot_url: Optional[str] = None
    technologies: List[str] = Field(default_factory=list)


class AnalysisResult(BaseModel):
    """The unified result schema returned for every completed analysis job."""

    job_id: uuid.UUID
    artifact_kind: ArtifactKind
    threat_level: ThreatLevel = ThreatLevel.CLEAN
    score: float = Field(0.0, ge=0.0, le=100.0, description="0-100 threat score")
    verdict_reason: Optional[str] = None

    file_metadata: Optional[FileMetadata] = None

    # Sandbox observations
    network_indicators: List[NetworkIndicator] = Field(default_factory=list)
    dropped_files: List[DroppedFile] = Field(default_factory=list)
    processes: List[ProcessInfo] = Field(default_factory=list)
    screenshots: List[ScreenshotRef] = Field(default_factory=list)

    # Detection
    yara_matches: List[YaraMatch] = Field(default_factory=list)
    signatures_matched: List[str] = Field(default_factory=list)

    # Threat intel enrichment
    intel_hits: List[IntelHit] = Field(default_factory=list)

    # Type-specific details
    apk_details: Optional[APKDetails] = None
    pe_details: Optional[PEDetails] = None
    url_details: Optional[URLDetails] = None

    # Timing
    analysis_started_at: Optional[datetime] = None
    analysis_finished_at: Optional[datetime] = None
    duration_seconds: Optional[float] = None

    # Raw outputs
    raw_logs: Optional[str] = None
    extra: Dict[str, Any] = Field(default_factory=dict)
