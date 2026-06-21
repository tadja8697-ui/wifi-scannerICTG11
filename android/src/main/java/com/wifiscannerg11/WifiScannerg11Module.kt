package com.wifiscannerg11

import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap

class WifiScannerg11Module(reactContext: ReactApplicationContext) : NativeWifiScannerg11Spec(reactContext) {

    private val wifiManager = reactContext.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    private val handler = Handler(Looper.getMainLooper())
    private var scanTimeoutRunnable: Runnable? = null
    private var pendingPromise: Promise? = null
    private var pendingReceiver: BroadcastReceiver? = null

    // Feature 12: cached results
    private var cachedResults: WritableArray? = null

    // Feature 11: WiFi state listener
    private var wifiStateReceiver: BroadcastReceiver? = null
    private var wifiStateCallback: com.facebook.react.bridge.Callback? = null

    companion object {
        private const val SCAN_TIMEOUT_MS = 15000L
    }

    // Feature 1: startScan with enriched data + Feature 5: sorted + Feature 7: timeout
    override fun startScan(promise: Promise) {
        val context = reactApplicationContext

        // Clean up any previous pending scan
        cleanupPendingScan(context)

        val wifiScanReceiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context, intent: Intent) {
                val success = intent.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false)
                cancelTimeout()
                pendingPromise = null
                pendingReceiver = null
                try { ctx.unregisterReceiver(this) } catch (_: Exception) {}

                if (success) {
                    val results = buildScanResults()
                    cachedResults = results  // Feature 12: cache results
                    promise.resolve(results)
                } else {
                    promise.reject("SCAN_FAILED", "Le scan Wi-Fi a échoué.")
                }
            }
        }

        pendingPromise = promise
        pendingReceiver = wifiScanReceiver

        // Feature 7: Scan timeout
        scanTimeoutRunnable = Runnable {
            val p = pendingPromise
            val r = pendingReceiver
            if (p != null) {
                pendingPromise = null
                pendingReceiver = null
                try { context.unregisterReceiver(r) } catch (_: Exception) {}
                p.reject("SCAN_TIMEOUT", "Le scan Wi-Fi a expiré après ${SCAN_TIMEOUT_MS / 1000}s.")
            }
        }
        handler.postDelayed(scanTimeoutRunnable!!, SCAN_TIMEOUT_MS)

        context.registerReceiver(wifiScanReceiver, IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION))

        @Suppress("DEPRECATION")
        val success = wifiManager.startScan()
        if (!success) {
            cancelTimeout()
            pendingPromise = null
            pendingReceiver = null
            try { context.unregisterReceiver(wifiScanReceiver) } catch (_: Exception) {}
            promise.reject("START_SCAN_FAILED", "Impossible de démarrer le scan.")
        }
    }

    // Feature 2: Get currently connected network
    override fun getConnectedNetwork(promise: Promise) {
        try {
            val connectivityManager = reactApplicationContext.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val network = connectivityManager.activeNetwork
            val caps = connectivityManager.getNetworkCapabilities(network)

            if (caps == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                promise.resolve(null)
                return
            }

            val wifiInfo = caps.transportInfo as? WifiInfo
            if (wifiInfo == null) {
                promise.resolve(null)
                return
            }

            val map = Arguments.createMap()
            @Suppress("DEPRECATION")
            map.putString("SSID", wifiInfo.ssid?.removeSurrounding("\"") ?: "Unknown")
            map.putString("BSSID", wifiInfo.bssid ?: "Unknown")
            map.putInt("rssi", wifiInfo.rssi)
            map.putInt("frequency", wifiInfo.frequency)
            map.putString("frequencyLabel", formatFrequency(wifiInfo.frequency))
            map.putInt("channel", frequencyToChannel(wifiInfo.frequency))
            map.putString("capabilities", "")
            map.putString("security", "Connected")
            map.putString("signalStrength", signalLabel(wifiInfo.rssi))
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("GET_CONNECTED_FAILED", e.message ?: "Erreur inconnue")
        }
    }

    // Feature 3: Check if WiFi is enabled
    override fun isWifiEnabled(promise: Promise) {
        promise.resolve(wifiManager.isWifiEnabled)
    }

    // Feature 11: Start WiFi state listener
    override fun startWifiStateListener(promise: Promise) {
        try {
            if (wifiStateReceiver != null) {
                promise.resolve(true)
                return
            }

            wifiStateReceiver = object : BroadcastReceiver() {
                override fun onReceive(ctx: Context, intent: Intent) {
                    val state = intent.getIntExtra(WifiManager.EXTRA_WIFI_STATE, WifiManager.WIFI_STATE_UNKNOWN)
                    val enabled = state == WifiManager.WIFI_STATE_ENABLED
                    // Store state for JS to poll via getWifiState()
                    reactApplicationContext.applicationContext.getSharedPreferences("WifiState", Context.MODE_PRIVATE)
                        .edit()
                        .putBoolean("enabled", enabled)
                        .putInt("state", state)
                        .apply()
                }
            }

            val filter = IntentFilter(WifiManager.WIFI_STATE_CHANGED_ACTION)
            reactApplicationContext.registerReceiver(wifiStateReceiver, filter)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("LISTENER_FAILED", e.message ?: "Impossible de démarrer le listener.")
        }
    }

    // Feature 11: Stop WiFi state listener
    override fun stopWifiStateListener(promise: Promise) {
        try {
            wifiStateReceiver?.let {
                reactApplicationContext.unregisterReceiver(it)
            }
            wifiStateReceiver = null
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(true) // Already stopped
        }
    }

    // Feature 11: Get current WiFi state (for polling since events don't work with TurboModules)
    override fun getWifiState(promise: Promise) {
        val state = wifiManager.wifiState
        val map = Arguments.createMap()
        map.putInt("state", state)
        map.putBoolean("enabled", state == WifiManager.WIFI_STATE_ENABLED)
        map.putString("label", when (state) {
            WifiManager.WIFI_STATE_ENABLING -> "Enabling"
            WifiManager.WIFI_STATE_ENABLED -> "Enabled"
            WifiManager.WIFI_STATE_DISABLING -> "Disabling"
            WifiManager.WIFI_STATE_DISABLED -> "Disabled"
            else -> "Unknown"
        })
        promise.resolve(map)
    }

    // Feature 12: Get cached scan results without triggering new scan
    override fun getScanResults(promise: Promise) {
        try {
            val results = buildScanResults()
            cachedResults = results
            promise.resolve(results)
        } catch (e: Exception) {
            promise.reject("GET_RESULTS_FAILED", e.message ?: "Impossible de récupérer les résultats.")
        }
    }

    // ---- Private helpers ----

    private fun buildScanResults(): WritableArray {
        val array: WritableArray = Arguments.createArray()
        @Suppress("DEPRECATION")
        val results = wifiManager.scanResults.sortedByDescending { it.level }

        for (result in results) {
            val map = Arguments.createMap()
            @Suppress("DEPRECATION")
            map.putString("SSID", result.SSID ?: "")
            map.putString("BSSID", result.BSSID ?: "")
            map.putInt("rssi", result.level)
            map.putInt("frequency", result.frequency)
            map.putString("frequencyLabel", formatFrequency(result.frequency))
            map.putInt("channel", frequencyToChannel(result.frequency))
            map.putString("capabilities", result.capabilities ?: "")
            map.putString("security", parseSecurity(result.capabilities ?: ""))
            map.putString("signalStrength", signalLabel(result.level))
            array.pushMap(map)
        }
        return array
    }

    // Feature 4: Signal strength label
    private fun signalLabel(rssi: Int): String = when {
        rssi >= -50 -> "Excellent"
        rssi >= -60 -> "Good"
        rssi >= -70 -> "Fair"
        else -> "Weak"
    }

    // Feature 8: Frequency formatting
    private fun formatFrequency(freq: Int): String = when {
        freq in 2400..2500 -> "2.4 GHz"
        freq in 5000..5900 -> "5 GHz"
        freq in 5925..7125 -> "6 GHz"
        else -> "$freq MHz"
    }

    private fun frequencyToChannel(freq: Int): Int = when {
        freq in 2400..2500 -> (freq - 2407) / 5
        freq in 5000..5900 -> (freq - 5000) / 5
        else -> 0
    }

    private fun parseSecurity(capabilities: String): String = when {
        "WPA3" in capabilities -> "WPA3"
        "WPA2" in capabilities -> "WPA2"
        "WPA" in capabilities -> "WPA"
        "WEP" in capabilities -> "WEP"
        "ESS" in capabilities -> "Open"
        else -> "Unknown"
    }

    private fun cancelTimeout() {
        scanTimeoutRunnable?.let { handler.removeCallbacks(it) }
        scanTimeoutRunnable = null
    }

    private fun cleanupPendingScan(context: Context) {
        cancelTimeout()
        pendingReceiver?.let {
            try { context.unregisterReceiver(it) } catch (_: Exception) {}
        }
        pendingPromise?.reject("SCAN_CANCELLED", "Scan précédent annulé.")
        pendingPromise = null
        pendingReceiver = null
    }

    // Cleanup on module destroy
    override fun invalidate() {
        super.invalidate()
        wifiStateReceiver?.let {
            try { reactApplicationContext.unregisterReceiver(it) } catch (_: Exception) {}
        }
        wifiStateReceiver = null
        cleanupPendingScan(reactApplicationContext)
    }
}
