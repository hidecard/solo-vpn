/// Own state model so UI/tests never depend on plugin types.
sealed class VpnState {
  const VpnState();
}

class VpnStopped extends VpnState {
  const VpnStopped([this.message]);
  final String? message;
}

class VpnStarting extends VpnState {
  const VpnStarting();
}

class VpnStarted extends VpnState {
  const VpnStarted();
}

class VpnStopping extends VpnState {
  const VpnStopping();
}

class VpnError extends VpnState {
  const VpnError(this.message);
  final String message;
}

class TrafficStats {
  const TrafficStats({
    this.uplinkBytesPerSec = 0,
    this.downlinkBytesPerSec = 0,
  });
  final int uplinkBytesPerSec;
  final int downlinkBytesPerSec;
}

abstract interface class VpnCore {
  Future<void> init();

  /// Start with a complete sing-box JSON config.
  Future<void> start(String configJson);
  Future<void> stop();
  Stream<VpnState> get stateStream;
  Stream<TrafficStats> get trafficStream;
  Stream<List<String>> get logsStream;
  Future<String> coreVersion();

  /// False where flutter_sing_box has no core (Linux in 4.4.0).
  bool get isSupportedPlatform;

  /// Non-null when init failed / core files missing; UI shows it plainly.
  String? get initError;
}
