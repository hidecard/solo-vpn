import 'package:flutter/material.dart';
import 'package:solo_vpn_logic/solo_vpn_logic.dart';

import '../state/app_state.dart';
import 'strings.dart';

class SubscriptionsScreen extends StatelessWidget {
  const SubscriptionsScreen({super.key, required this.state, required this.s});
  final AppState state;
  final S s;

  Future<void> _add(BuildContext context) async {
    final url = TextEditingController();
    final name = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(s.addSubscription),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: url,
              autofocus: true,
              keyboardType: TextInputType.url,
              decoration: InputDecoration(labelText: s.subUrl),
            ),
            TextField(
              controller: name,
              decoration: InputDecoration(labelText: s.subName),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(s.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(s.add),
          ),
        ],
      ),
    );
    if (ok != true || url.text.trim().isEmpty) return;
    final success = await state.addSubscription(url.text, name.text);
    if (!success && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${s.updateFailed}: ${state.lastError ?? ''}')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (state.busy) const LinearProgressIndicator(),
        Expanded(
          child: state.subscriptions.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(s.emptyBody, textAlign: TextAlign.center),
                  ),
                )
              : ListView.builder(
                  itemCount: state.subscriptions.length,
                  itemBuilder: (context, i) {
                    final sub = state.subscriptions[i];
                    final count = state.nodes
                        .where((n) => n.subscriptionId == sub.id)
                        .length;
                    final info = sub.userInfo;
                    final updated = sub.lastUpdated == null
                        ? s.never
                        : sub.lastUpdated!
                              .toLocal()
                              .toString()
                              .split('.')
                              .first;
                    return Card(
                      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                      child: ListTile(
                        leading: const Icon(Icons.cloud_outlined),
                        title: Text(sub.name),
                        subtitle: Text(
                          [
                            sub.url,
                            '$count ${s.nodesCount}',
                            '${s.lastUpdated}: $updated',
                            if (info != null)
                              '${s.trafficUsed}: ${formatBytes(info.used)} / ${info.total > 0 ? formatBytes(info.total) : '∞'}',
                            if (info?.expire != null)
                              '${s.expires}: ${info!.expire!.toLocal().toString().split(' ').first}',
                          ].join('\n'),
                        ),
                        isThreeLine: true,
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            IconButton(
                              icon: const Icon(Icons.refresh),
                              tooltip: s.update,
                              onPressed: state.busy
                                  ? null
                                  : () async {
                                      final ok = await state.updateSubscription(
                                        sub,
                                      );
                                      if (!ok && context.mounted) {
                                        ScaffoldMessenger.of(
                                          context,
                                        ).showSnackBar(
                                          SnackBar(
                                            content: Text(
                                              '${s.updateFailed}: ${state.lastError ?? ''}',
                                            ),
                                          ),
                                        );
                                      }
                                    },
                            ),
                            IconButton(
                              icon: const Icon(Icons.delete_outline),
                              tooltip: s.delete,
                              onPressed: () => state.deleteSubscription(sub),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: FilledButton.icon(
            onPressed: () => _add(context),
            icon: const Icon(Icons.add),
            label: Text(s.addSubscription),
          ),
        ),
      ],
    );
  }
}
