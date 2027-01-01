import 'package:flutter/material.dart';
import 'package:mmkv/mmkv.dart';

import 'core/vpn_core.dart';
import 'core/vpn_core_singbox.dart';
import 'state/app_state.dart';
import 'ui/home_screen.dart';
import 'ui/nodes_screen.dart';
import 'ui/settings_screen.dart';
import 'ui/strings.dart';
import 'ui/subscriptions_screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Dart-side MMKV must initialize too (plugin example main.dart); without
  // it CoreStorage hand-off keys never reach the native VPN process and
  // start fails with using_config.json missing.
  try {
    await MMKV.initialize();
  } catch (_) {
    // Non-Android / unsupported: core init surfaces its own error state.
  }
  final core = SingBoxVpnCore();
  final state = AppState(core);
  await state.load();
  runApp(SoloVpnApp(state: state));
  // Init after runApp: flutter_sing_box init needs the Android Activity
  // binding, which is not ready during main() (NO_ACTIVITY on device).
  core.init();
}

class SoloVpnApp extends StatelessWidget {
  const SoloVpnApp({super.key, required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: state,
      builder: (context, _) => MaterialApp(
        title: 'Solo VPN',
        debugShowCheckedModeBanner: false,
        themeMode: ThemeMode.system,
        theme: ThemeData(
          useMaterial3: true,
          colorSchemeSeed: const Color(0xFF0E7C66),
        ),
        darkTheme: ThemeData(
          useMaterial3: true,
          brightness: Brightness.dark,
          colorSchemeSeed: const Color(0xFF0E7C66),
        ),
        home: Shell(state: state),
      ),
    );
  }
}

class Shell extends StatefulWidget {
  const Shell({super.key, required this.state});
  final AppState state;

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final state = widget.state;
    final s = S(state.language);
    final titles = [s.home, s.nodes, s.subscriptions, s.settings];
    final pages = [
      HomeScreen(state: state, s: s, goTo: (i) => setState(() => _index = i)),
      NodesScreen(state: state, s: s),
      SubscriptionsScreen(state: state, s: s),
      SettingsScreen(state: state, s: s),
    ];
    final destinations = [
      (Icons.home_outlined, Icons.home, s.home),
      (Icons.dns_outlined, Icons.dns, s.nodes),
      (Icons.cloud_outlined, Icons.cloud, s.subscriptions),
      (Icons.settings_outlined, Icons.settings, s.settings),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 840;
        final body = IndexedStack(index: _index, children: pages);
        if (wide) {
          return Scaffold(
            appBar: AppBar(title: Text('Solo VPN · ${titles[_index]}')),
            body: Row(
              children: [
                NavigationRail(
                  selectedIndex: _index,
                  onDestinationSelected: (i) => setState(() => _index = i),
                  labelType: NavigationRailLabelType.all,
                  destinations: [
                    for (final d in destinations)
                      NavigationRailDestination(
                        icon: Icon(d.$1),
                        selectedIcon: Icon(d.$2),
                        label: Text(d.$3),
                      ),
                  ],
                ),
                const VerticalDivider(width: 1),
                Expanded(child: body),
              ],
            ),
          );
        }
        return Scaffold(
          appBar: AppBar(title: Text('Solo VPN · ${titles[_index]}')),
          body: body,
          bottomNavigationBar: NavigationBar(
            selectedIndex: _index,
            onDestinationSelected: (i) => setState(() => _index = i),
            destinations: [
              for (final d in destinations)
                NavigationDestination(
                  icon: Icon(d.$1),
                  selectedIcon: Icon(d.$2),
                  label: d.$3,
                ),
            ],
          ),
        );
      },
    );
  }
}

// Re-exported for tests that build a fake core.
typedef VpnCoreAlias = VpnCore;
