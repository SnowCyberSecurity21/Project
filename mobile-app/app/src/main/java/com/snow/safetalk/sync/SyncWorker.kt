package com.snow.safetalk.sync

import android.content.Context
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.snow.safetalk.history.HistoryDatabase
import com.snow.safetalk.history.HistoryRepository
import com.snow.safetalk.settings.SettingsDataStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.UUID

private const val TAG = "SafeTalk-SyncWorker"

/**
 * WorkManager worker that syncs unsynced threat records to the DRP backend.
 *
 * Design principles:
 * - Offline-first: the app works entirely without this worker
 * - Idempotent: safe to run multiple times — backend deduplicates by mobile_id
 * - Batch: sends up to 50 records per run to avoid large payloads
 * - Resilient: marks a record synced only after confirmed server acceptance
 * - Non-intrusive: a sync failure returns RETRY (not FAILURE) so WorkManager
 *   backs off and retries automatically
 */
class SyncWorker(
    context: Context,
    params: WorkerParameters,
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        // Hard gate: user must have accepted legal consent before any data leaves the device
        val settings = SettingsDataStore(applicationContext)
        if (!settings.hasAcceptedLegalSync()) {
            Log.d(TAG, "Legal not accepted — skipping sync")
            return@withContext Result.success()
        }

        val repo = HistoryRepository(HistoryDatabase.getDatabase(applicationContext))
        val deviceId = SyncManager.getDeviceId(applicationContext)

        val unsyncedCount = repo.getUnsyncedCount()
        if (unsyncedCount == 0) {
            Log.d(TAG, "Nothing to sync")
            return@withContext Result.success()
        }

        Log.d(TAG, "Starting sync — $unsyncedCount unsynced records")

        var totalAccepted = 0
        var page = 0
        val batchSize = 50

        while (true) {
            val batch = repo.getUnsyncedBatch(batchSize)
            if (batch.isEmpty()) break

            val syncItems = batch.map { it.toSyncItem() }
            val request = BulkSyncRequest(
                deviceId   = deviceId,
                appVersion = getAppVersion(),
                batchId    = UUID.randomUUID().toString(),
                items      = syncItems,
            )

            val response = SyncApiClient.postBulkSync(deviceId = deviceId, request = request)
            if (response == null) {
                Log.w(TAG, "Sync batch ${page + 1} failed — will retry later")
                // Return RETRY so WorkManager applies exponential backoff
                return@withContext if (totalAccepted > 0) Result.success() else Result.retry()
            }

            val syncedIds = batch.map { it.id }
            repo.markSynced(syncedIds)
            totalAccepted += response.accepted

            Log.d(TAG, "Batch ${page + 1}: accepted=${response.accepted}, duplicates=${response.duplicates}")
            page++

            // Safety valve: do not loop more than 20 batches per run (1000 records max)
            if (page >= 20) break
        }

        Log.d(TAG, "Sync complete — $totalAccepted records accepted by backend")
        Result.success()
    }

    private fun getAppVersion(): String {
        return try {
            val info = applicationContext.packageManager.getPackageInfo(
                applicationContext.packageName, 0
            )
            info.versionName ?: "1.0"
        } catch (e: Exception) {
            "1.0"
        }
    }
}
