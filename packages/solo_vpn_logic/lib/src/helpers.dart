import 'node.dart';

/// Sort by latency ascending; unknown (null / negative) latencies go last,
/// ties keep name order for a stable UI.
List<ProxyNode> sortByLatency(
  List<ProxyNode> nodes,
  Map<String, int?> latencyMs,
) {
  final copy = [...nodes];
  copy.sort((a, b) {
    final la = latencyMs[a.id];
    final lb = latencyMs[b.id];
    final va = (la == null || la < 0) ? 1 << 30 : la;
    final vb = (lb == null || lb < 0) ? 1 << 30 : lb;
    if (va != vb) return va.compareTo(vb);
    return a.name.toLowerCase().compareTo(b.name.toLowerCase());
  });
  return copy;
}

List<ProxyNode> filterNodes(
  List<ProxyNode> nodes, {
  String query = '',
  ProxyProtocol? protocol,
  Set<String> favouriteIds = const {},
  bool favouritesOnly = false,
}) {
  final q = query.trim().toLowerCase();
  return nodes.where((n) {
    if (protocol != null && n.protocol != protocol) return false;
    if (favouritesOnly && !favouriteIds.contains(n.id)) return false;
    if (q.isEmpty) return true;
    return n.name.toLowerCase().contains(q) ||
        n.server.toLowerCase().contains(q) ||
        n.protocol.label.toLowerCase().contains(q);
  }).toList();
}
