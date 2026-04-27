"""Maps ArtifactKind to the appropriate analyzer class."""

from __future__ import annotations

from typing import Dict, Type

from app.adapters.sandbox.analyzers.base import BaseAnalyzer
from app.domain.enums import ArtifactKind


def _build_registry() -> Dict[ArtifactKind, Type[BaseAnalyzer]]:
    from app.adapters.sandbox.analyzers.apk_analyzer import APKAnalyzer
    from app.adapters.sandbox.analyzers.archive_analyzer import ArchiveAnalyzer
    from app.adapters.sandbox.analyzers.elf_analyzer import ELFAnalyzer
    from app.adapters.sandbox.analyzers.generic_analyzer import GenericAnalyzer
    from app.adapters.sandbox.analyzers.office_analyzer import OfficeAnalyzer
    from app.adapters.sandbox.analyzers.pdf_analyzer import PDFAnalyzer
    from app.adapters.sandbox.analyzers.pe_analyzer import PEAnalyzer
    from app.adapters.sandbox.analyzers.script_analyzer import ScriptAnalyzer
    from app.adapters.sandbox.analyzers.url_analyzer import URLAnalyzer

    return {
        ArtifactKind.URL: URLAnalyzer,
        ArtifactKind.APK: APKAnalyzer,
        ArtifactKind.PE_EXE: PEAnalyzer,
        ArtifactKind.ELF: ELFAnalyzer,
        ArtifactKind.MACHO: GenericAnalyzer,
        ArtifactKind.OFFICE_DOC: OfficeAnalyzer,
        ArtifactKind.PDF: PDFAnalyzer,
        ArtifactKind.SCRIPT_PS1: ScriptAnalyzer,
        ArtifactKind.SCRIPT_JS: ScriptAnalyzer,
        ArtifactKind.SCRIPT_VBS: ScriptAnalyzer,
        ArtifactKind.SCRIPT_PYTHON: ScriptAnalyzer,
        ArtifactKind.SCRIPT_BASH: ScriptAnalyzer,
        ArtifactKind.ARCHIVE_ZIP: ArchiveAnalyzer,
        ArtifactKind.ARCHIVE_RAR: ArchiveAnalyzer,
        ArtifactKind.ARCHIVE_7Z: ArchiveAnalyzer,
        ArtifactKind.IMAGE: GenericAnalyzer,
        ArtifactKind.UNKNOWN_BINARY: GenericAnalyzer,
    }


_registry: Dict[ArtifactKind, Type[BaseAnalyzer]] | None = None


def get_analyzer_class(kind: ArtifactKind) -> Type[BaseAnalyzer]:
    global _registry
    if _registry is None:
        _registry = _build_registry()
    from app.adapters.sandbox.analyzers.generic_analyzer import GenericAnalyzer
    return _registry.get(kind, GenericAnalyzer)
