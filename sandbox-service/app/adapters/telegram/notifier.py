"""Optional Telegram webhook notifier for high-threat findings."""

from __future__ import annotations

import logging
from typing import Optional

import httpx

from app.config import settings
from app.domain.enums import ThreatLevel

logger = logging.getLogger(__name__)

TELEGRAM_API = "https://api.telegram.org"


class TelegramNotifier:
    def __init__(self) -> None:
        self.enabled = bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_CHAT_ID)
        self.bot_token = settings.TELEGRAM_BOT_TOKEN
        self.chat_id = settings.TELEGRAM_CHAT_ID

    async def notify_threat(
        self,
        job_id: str,
        threat_level: ThreatLevel,
        artifact_kind: str,
        summary: str,
        score: float,
    ) -> bool:
        """Send a notification for HIGH/CRITICAL threats."""
        if not self.enabled:
            return False

        if threat_level not in (ThreatLevel.HIGH, ThreatLevel.CRITICAL):
            return False

        emoji = "🔴" if threat_level == ThreatLevel.CRITICAL else "🟠"
        message = (
            f"{emoji} <b>Sandbox Alert: {threat_level.value}</b>\n\n"
            f"<b>Job:</b> <code>{job_id}</code>\n"
            f"<b>Type:</b> {artifact_kind}\n"
            f"<b>Score:</b> {score:.0f}/100\n"
            f"<b>Summary:</b> {summary}\n"
        )

        return await self.send_message(message)

    async def send_message(self, text: str, parse_mode: str = "HTML") -> bool:
        if not self.enabled:
            return False
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.post(
                    f"{TELEGRAM_API}/bot{self.bot_token}/sendMessage",
                    json={
                        "chat_id": self.chat_id,
                        "text": text,
                        "parse_mode": parse_mode,
                    },
                )
                return resp.status_code == 200
        except Exception as exc:
            logger.warning("Telegram notification failed: %s", exc)
            return False


_notifier: TelegramNotifier | None = None


def get_notifier() -> TelegramNotifier:
    global _notifier
    if _notifier is None:
        _notifier = TelegramNotifier()
    return _notifier
