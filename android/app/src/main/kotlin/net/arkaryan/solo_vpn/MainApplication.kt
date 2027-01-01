package net.arkaryan.solo_vpn

import android.app.Application
import com.tencent.mmkv.MMKV
import java.io.File

class MainApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Dart MMKV.initialize() defaults to ${Documents}/mmkv, i.e.
        // <dataDir>/app_flutter/mmkv. The VPN service runs in a separate
        // process where Dart never runs, so native init must use the same
        // root or ProfileManager reads an empty using_config hand-off.
        val root = File(applicationInfo.dataDir, "app_flutter/mmkv").absolutePath
        MMKV.initialize(this, root)
    }
}
