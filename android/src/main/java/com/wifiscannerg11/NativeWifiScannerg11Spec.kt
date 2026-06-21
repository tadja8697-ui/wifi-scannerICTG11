package com.wifiscannerg11

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.turbomodule.core.interfaces.TurboModule

abstract class NativeWifiScannerg11Spec(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), TurboModule {

    override fun getName(): String = NAME

    @ReactMethod
    abstract fun startScan(promise: Promise)

    @ReactMethod
    abstract fun getConnectedNetwork(promise: Promise)

    @ReactMethod
    abstract fun isWifiEnabled(promise: Promise)

    @ReactMethod
    abstract fun startWifiStateListener(promise: Promise)

    @ReactMethod
    abstract fun stopWifiStateListener(promise: Promise)

    @ReactMethod
    abstract fun getWifiState(promise: Promise)

    @ReactMethod
    abstract fun getScanResults(promise: Promise)

    companion object {
        const val NAME = "WifiScannerg11"
    }
}
