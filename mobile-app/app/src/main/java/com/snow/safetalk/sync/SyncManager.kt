package com.snow.safetalk.sync

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.UUID
import java.util.concurrent.TimeUnit

private const val TAG = "SafeTalk-SyncManager"
private const val SYNC_WORK_NAME = "safetalk_threat_sync"
private const val PREFS_NAME = "safetalk_sync_prefs"
private const val KEY_DEVICE_ID = "device_id"

/**
 * Manages WorkManager-based periodic sync of analyzed threats to the DRP backend.
 *
 * Sync runs every 6 hours when internet is available.
 * A one-time sync is also triggered immediately on app start if there are pending records.
 */
object SyncManager {

    /**
     * Schedule periodic background sync.
     * Safe to call multiple times — WorkManager deduplicates by work name with KEEP policy.
     */
    fun schedulePeriodicSync(context: Context) {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        val periodicRequest = PeriodicWorkRequestBuilder<SyncWorker>(
            repeatInterval = 6,
            repeatIntervalTimeUnit = TimeUnit.HOURS,
        )
            .setConstraints(constraints)
            .setBackoffCriteria(
                BackoffPolicy.EXPONENTIAL,
                30,
                TimeUnit.MINUTES,
            )
            .build()

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            SYNC_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,  // don't reset the timer if already scheduled
            periodicRequest,
        )
        Log.d(TAG, "Periodic sync scheduled (every 6h, requires CONNECTED)")
    }

    /**
     * Trigger an immediate one-time sync if the device is currently online.
     * Used after app launch to quickly upload any backlogged threats.
     */
    fun triggerImmediateSync(context: Context) {
        if (!isConnected(context)) {
            Log.d(TAG, "Not connected — skipping immediate sync trigger")
            return
        }

        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        val oneTimeRequest = OneTimeWorkRequestBuilder<SyncWorker>()
            .setConstraints(constraints)
            .build()

        WorkManager.getInstance(context).enqueue(oneTimeRequest)
        Log.d(TAG, "Immediate sync triggered")
    }

    /**
     * Returns the persistent anonymous device UUID.
     * Generated once on first call, then stored in SharedPreferences.
     * Uses SharedPreferences (not DataStore) for synchronous access.
     */
    fun getDeviceId(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) return existing

        val generated = UUID.randomUUID().toString()
        prefs.edit().putString(KEY_DEVICE_ID, generated).apply()
        Log.d(TAG, "Generated new device ID: $generated")
        return generated
    }

    private fun isConnected(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }
}
