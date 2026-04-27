"""Domain enumerations for artifact types, job statuses, and threat levels."""

from enum import Enum


class ArtifactKind(str, Enum):
    URL = "URL"
    APK = "APK"
    PE_EXE = "PE_EXE"
    ELF = "ELF"
    MACHO = "MACHO"
    OFFICE_DOC = "OFFICE_DOC"
    PDF = "PDF"
    SCRIPT_PS1 = "SCRIPT_PS1"
    SCRIPT_JS = "SCRIPT_JS"
    SCRIPT_VBS = "SCRIPT_VBS"
    SCRIPT_PYTHON = "SCRIPT_PYTHON"
    SCRIPT_BASH = "SCRIPT_BASH"
    ARCHIVE_ZIP = "ARCHIVE_ZIP"
    ARCHIVE_RAR = "ARCHIVE_RAR"
    ARCHIVE_7Z = "ARCHIVE_7Z"
    IMAGE = "IMAGE"
    UNKNOWN_BINARY = "UNKNOWN_BINARY"


class JobStatus(str, Enum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    TIMEOUT = "TIMEOUT"
    CANCELLED = "CANCELLED"


class ThreatLevel(str, Enum):
    CLEAN = "CLEAN"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"
