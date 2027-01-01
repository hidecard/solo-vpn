import 'package:flutter/material.dart';
import 'package:solo_vpn_logic/solo_vpn_logic.dart';

import '../core/vpn_core.dart';
import '../state/app_state.dart';
import 'strings.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({
    super.key,
    required this.state,
    required this.s,
    required this.goTo,
  });
  final AppState state;
  final S s;
  final void Function(int index) goTo;

  @override
  Widget build(BuildContext context) {
    final node = state.selectedNode;
    final vpn = state.vpnState;
    final connected = vpn is VpnStarted;
    final busy = vpn is VpnStarting || vpn is VpnStopping;
    final supported = state.core.isSupportedPlatform;
    final initError = state.core.initError;
    final scheme = Theme.of(context).colorScheme;

    final statusText = switch (vpn) {
      VpnStarted() => s.connected,
      VpnStarting() => s.connecting,
      VpnStopping() => s.disconnecting,
      VpnError(:final message) => '${s.error}: $message',
      VpnStopped(:final message) =>
        message == null || message.isEmpty
            ? s.disconnected
            : '${s.error}: $message',
    };

    final sub = node == null ? null : state.subscriptionOf(node);
    final info = sub?.userInfo;

    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 24),
        Center(
          child: FilledButton(
            style: FilledButton.styleFrom(
              shape: const CircleBorder(),
              padding: const EdgeInsets.all(44),
              backgroundColor: connected
                  ? scheme.primary
                  : scheme.surfaceContainerHighest,
              foregroundColor: connected
                  ? scheme.onPrimary
                  : scheme.onSurfaceVariant,
            ),
            onPressed: (node == null || !supported || busy)
                ? null
                : () => state.toggleConnection(),
            child: busy
                ? const SizedBox(
                    width: 56,
                    height: 56,
                    child: CircularProgressIndicator(),
                  )
                : Icon(
                    connected ? Icons.shield : Icons.shield_outlined,
                    size: 56,
                  ),
          ),
        ),
        const SizedBox(height: 16),
        Center(
          child: Text(
            statusText,
            style: Theme.of(context).textTheme.titleLarge,
            textAlign: TextAlign.center,
          ),
        ),
        const SizedBox(height: 8),
        Center(
          child: Text(
            node == null
                ? s.noNodeSelected
                : '${node.name} · ${node.protocol.label}',
            style: Theme.of(context).textTheme.bodyLarge,
            textAlign: TextAlign.center,
          ),
        ),
        const SizedBox(height: 16),
        Center(
          child: FilledButton.tonalIcon(
            onPressed: (node == null || !supported || busy)
                ? null
                : () => state.toggleConnection(),
            icon: Icon(connected ? Icons.link_off : Icons.link),
            label: Text(connected ? s.disconnect : s.connect),
          ),
        ),
        if (!supported) ...[
          const SizedBox(height: 24),
          Card(
            child: ListTile(
              leading: const Icon(Icons.info_outline),
              title: Text(s.coreUnsupported),
            ),
          ),
        ] else if (initError != null && !connected) ...[
          const SizedBox(height: 24),
          Card(
            child: ListTile(
              leading: const Icon(Icons.warning_amber_outlined),
              title: Text(s.coreNotReady),
              subtitle: Text(initError),
            ),
          ),
        ],
        if (node == null) ...[
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    s.emptyTitle,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  Text(s.emptyBody),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    children: [
                      FilledButton(
                        onPressed: () => goTo(2),
                        child: Text(s.addSubscription),
                      ),
                      OutlinedButton(
                        onPressed: () => goTo(1),
                        child: Text(s.addManually),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
        if (connected) ...[
          const SizedBox(height: 24),
          Row(
            children: [
              Expanded(
                child: Card(
                  child: ListTile(
                    leading: const Icon(Icons.arrow_upward),
                    title: Text(s.upload),
                    subtitle: Text(
                      '${formatBytes(state.traffic.uplinkBytesPerSec)}/s',
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Card(
                  child: ListTile(
                    leading: const Icon(Icons.arrow_downward),
                    title: Text(s.download),
                    subtitle: Text(
                      '${formatBytes(state.traffic.downlinkBytesPerSec)}/s',
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
        if (state.coreLogs.isNotEmpty) ...[
          const SizedBox(height: 24),
          Card(
            child: ExpansionTile(
              leading: const Icon(Icons.terminal_outlined),
              title: const Text('Core logs'),
              children: [
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: SelectableText(
                    state.coreLogs.reversed.take(30).join('\n'),
                    style: const TextStyle(fontSize: 11),
                  ),
                ),
              ],
            ),
          ),
        ],
        if (info != null) ...[
          const SizedBox(height: 24),
          Card(
            child: ListTile(
              leading: const Icon(Icons.data_usage_outlined),
              title: Text(
                '${s.trafficUsed}: ${formatBytes(info.used)} / ${info.total > 0 ? formatBytes(info.total) : '∞'}',
              ),
              subtitle: info.expire == null
                  ? null
                  : Text(
                      '${s.expires}: ${info.expire!.toLocal().toString().split(' ').first}',
                    ),
            ),
          ),
        ],
      ],
    );
  }
}
