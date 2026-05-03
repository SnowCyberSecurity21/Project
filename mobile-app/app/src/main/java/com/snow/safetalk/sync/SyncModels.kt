package com.snow.safetalk.sync

import com.snow.safetalk.history.HistoryEntity
import com.snow.safetalk.history.MessageSource
import com.snow.safetalk.history.RiskLabel

/**
 * Single threat item — mirrors the backend's SyncItem Pydantic schema exactly.
 *
 * Field names and enum values MUST match what the backend expects:
 *   source: "AUTO_SMS" | "AUTO_TELEGRAM" | "MANUAL"
 *   label:  "SAFE"     | "SUSPICIOUS"    | "DANGEROUS"
 */
data class SyncItem(
    val id: String,
    val source: String,
    val messageTruncated: String,
    val riskScore: Int,
    val confidence: Int,
    val label: String,
    val reasons: List<String>,
    val recommendations: List<String>,
    val analyzedAt: Long,
    val senderName: String?,
    val sourceApp: String?,
    val detectedFileName: String?,
    val detectedFileType: String?,
    val detectedUrl: String?,
)

data class BulkSyncRequest(
    val deviceId: String,
    val appVersion: String,
    val batchId: String,
    val items: List<SyncItem>,
)

data class BulkSyncResponse(
    val accepted: Int,
    val duplicates: Int,
    val batchId: String,
)

// ── Mapping helpers ────────────────────────────────────────────────────────

private fun MessageSource.toBackendSource(): String = when (this) {
    MessageSource.AUTO_SMS      -> "AUTO_SMS"
    MessageSource.AUTO_TELEGRAM -> "AUTO_TELEGRAM"
    MessageSource.MANUAL        -> "MANUAL"
}

private fun RiskLabel.toBackendLabel(): String = this.name  // SAFE, SUSPICIOUS, DANGEROUS

fun HistoryEntity.toSyncItem(): SyncItem {
    // Truncate message to first 200 chars to match backend field limit
    val truncated = message.take(200)

    return SyncItem(
        id              = id,
        source          = source.toBackendSource(),
        messageTruncated = truncated,
        riskScore       = riskScore.coerceIn(0, 100),
        confidence      = confidence.coerceIn(0, 100),
        label           = label.toBackendLabel(),
        reasons         = reasons,
        recommendations = recommendations,
        analyzedAt      = analyzedAt,
        senderName      = senderName,
        sourceApp       = sourceApp,
        detectedFileName = detectedFileName,
        detectedFileType = detectedFileType,
        detectedUrl     = detectedUrl,
    )
}
