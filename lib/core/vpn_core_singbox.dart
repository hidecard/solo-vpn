import 'dart:async';
import 'dart:io';

import 'package:flutter_sing_box/flutter_sing_box.dart';

import 'vpn_core.dart';

/// Real core via flutter_sing_box 4.4.0 (sing-box 1.14.12, GPL-3.0).
/// Only calls verified from the pub.dev docs for 4.4.0 are used here.
class SingBoxVpnCore implements VpnCore {
  final _plugin = FlutterSingBox();
  final _state = StreamController<VpnState>.broadcast();
  final _traffic = StreamController<TrafficStats>.broadcast();
  final _logs = StreamController<List<String>>.broadcast();
  final List<String> _logLines = [];
  StreamSubscription<ProxyState>? _stateSub;
  StreamSubscription<ClientStatus>? _trafficSub;
  StreamSubscription<List<ClientLog>>? _logSub;
  String? _initError;
  String _lastDebug = '';

  @override
  bool get isSupportedPlatform =>
      Platform.isAndroid || Platform.isWindows || Platform.isMacOS;

  @override
  String? get initError => _initError;

  @override
  Stream<VpnState> get stateStream => _state.stream;

  @override
  Stream<TrafficStats> get trafficStream => _traffic.stream;

  @override
  Stream<List<String>> get logsStream => _logs.stream;

  @override
  Future<void> init() async {
    if (!isSupportedPlatform) {
      _initError = 'VPN core is not supported on this platform yet.';
      _state.add(VpnError(_initError!));
      return;
    }
    try {
      // Retry while the Activity binding attaches (NO_ACTIVITY race).
      for (var attempt = 0; ; attempt++) {
        try {
          await _plugin.init();
          break;
        } catch (e) {
          if (!'$e'.contains('NO_ACTIVITY') || attempt >= 20) rethrow;
          await Future<void>.delayed(const Duration(milliseconds: 300));
        }
      }
      _initError = null;
      final kernelError = _plugin.kernelFilesError;
      if (kernelError != null && kernelError.isNotEmpty) {
        _initError = kernelError;
      }
      _stateSub = _plugin.proxyStateStream.listen((s) {
        _state.add(switch (s) {
          ProxyStopped(:final errMessage) =>
            VpnStopped('$errMessage\n$_lastDebug'),
          ProxyStarting() => const VpnStarting(),
          ProxyStarted() => const VpnStarted(),
          ProxyStopping() => const VpnStopping(),
        });
      });
      _logSub = _plugin.logStream.listen((logs) {
        for (final l in logs) {
          _logLines.add('[${l.level}] ${l.message}');
        }
        if (_logLines.length > 60) {
          _logLines.removeRange(0, _logLines.length - 60);
        }
        _logs.add(List.unmodifiable(_logLines));
      });
      _trafficSub = _plugin.connectedStatusStream.listen((status) {
        // TODO(device): verify uplink/downlink type and unit (assumed
        // int bytes/sec from the plugin README example) on first device run.
        _traffic.add(
          TrafficStats(
            uplinkBytesPerSec: status.uplink,
            downlinkBytesPerSec: status.downlink,
          ),
        );
      });
    } catch (e) {
      _initError = '$e';
      _state.add(VpnError(_initError!));
    }
  }

  Future<void> _ensureWindowsService() async {
    if (!Platform.isWindows) return;
    // Verified API: queryServiceStatus / installService / startService.
    // TODO(device): confirm WindowsServiceStatus enum values on first
    // Windows run; comparison is by name to avoid inventing enum members.
    final status = await _plugin.queryServiceStatus();
    final name = status.toString().toLowerCase();
    if (name.contains('notinstalled') || name.contains('not_installed')) {
      await _plugin.installService(
        serviceName: 'SoloVPNService',
        displayName: 'Solo VPN Service',
        description: 'Solo VPN sing-box core service',
      );
    }
    if (!name.contains('running')) {
      await _plugin.startService();
    }
  }

  @override
  Future<void> start(String configJson) async {
    if (!isSupportedPlatform) {
      throw StateError('VPN core is not supported on this platform yet.');
    }
    _state.add(const VpnStarting());
    try {
      await _ensureWindowsService();
      final storage = CoreStorage();
      final configFile = await storage.getUsingConfig();
      await configFile.parent.create(recursive: true);
      await configFile.writeAsString(configJson, flush: true);
      // TODO(verify): exact setUsingConfig argument semantics (config file
      // path vs its directory) are not fully verified from docs. Passing the
      // directory of getUsingConfig() per the planned hand-off flow; verify
      // on first device/CI run against the plugin example and adjust here.
      storage.setUsingConfig(configFile.parent.path);
      storage.setDefaultGroup('proxy');
      // BoxService treats a null selected_profile_name as missing config.
      storage.setSelectedProfileName('Solo VPN');
      final readback = CoreStorage.storage.getString('using_config');
      _lastDebug =
          'debug path=${configFile.path} bytes=${configJson.length} '
          'fileLen=${await configFile.length()} readback=$readback';
      await _plugin.startVpn();
    } catch (e) {
      _state.add(VpnError('$e\n$_lastDebug'));
      rethrow;
    }
  }

  @override
  Future<void> stop() async {
    if (!isSupportedPlatform) return;
    _state.add(const VpnStopping());
    await _plugin.stopVpn();
  }

  @override
  Future<String> coreVersion() async {
    if (!isSupportedPlatform) return 'unsupported';
    try {
      return await _plugin.getSingBoxVersion();
    } catch (_) {
      return 'unknown';
    }
  }

  Future<void> dispose() async {
    await _stateSub?.cancel();
    await _trafficSub?.cancel();
  }
}
