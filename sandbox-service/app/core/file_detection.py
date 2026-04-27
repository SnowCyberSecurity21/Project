"""File type detection chain.

Reads the first 4096 bytes and applies a cascade of checks:
1. Magic-byte signatures (PE, ELF, Mach-O, PDF, ZIP/APK/Office, RAR, 7z)
2. ZIP container inspection (APK vs Office vs plain ZIP)
3. python-magic (libmagic) for MIME type
4. Script shebang / content heuristics
5. Extension fallback

Returns (ArtifactKind, confidence: float 0-1).
"""

from __future__ import annotations

import io
import os
import zipfile
from typing import Tuple

from app.domain.enums import ArtifactKind

# ── Magic byte signatures ────────────────────────────────────────────────────

_MAGIC_SIGS: list[Tuple[bytes, ArtifactKind]] = [
    (b"MZ", ArtifactKind.PE_EXE),
    (b"\x7fELF", ArtifactKind.ELF),
    (b"\xfe\xed\xfa\xce", ArtifactKind.MACHO),  # Mach-O 32
    (b"\xfe\xed\xfa\xcf", ArtifactKind.MACHO),  # Mach-O 64
    (b"\xce\xfa\xed\xfe", ArtifactKind.MACHO),  # Mach-O 32 reversed
    (b"\xcf\xfa\xed\xfe", ArtifactKind.MACHO),  # Mach-O 64 reversed
    (b"%PDF", ArtifactKind.PDF),
    (b"Rar!\x1a\x07", ArtifactKind.ARCHIVE_RAR),
    (b"7z\xbc\xaf\x27\x1c", ArtifactKind.ARCHIVE_7Z),
]

# Office Open XML content-type markers
_OOXML_MARKERS = {
    b"word/": ArtifactKind.OFFICE_DOC,
    b"xl/": ArtifactKind.OFFICE_DOC,
    b"ppt/": ArtifactKind.OFFICE_DOC,
}

# Script shebangs
_SHEBANG_MAP: dict[str, ArtifactKind] = {
    "python": ArtifactKind.SCRIPT_PYTHON,
    "python3": ArtifactKind.SCRIPT_PYTHON,
    "bash": ArtifactKind.SCRIPT_BASH,
    "sh": ArtifactKind.SCRIPT_BASH,
    "zsh": ArtifactKind.SCRIPT_BASH,
    "node": ArtifactKind.SCRIPT_JS,
}

# Extension map
_EXT_MAP: dict[str, ArtifactKind] = {
    ".exe": ArtifactKind.PE_EXE,
    ".dll": ArtifactKind.PE_EXE,
    ".apk": ArtifactKind.APK,
    ".pdf": ArtifactKind.PDF,
    ".doc": ArtifactKind.OFFICE_DOC,
    ".docx": ArtifactKind.OFFICE_DOC,
    ".xls": ArtifactKind.OFFICE_DOC,
    ".xlsx": ArtifactKind.OFFICE_DOC,
    ".ppt": ArtifactKind.OFFICE_DOC,
    ".pptx": ArtifactKind.OFFICE_DOC,
    ".ps1": ArtifactKind.SCRIPT_PS1,
    ".js": ArtifactKind.SCRIPT_JS,
    ".vbs": ArtifactKind.SCRIPT_VBS,
    ".py": ArtifactKind.SCRIPT_PYTHON,
    ".sh": ArtifactKind.SCRIPT_BASH,
    ".zip": ArtifactKind.ARCHIVE_ZIP,
    ".rar": ArtifactKind.ARCHIVE_RAR,
    ".7z": ArtifactKind.ARCHIVE_7Z,
    ".png": ArtifactKind.IMAGE,
    ".jpg": ArtifactKind.IMAGE,
    ".jpeg": ArtifactKind.IMAGE,
    ".gif": ArtifactKind.IMAGE,
    ".bmp": ArtifactKind.IMAGE,
}


def _check_magic_bytes(header: bytes) -> Tuple[ArtifactKind | None, float]:
    for sig, kind in _MAGIC_SIGS:
        if header[: len(sig)] == sig:
            return kind, 0.95
    return None, 0.0


def _check_zip_container(header: bytes, file_path: str | None) -> Tuple[ArtifactKind | None, float]:
    """Inspect ZIP contents to differentiate APK / Office / plain ZIP."""
    if header[:4] not in (b"PK\x03\x04", b"PK\x05\x06"):
        return None, 0.0

    if file_path and os.path.isfile(file_path):
        try:
            with zipfile.ZipFile(file_path, "r") as zf:
                names = zf.namelist()
                name_set = set(names)

                # APK detection
                if "AndroidManifest.xml" in name_set or "classes.dex" in name_set:
                    return ArtifactKind.APK, 0.95

                # OOXML detection
                for marker in _OOXML_MARKERS:
                    for n in names:
                        if n.encode().startswith(marker):
                            return ArtifactKind.OFFICE_DOC, 0.90
        except zipfile.BadZipFile:
            pass

    return ArtifactKind.ARCHIVE_ZIP, 0.60


def _check_ole(header: bytes) -> Tuple[ArtifactKind | None, float]:
    """Legacy OLE2 compound file (old .doc/.xls/.ppt)."""
    if header[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        return ArtifactKind.OFFICE_DOC, 0.90
    return None, 0.0


def _check_shebang(header: bytes) -> Tuple[ArtifactKind | None, float]:
    if not header.startswith(b"#!"):
        return None, 0.0
    try:
        first_line = header.split(b"\n", 1)[0].decode("utf-8", errors="replace").lower()
    except Exception:
        return None, 0.0
    for key, kind in _SHEBANG_MAP.items():
        if key in first_line:
            return kind, 0.85
    return ArtifactKind.SCRIPT_BASH, 0.50


def _check_script_content(header: bytes) -> Tuple[ArtifactKind | None, float]:
    """Heuristic: check for textual script patterns."""
    try:
        text = header[:2048].decode("utf-8", errors="strict")
    except UnicodeDecodeError:
        return None, 0.0

    lower = text.lower()
    if "function " in lower and ("{" in lower or "var " in lower or "const " in lower):
        return ArtifactKind.SCRIPT_JS, 0.50
    if "import " in lower and ("def " in lower or "class " in lower):
        return ArtifactKind.SCRIPT_PYTHON, 0.50
    if "param(" in lower or "cmdlet" in lower or "$psscriptroot" in lower:
        return ArtifactKind.SCRIPT_PS1, 0.50
    if "wscript" in lower or "createobject" in lower:
        return ArtifactKind.SCRIPT_VBS, 0.50
    return None, 0.0


def _check_libmagic(file_path: str | None, header: bytes) -> Tuple[ArtifactKind | None, float]:
    """Use python-magic if available."""
    try:
        import magic  # type: ignore[import-untyped]
    except ImportError:
        return None, 0.0

    try:
        if file_path and os.path.isfile(file_path):
            mime = magic.from_file(file_path, mime=True)
        else:
            mime = magic.from_buffer(header, mime=True)
    except Exception:
        return None, 0.0

    mime_map: dict[str, ArtifactKind] = {
        "application/x-dosexec": ArtifactKind.PE_EXE,
        "application/x-executable": ArtifactKind.ELF,
        "application/x-mach-binary": ArtifactKind.MACHO,
        "application/pdf": ArtifactKind.PDF,
        "application/zip": ArtifactKind.ARCHIVE_ZIP,
        "application/x-rar-compressed": ArtifactKind.ARCHIVE_RAR,
        "application/x-7z-compressed": ArtifactKind.ARCHIVE_7Z,
        "application/vnd.android.package-archive": ArtifactKind.APK,
        "application/msword": ArtifactKind.OFFICE_DOC,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ArtifactKind.OFFICE_DOC,
        "application/vnd.ms-excel": ArtifactKind.OFFICE_DOC,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ArtifactKind.OFFICE_DOC,
        "application/vnd.ms-powerpoint": ArtifactKind.OFFICE_DOC,
        "application/vnd.openxmlformats-officedocument.presentationml.presentation": ArtifactKind.OFFICE_DOC,
        "image/png": ArtifactKind.IMAGE,
        "image/jpeg": ArtifactKind.IMAGE,
        "image/gif": ArtifactKind.IMAGE,
    }

    kind = mime_map.get(mime or "")
    if kind:
        return kind, 0.80
    return None, 0.0


def _check_extension(file_name: str | None) -> Tuple[ArtifactKind | None, float]:
    if not file_name:
        return None, 0.0
    _, ext = os.path.splitext(file_name.lower())
    kind = _EXT_MAP.get(ext)
    if kind:
        return kind, 0.40
    return None, 0.0


def detect_file_type(
    file_path: str | None = None,
    file_name: str | None = None,
    content: bytes | None = None,
) -> Tuple[ArtifactKind, float]:
    """Run the full detection chain. Returns (ArtifactKind, confidence 0..1).

    Provide at least one of ``file_path`` or ``content``.
    """
    header = b""
    if content is not None:
        header = content[:4096]
    elif file_path and os.path.isfile(file_path):
        with open(file_path, "rb") as f:
            header = f.read(4096)

    if not header:
        # No data at all -- fall back to extension
        kind, conf = _check_extension(file_name)
        return (kind or ArtifactKind.UNKNOWN_BINARY, conf or 0.1)

    best_kind: ArtifactKind = ArtifactKind.UNKNOWN_BINARY
    best_conf: float = 0.0

    checks = [
        _check_magic_bytes(header),
        _check_ole(header),
        _check_zip_container(header, file_path),
        _check_shebang(header),
        _check_script_content(header),
        _check_libmagic(file_path, header),
        _check_extension(file_name),
    ]

    for kind, conf in checks:
        if kind is not None and conf > best_conf:
            best_kind = kind
            best_conf = conf

    return best_kind, best_conf


def detect_polyglot(header: bytes) -> list[ArtifactKind]:
    """Detect if a file matches multiple type signatures (potential polyglot)."""
    matches: list[ArtifactKind] = []
    for sig, kind in _MAGIC_SIGS:
        if header[: len(sig)] == sig:
            matches.append(kind)
    if header[:4] in (b"PK\x03\x04", b"PK\x05\x06"):
        matches.append(ArtifactKind.ARCHIVE_ZIP)
    if header[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        matches.append(ArtifactKind.OFFICE_DOC)
    return matches
