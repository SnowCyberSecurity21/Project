"""MinIO / S3-compatible object storage wrapper.

Gracefully degrades when MinIO is unavailable by storing files locally.
"""

from __future__ import annotations

import io
import logging
import os
import shutil
from pathlib import Path
from typing import Optional

from app.config import settings

logger = logging.getLogger(__name__)

_LOCAL_STORAGE = Path("./local_storage")


class StorageClient:
    """Thin wrapper around MinIO with local-filesystem fallback."""

    def __init__(self) -> None:
        self._minio = None
        if settings.MINIO_ENABLED:
            try:
                from minio import Minio  # type: ignore[import-untyped]

                self._minio = Minio(
                    settings.MINIO_ENDPOINT,
                    access_key=settings.MINIO_ACCESS_KEY,
                    secret_key=settings.MINIO_SECRET_KEY,
                    secure=settings.MINIO_SECURE,
                )
                # Ensure bucket exists
                if not self._minio.bucket_exists(settings.MINIO_BUCKET):
                    self._minio.make_bucket(settings.MINIO_BUCKET)
                logger.info("MinIO connected at %s", settings.MINIO_ENDPOINT)
            except Exception as exc:
                logger.warning("MinIO unavailable (%s), falling back to local storage", exc)
                self._minio = None

        if self._minio is None:
            _LOCAL_STORAGE.mkdir(parents=True, exist_ok=True)
            logger.info("Using local file storage at %s", _LOCAL_STORAGE.resolve())

    # ── Upload ───────────────────────────────────────────────────────────

    def upload_bytes(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        if self._minio is not None:
            self._minio.put_object(
                settings.MINIO_BUCKET,
                key,
                io.BytesIO(data),
                length=len(data),
                content_type=content_type,
            )
            return f"minio://{settings.MINIO_BUCKET}/{key}"

        dest = _LOCAL_STORAGE / key
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        return f"file://{dest.resolve()}"

    def upload_file(self, key: str, file_path: str, content_type: str = "application/octet-stream") -> str:
        if self._minio is not None:
            self._minio.fput_object(
                settings.MINIO_BUCKET,
                key,
                file_path,
                content_type=content_type,
            )
            return f"minio://{settings.MINIO_BUCKET}/{key}"

        dest = _LOCAL_STORAGE / key
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(file_path, dest)
        return f"file://{dest.resolve()}"

    # ── Download ─────────────────────────────────────────────────────────

    def download_bytes(self, key: str) -> Optional[bytes]:
        if self._minio is not None:
            try:
                resp = self._minio.get_object(settings.MINIO_BUCKET, key)
                return resp.read()
            except Exception:
                return None
            finally:
                try:
                    resp.close()
                    resp.release_conn()
                except Exception:
                    pass

        local_path = _LOCAL_STORAGE / key
        if local_path.is_file():
            return local_path.read_bytes()
        return None

    def download_to_file(self, key: str, dest_path: str) -> bool:
        if self._minio is not None:
            try:
                self._minio.fget_object(settings.MINIO_BUCKET, key, dest_path)
                return True
            except Exception:
                return False

        local_path = _LOCAL_STORAGE / key
        if local_path.is_file():
            shutil.copy2(local_path, dest_path)
            return True
        return False

    # ── Presigned URL ────────────────────────────────────────────────────

    def presigned_url(self, key: str, expires_seconds: int = 3600) -> Optional[str]:
        if self._minio is not None:
            try:
                from datetime import timedelta
                return self._minio.presigned_get_object(
                    settings.MINIO_BUCKET,
                    key,
                    expires=timedelta(seconds=expires_seconds),
                )
            except Exception:
                return None

        local_path = _LOCAL_STORAGE / key
        if local_path.is_file():
            return f"file://{local_path.resolve()}"
        return None

    # ── Delete ───────────────────────────────────────────────────────────

    def delete(self, key: str) -> None:
        if self._minio is not None:
            try:
                self._minio.remove_object(settings.MINIO_BUCKET, key)
            except Exception:
                pass
            return

        local_path = _LOCAL_STORAGE / key
        if local_path.is_file():
            local_path.unlink()


# Module-level singleton (lazy)
_client: StorageClient | None = None


def get_storage_client() -> StorageClient:
    global _client
    if _client is None:
        _client = StorageClient()
    return _client
