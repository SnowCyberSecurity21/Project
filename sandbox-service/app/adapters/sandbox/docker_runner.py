"""Docker-based sandbox runner.

Spawns isolated containers with security constraints (memory limits, CPU
quotas, capability drops, read-only root FS, etc.).

Gracefully degrades when Docker is unavailable.
"""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass, field
from typing import Any, Dict, Optional

from app.config import settings

logger = logging.getLogger(__name__)


@dataclass
class ContainerResult:
    exit_code: int = -1
    stdout: str = ""
    stderr: str = ""
    timed_out: bool = False
    container_id: Optional[str] = None
    duration_seconds: float = 0.0
    output_files: Dict[str, bytes] = field(default_factory=dict)


class DockerRunner:
    """Manage ephemeral analysis containers."""

    def __init__(self) -> None:
        self._client = None
        if settings.DOCKER_ENABLED:
            try:
                import docker  # type: ignore[import-untyped]
                self._client = docker.DockerClient(base_url=settings.DOCKER_HOST)
                self._client.ping()
                logger.info("Docker connected at %s", settings.DOCKER_HOST)
            except Exception as exc:
                logger.warning("Docker unavailable (%s)", exc)
                self._client = None

    @property
    def available(self) -> bool:
        return self._client is not None

    def run_analysis(
        self,
        image: str,
        *,
        input_data: bytes | None = None,
        input_path_host: str | None = None,
        environment: Dict[str, str] | None = None,
        timeout: int | None = None,
        network_enabled: bool | None = None,
        extra_volumes: Dict[str, dict] | None = None,
    ) -> ContainerResult:
        """Spawn an isolated container, wait for it, collect output.

        Returns a ContainerResult with stdout, stderr, exit code and any
        files written to /output inside the container.
        """
        if not self.available:
            logger.warning("Docker not available -- returning empty result")
            return ContainerResult(exit_code=-1, stderr="Docker not available")

        import docker  # type: ignore[import-untyped]
        import tempfile, os, time

        timeout = timeout or settings.SANDBOX_TIMEOUT_SECONDS
        network_on = network_enabled if network_enabled is not None else settings.SANDBOX_NETWORK_ENABLED
        container_name = f"sandbox-{uuid.uuid4().hex[:12]}"

        volumes: Dict[str, dict] = {}
        tmpdir = None

        # Prepare input
        if input_data is not None:
            tmpdir = tempfile.mkdtemp(prefix="sandbox-input-")
            input_file = os.path.join(tmpdir, "sample")
            with open(input_file, "wb") as f:
                f.write(input_data)
            volumes[tmpdir] = {"bind": "/input", "mode": "ro"}
        elif input_path_host:
            host_dir = os.path.dirname(os.path.abspath(input_path_host))
            volumes[host_dir] = {"bind": "/input", "mode": "ro"}

        # Output directory
        output_tmpdir = tempfile.mkdtemp(prefix="sandbox-output-")
        volumes[output_tmpdir] = {"bind": "/output", "mode": "rw"}

        if extra_volumes:
            volumes.update(extra_volumes)

        env = environment or {}
        env.setdefault("SANDBOX_TIMEOUT", str(timeout))

        container = None
        result = ContainerResult()
        start_time = time.monotonic()

        try:
            container = self._client.containers.run(
                image,
                detach=True,
                name=container_name,
                environment=env,
                volumes=volumes,
                mem_limit=settings.SANDBOX_MEMORY_LIMIT,
                cpu_period=settings.SANDBOX_CPU_PERIOD,
                cpu_quota=settings.SANDBOX_CPU_QUOTA,
                network_disabled=not network_on,
                cap_drop=["ALL"],
                security_opt=["no-new-privileges:true"],
                read_only=True,
                tmpfs={"/tmp": f"size={settings.SANDBOX_TMPFS_SIZE}"},
                auto_remove=False,
            )
            result.container_id = container.id

            # Wait with timeout
            exit_info = container.wait(timeout=timeout)
            result.exit_code = exit_info.get("StatusCode", -1)

        except Exception as exc:
            err_str = str(exc)
            if "timed out" in err_str.lower() or "read timeout" in err_str.lower():
                result.timed_out = True
                result.stderr = f"Container timed out after {timeout}s"
            else:
                result.stderr = f"Container error: {err_str}"
            logger.error("Container execution error: %s", exc)

        result.duration_seconds = time.monotonic() - start_time

        # Collect logs
        if container is not None:
            try:
                result.stdout = container.logs(stdout=True, stderr=False).decode("utf-8", errors="replace")
                result.stderr = container.logs(stdout=False, stderr=True).decode("utf-8", errors="replace")
            except Exception:
                pass

        # Collect output files
        for fname in os.listdir(output_tmpdir):
            fpath = os.path.join(output_tmpdir, fname)
            if os.path.isfile(fpath):
                with open(fpath, "rb") as f:
                    result.output_files[fname] = f.read()

        # Cleanup
        self._cleanup(container, tmpdir, output_tmpdir)

        return result

    def _cleanup(self, container: Any, *tmpdirs: str | None) -> None:
        """Remove container and temp directories."""
        if container is not None:
            try:
                container.remove(force=True)
            except Exception:
                pass

        import shutil
        for d in tmpdirs:
            if d is not None:
                try:
                    shutil.rmtree(d, ignore_errors=True)
                except Exception:
                    pass


_runner: DockerRunner | None = None


def get_docker_runner() -> DockerRunner:
    global _runner
    if _runner is None:
        _runner = DockerRunner()
    return _runner
