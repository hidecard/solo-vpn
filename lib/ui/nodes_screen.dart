import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:solo_vpn_logic/solo_vpn_logic.dart';

import '../state/app_state.dart';
import 'strings.dart';

class NodesScreen extends StatefulWidget {
  const NodesScreen({super.key, required this.state, required this.s});
  final AppState state;
  final S s;

  @override
  State<NodesScreen> createState() => _NodesScreenState();
}

class _NodesScreenState extends State<NodesScreen> {
  String _query = '';
  ProxyProtocol? _protocol;
  bool _favouritesOnly = false;
  bool _sortByLatency = false;

  AppState get state => widget.state;
  S get s => widget.s;

  Future<void> _addManual() async {
    final controller = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(s.addManually),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLines: 3,
          decoration: InputDecoration(labelText: s.pasteLink),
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
    if (ok != true || !mounted) return;
    if (!state.addManualLink(controller.text)) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(s.invalidLink)));
    }
  }

  @override
  Widget build(BuildContext context) {
    var nodes = filterNodes(
      state.nodes,
      query: _query,
      protocol: _protocol,
      favouriteIds: state.favouriteIds,
      favouritesOnly: _favouritesOnly,
    );
    if (_sortByLatency) nodes = sortByLatency(nodes, state.latencyMs);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: SearchBar(
            hintText: s.search,
            leading: const Icon(Icons.search),
            onChanged: (v) => setState(() => _query = v),
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              FilterChip(
                label: Text(s.all),
                selected: _protocol == null && !_favouritesOnly,
                onSelected: (_) => setState(() {
                  _protocol = null;
                  _favouritesOnly = false;
                }),
              ),
              const SizedBox(width: 8),
              FilterChip(
                avatar: const Icon(Icons.star_outline, size: 18),
                label: Text(s.favourites),
                selected: _favouritesOnly,
                onSelected: (v) => setState(() => _favouritesOnly = v),
              ),
              for (final p in ProxyProtocol.values) ...[
                const SizedBox(width: 8),
                FilterChip(
                  label: Text(p.label),
                  selected: _protocol == p,
                  onSelected: (v) => setState(() => _protocol = v ? p : null),
                ),
              ],
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          child: Row(
            children: [
              Flexible(
                child: TextButton.icon(
                  onPressed: state.nodes.isEmpty ? null : () => state.pingAll(),
                  icon: const Icon(Icons.speed_outlined),
                  label: Text(s.pingAll, overflow: TextOverflow.ellipsis),
                ),
              ),
              const Spacer(),
              Flexible(
                child: Text(
                  s.sortByLatency,
                  textAlign: TextAlign.end,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              Switch(
                value: _sortByLatency,
                onChanged: (v) => setState(() => _sortByLatency = v),
              ),
            ],
          ),
        ),
        Expanded(
          child: nodes.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(s.emptyBody, textAlign: TextAlign.center),
                  ),
                )
              : ListView.builder(
                  itemCount: nodes.length,
                  itemBuilder: (context, i) {
                    final node = nodes[i];
                    final latency = state.latencyMs[node.id];
                    final selected = state.selectedNode?.id == node.id;
                    final sub = state.subscriptionOf(node);
                    return ListTile(
                      leading: Icon(
                        selected
                            ? Icons.radio_button_checked
                            : Icons.radio_button_unchecked,
                      ),
                      title: Text(node.name),
                      subtitle: Text(
                        '${node.protocol.label} · ${node.server}:${node.port} · ${sub?.name ?? s.manual}',
                      ),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (latency != null)
                            Text(latency < 0 ? '—' : '$latency ms'),
                          IconButton(
                            icon: Icon(
                              state.favouriteIds.contains(node.id)
                                  ? Icons.star
                                  : Icons.star_border,
                            ),
                            onPressed: () => state.toggleFavourite(node),
                          ),
                          PopupMenuButton<String>(
                            onSelected: (v) async {
                              if (v == 'ping') await state.pingNode(node);
                              if (v == 'copy') {
                                if (node.rawLink == null) {
                                  if (context.mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text(s.noLink)),
                                    );
                                  }
                                } else {
                                  await Clipboard.setData(
                                    ClipboardData(text: node.rawLink!),
                                  );
                                  if (context.mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text(s.copied)),
                                    );
                                  }
                                }
                              }
                            },
                            itemBuilder: (_) => [
                              PopupMenuItem(value: 'ping', child: Text(s.ping)),
                              PopupMenuItem(
                                value: 'copy',
                                child: Text(s.copyLink),
                              ),
                            ],
                          ),
                        ],
                      ),
                      onTap: () => state.selectNode(node),
                    );
                  },
                ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: FilledButton.icon(
            onPressed: _addManual,
            icon: const Icon(Icons.add_link),
            label: Text(s.addManually),
          ),
        ),
      ],
    );
  }
}
