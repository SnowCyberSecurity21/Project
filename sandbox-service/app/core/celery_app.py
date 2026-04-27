"""Celery application factory.

When Redis is unreachable (local dev), provides a lightweight stub that
executes tasks synchronously so the API can still function.
"""

from __future__ import annotations

import logging
from typing import Any

from app.config import settings

logger = logging.getLogger(__name__)

_celery_available = False

try:
    from celery import Celery

    celery = Celery(
        "sandbox",
        broker=settings.celery_broker,
        backend=settings.celery_backend,
    )
    celery.conf.update(
        task_serializer="json",
        result_serializer="json",
        accept_content=["json"],
        timezone="UTC",
        enable_utc=True,
        task_track_started=True,
        task_acks_late=True,
        worker_prefetch_multiplier=1,
        task_routes={
            "app.tasks.analyze_url.*": {"queue": "url"},
            "app.tasks.analyze_apk.*": {"queue": "apk"},
            "app.tasks.analyze_file.*": {"queue": "file"},
        },
        task_default_queue="file",
    )
    celery.autodiscover_tasks(["app.tasks"])
    _celery_available = True
except Exception:
    logger.warning("Celery/Redis unavailable -- tasks will run synchronously")
    celery = None  # type: ignore[assignment]


class _SyncResult:
    """Mimics an AsyncResult for the synchronous fallback."""

    def __init__(self, task_id: str) -> None:
        self.id = task_id


def dispatch_task(task_name: str, args: tuple = (), kwargs: dict[str, Any] | None = None, queue: str | None = None) -> str:
    """Dispatch a Celery task or fall back to synchronous execution.

    Returns the task/job id.
    """
    if celery is not None and _celery_available:
        try:
            result = celery.send_task(task_name, args=args, kwargs=kwargs or {}, queue=queue)
            return result.id
        except Exception:
            logger.warning("Failed to dispatch to Celery, running synchronously")

    # Synchronous fallback ------------------------------------------------
    import importlib

    module_path, func_name = task_name.rsplit(".", 1)
    mod = importlib.import_module(module_path)
    func = getattr(mod, func_name)
    # Call the underlying function (unwrap Celery task if needed)
    actual = getattr(func, "run", func)
    try:
        actual(*args, **(kwargs or {}))
    except Exception as exc:
        logger.error("Synchronous task execution failed: %s", exc)

    import uuid
    return str(uuid.uuid4())
