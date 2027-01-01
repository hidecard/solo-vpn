import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:solo_vpn/core/vpn_core.dart';
import 'package:solo_vpn/main.dart';
import 'package:solo_vpn/state/app_state.dart';

class FakeVpnCore implements VpnCore {
  final _state = StreamController<VpnState>.broadcast();
  @override
  Future<void> init() async {}
  @override
  Future<void> start(String configJson) async => _state.add(const VpnStarted());
  @override
  Future<void> stop() async => _state.add(const VpnStopped());
  @override
  Stream<VpnState> get stateStream => _state.stream;
  @override
  Stream<TrafficStats> get trafficStream => const Stream.empty();
  @override
  Stream<List<String>> get logsStream => const Stream.empty();
  @override
  Future<String> coreVersion() async => 'test';
  @override
  bool get isSupportedPlatform => true;
  @override
  String? get initError => null;
}

void main() {
  testWidgets('empty state shows, connect disabled without a node', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final state = AppState(FakeVpnCore());
    await state.load();
    await tester.pumpWidget(SoloVpnApp(state: state));
    await tester.pump();

    // Burmese default: empty-state title + explanation, no fake nodes.
    expect(find.text('ဆာဗာ မရှိသေးပါ'), findsOneWidget);
    expect(find.byIcon(Icons.shield_outlined), findsOneWidget);
    // Connect button present but disabled (no node selected).
    final connect = tester.widget<FilledButton>(
      find.ancestor(
        of: find.byIcon(Icons.link),
        matching: find.byType(FilledButton),
      ),
    );
    expect(connect.onPressed, isNull);
  });
}
