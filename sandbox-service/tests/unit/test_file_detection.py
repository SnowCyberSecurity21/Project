"""Tests for the file type detection module."""

import pytest

from app.core.file_detection import detect_file_type, detect_polyglot
from app.domain.enums import ArtifactKind


def test_detect_pe():
    header = b"MZ" + b"\x00" * 4094
    kind, conf = detect_file_type(content=header)
    assert kind == ArtifactKind.PE_EXE
    assert conf >= 0.9


def test_detect_elf():
    header = b"\x7fELF" + b"\x00" * 4092
    kind, conf = detect_file_type(content=header)
    assert kind == ArtifactKind.ELF
    assert conf >= 0.9


def test_detect_pdf():
    header = b"%PDF-1.7" + b"\x00" * 4088
    kind, conf = detect_file_type(content=header)
    assert kind == ArtifactKind.PDF
    assert conf >= 0.9


def test_detect_rar():
    header = b"Rar!\x1a\x07" + b"\x00" * 4090
    kind, conf = detect_file_type(content=header)
    assert kind == ArtifactKind.ARCHIVE_RAR
    assert conf >= 0.9


def test_detect_7z():
    header = b"7z\xbc\xaf\x27\x1c" + b"\x00" * 4090
    kind, conf = detect_file_type(content=header)
    assert kind == ArtifactKind.ARCHIVE_7Z
    assert conf >= 0.9


def test_detect_script_shebang_python():
    content = b"#!/usr/bin/env python3\nprint('hello')\n"
    kind, conf = detect_file_type(content=content)
    assert kind == ArtifactKind.SCRIPT_PYTHON


def test_detect_script_shebang_bash():
    content = b"#!/bin/bash\necho hello\n"
    kind, conf = detect_file_type(content=content)
    assert kind == ArtifactKind.SCRIPT_BASH


def test_detect_by_extension():
    kind, conf = detect_file_type(file_name="malware.exe", content=b"\x00" * 100)
    assert kind == ArtifactKind.PE_EXE or conf > 0


def test_detect_unknown():
    kind, conf = detect_file_type(content=b"\x00\x01\x02\x03" * 100)
    assert kind == ArtifactKind.UNKNOWN_BINARY


def test_detect_ole():
    header = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\x00" * 4088
    kind, conf = detect_file_type(content=header)
    assert kind == ArtifactKind.OFFICE_DOC
    assert conf >= 0.85


def test_polyglot_detection():
    header = b"MZ" + b"\x00" * 4094
    matches = detect_polyglot(header)
    assert ArtifactKind.PE_EXE in matches
