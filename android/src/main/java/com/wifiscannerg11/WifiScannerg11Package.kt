package com.wifiscannerg11

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import java.util.HashMap

class WifiScannerg11Package : BaseReactPackage() {

    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
        return if (name == "WifiScannerg11") {
            WifiScannerg11Module(reactContext)
        } else {
            null
        }
    }

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
        return ReactModuleInfoProvider {
            val moduleInfos: MutableMap<String, ReactModuleInfo> = HashMap()
            val isTurboModule = true 
            
            moduleInfos["WifiScannerg11"] = ReactModuleInfo(
                "WifiScannerg11",          // name
                "com.wifiscannerg11.WifiScannerg11Module", // className (Le chemin complet de la classe aide l'autolinking)
                false, // canOverrideExistingModule
                false, // needsEagerInit
                false, // hasConstants (Passé à false car ton module n'exporte pas de constantes)
                false, // isCxxModule
                isTurboModule
            )
            moduleInfos
        }
    }
}