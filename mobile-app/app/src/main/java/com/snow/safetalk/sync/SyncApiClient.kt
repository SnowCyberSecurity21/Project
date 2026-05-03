package com.snow.safetalk.sync

import android.util.Log
import com.snow.safetalk.BuildConfig
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

private const val TAG = "SafeTalk-SyncApi"

/**
 * Lightweight HTTP client for the DRP backend ingest endpoint.
 * Uses OkHttp + manual JSON building to avoid Retrofit/Gson dependencies.
 */
object SyncApiClient {

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    private val JSON = "application/json; charset=utf-8".toMediaType()

    /**
     * POST /api/v1/threats/bulk
     *
     * @return BulkSyncResponse on success, null on any failure.
     */
    fun postBulkSync(
        deviceId: String,
        request: BulkSyncRequest,
    ): BulkSyncResponse? {
        val url = "${BuildConfig.BACKEND_URL.trimEnd('/')}/api/v1/threats/bulk"
        val body = request.toJson().toString().toRequestBody(JSON)

        val reqBuilder = Request.Builder()
            .url(url)
            .addHeader("X-Device-Id", deviceId)
            .post(body)

        // Attach API key if configured
        if (BuildConfig.INGEST_API_KEY.isNotBlank()) {
            reqBuilder.addHeader("X-Api-Key", BuildConfig.INGEST_API_KEY)
        }

        return try {
            client.newCall(reqBuilder.build()).execute().use { response ->
                val responseBody = response.body?.string()
                if (!response.isSuccessful) {
                    Log.w(TAG, "Sync failed HTTP ${response.code}: $responseBody")
                    return null
                }
                responseBody?.let { parseResponse(it) }
            }
        } catch (e: Exception) {
            Log.w(TAG, "Sync network error: ${e.message}")
            null
        }
    }

    private fun BulkSyncRequest.toJson(): JSONObject {
        val itemsArray = JSONArray()
        for (item in items) {
            val obj = JSONObject().apply {
                put("id", item.id)
                put("source", item.source)
                put("messageTruncated", item.messageTruncated)
                put("riskScore", item.riskScore)
                put("confidence", item.confidence)
                put("label", item.label)
                put("analyzedAt", item.analyzedAt)
                put("reasons", JSONArray(item.reasons))
                put("recommendations", JSONArray(item.recommendations))
                if (item.senderName != null) put("senderName", item.senderName)
                if (item.sourceApp != null) put("sourceApp", item.sourceApp)
                if (item.detectedFileName != null) put("detectedFileName", item.detectedFileName)
                if (item.detectedFileType != null) put("detectedFileType", item.detectedFileType)
                if (item.detectedUrl != null) put("detectedUrl", item.detectedUrl)
            }
            itemsArray.put(obj)
        }
        return JSONObject().apply {
            put("deviceId", deviceId)
            put("appVersion", appVersion)
            put("batchId", batchId)
            put("items", itemsArray)
        }
    }

    private fun parseResponse(json: String): BulkSyncResponse? {
        return try {
            val obj = JSONObject(json)
            BulkSyncResponse(
                accepted   = obj.optInt("accepted", 0),
                duplicates = obj.optInt("duplicates", 0),
                batchId    = obj.optString("batchId", ""),
            )
        } catch (e: Exception) {
            Log.w(TAG, "Failed to parse sync response: ${e.message}")
            null
        }
    }
}
