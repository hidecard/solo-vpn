package net.arkaryan.solo_vpn

import android.app.Application
import com.tencent.mmkv.MMKV
import java.io.File

class MainApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Dart MMKV.initialize() defaults to ${Documents}/mmkv, i.e.
        // <dataDir>/app_flutter/mmkv. The VPN service runs in a separate
        // :remote process where Dart never runs, so native init must use
        // the same root.
        val root = File(applicationInfo.dataDir, "app_flutter/mmkv").absolutePath
        MMKV.initialize(this, root)
        // Deterministic hand-off: the config always lives in app_flutter,
        // so write using_config natively in every process (incl. :remote)
        // instead of relying on the Dart write reaching this process.
        val mmkv = MMKV.mmkvWithID("cs_profile", MMKV.MULTI_PROCESS_MODE)
        mmkv.encode(
            "using_config",
            File(applicationInfo.dataDir, "app_flutter").absolutePath
        )
        mmkv.encode("default_group", "proxy")
        mmkv.encode("selected_profile_name", "Solo VPN")
    }
}
