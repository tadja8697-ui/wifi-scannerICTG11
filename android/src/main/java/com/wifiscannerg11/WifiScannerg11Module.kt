package com.wifiscannerg11

import com.facebook.react.bridge.ReactApplicationContext

class WifiScannerg11Module(reactContext: ReactApplicationContext) :
  NativeWifiScannerg11Spec(reactContext) {

  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }

  companion object {
    const val NAME = NativeWifiScannerg11Spec.NAME
  }
}
