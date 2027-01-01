import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:solo_vpn/core/vpn_core.dart';
import 'package:solo_vpn/main.dart';
import 'package:solo_vpn/state/app_state.dart';

class FakeVpnCore implements VpnCore {
  final _state = StreamController<VpnState>.broadcast();
  @override Future<void> init() async {}
  @override Future<void> start(String c) async => _state.add(const VpnStarted());
  @override Future<void> stop() async => _state.add(const VpnStopped());
  @override Stream<VpnState> get stateStream => _state.stream;
  @override Stream<TrafficStats> get trafficStream => const Stream.empty();
  @override
  Stream<List<String>> get logsStream => const Stream.empty();
  @override Future<String> coreVersion() async => 'test';
  @override bool get isSupportedPlatform => true;
  @override String? get initError => null;
}

void main() {
  for (final size in [const Size(390, 844), const Size(1280, 800)]) {
    for (final brightness in [Brightness.light, Brightness.dark]) {
      testWidgets('layout $size $brightness no overflow', (tester) async {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1.0;
        tester.platformDispatcher.platformBrightnessTestValue = brightness;
        addTearDown(tester.view.reset);
        SharedPreferences.setMockInitialValues({});
        final state = AppState(FakeVpnCore());
        await state.load();
        await tester.pumpWidget(SoloVpnApp(state: state));
        await tester.pump();
        expect(tester.takeException(), isNull);
        // Visit every destination.
        for (final icon in [Icons.dns_outlined, Icons.subscriptions_outlined, Icons.settings_outlined, Icons.home_outlined]) {
          final f = find.byIcon(icon);
          if (f.evaluate().isNotEmpty) {
            await tester.tap(f.first);
            await tester.pump();
            expect(tester.takeException(), isNull, reason: '$icon at $size $brightness');
          }
        }
      });
    }
  }
}
