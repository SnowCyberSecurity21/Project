package com.snow.safetalk

import android.app.Application
import com.snow.safetalk.notification.AppForegroundObserver
import com.snow.safetalk.notification.NotificationPermissionHelper
import com.snow.safetalk.notification.PersistentNotificationManager
import com.snow.safetalk.sync.SyncManager

/**
 * Application subclass for SafeTalk.
 *
 * Primary purpose: register notification channels at the earliest possible
 * moment (before any Activity/Service/BroadcastReceiver runs). Also schedules
 * the periodic backend sync for threat data upload.
 */
class SafeTalkApp : Application() {

    override fun onCreate() {
        super.onCreate()
        // Track foreground/background state for SecurityAlertNotificationManager dispatch.
        // MUST be registered before any receiver or service fires.
        AppForegroundObserver.init()
        // Create all notification channels immediately. Idempotent.
        NotificationPermissionHelper.ensureAllChannels(this)
        // Also ensure the dedicated persistent suspicious channel exists.
        PersistentNotificationManager.createChannel(this)
        // Schedule periodic threat sync to DRP backend (every 6h, requires internet).
        // Also triggers an immediate sync if there are pending unsynced records.
        SyncManager.schedulePeriodicSync(this)
        SyncManager.triggerImmediateSync(this)
    }
}
