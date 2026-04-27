"""Per-job mitmproxy container management for TLS-intercepted traffic capture."""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from typing import Optional

from app.config import settings

logger = logging.getLogger(__name__)


@dataclass
class ProxySession:
    proxy_container_id: Optional[str] = None
    proxy_host: str = "127.0.0.1"
    proxy_port: int = 8080
    network_name: Optional[str] = None
    pcap_path: Optional[str] = None


class NetworkEgressManager:
    """Manages a mitmproxy sidecar container for each analysis job.

    Creates an isolated Docker network, attaches a mitmproxy container,
    and provides the proxy address for the analyzer container to use.
    """

    def __init__(self) -> None:
        self._client = None
        if settings.DOCKER_ENABLED:
            try:
                import docker  # type: ignore[import-untyped]
                self._client = docker.DockerClient(base_url=settings.DOCKER_HOST)
            except Exception:
                pass

    @property
    def available(self) -> bool:
        return self._client is not None

    def start_proxy(self, job_id: str) -> ProxySession:
        """Start a mitmproxy sidecar for the given job."""
        session = ProxySession()

        if not self.available:
            logger.debug("Docker not available -- skipping proxy setup")
            return session

        net_name = f"sandbox-net-{job_id[:8]}"
        proxy_name = f"sandbox-proxy-{job_id[:8]}"

        try:
            network = self._client.networks.create(net_name, driver="bridge", internal=False)
            session.network_name = net_name

            container = self._client.containers.run(
                "mitmproxy/mitmproxy:latest",
                command="mitmdump --set block_global=false -w /output/traffic.flow",
                detach=True,
                name=proxy_name,
                network=net_name,
                mem_limit="256m",
                auto_remove=False,
            )
            session.proxy_container_id = container.id
            session.proxy_host = proxy_name
            session.proxy_port = 8080
            logger.info("Proxy started for job %s: %s:%d", job_id, proxy_name, 8080)
        except Exception as exc:
            logger.warning("Failed to start proxy for job %s: %s", job_id, exc)

        return session

    def stop_proxy(self, session: ProxySession) -> Optional[bytes]:
        """Stop proxy, collect traffic capture, clean up network."""
        pcap_data = None

        if not self.available or session.proxy_container_id is None:
            return None

        try:
            container = self._client.containers.get(session.proxy_container_id)
            container.stop(timeout=5)

            # Extract flow file
            try:
                bits, _ = container.get_archive("/output/traffic.flow")
                import io, tarfile
                tar_stream = io.BytesIO(b"".join(bits))
                with tarfile.open(fileobj=tar_stream) as tar:
                    for member in tar.getmembers():
                        f = tar.extractfile(member)
                        if f:
                            pcap_data = f.read()
                            break
            except Exception:
                pass

            container.remove(force=True)
        except Exception as exc:
            logger.warning("Proxy cleanup error: %s", exc)

        if session.network_name:
            try:
                net = self._client.networks.get(session.network_name)
                net.remove()
            except Exception:
                pass

        return pcap_data


_manager: NetworkEgressManager | None = None


def get_egress_manager() -> NetworkEgressManager:
    global _manager
    if _manager is None:
        _manager = NetworkEgressManager()
    return _manager
