import 'dart:convert';

import 'link_parser.dart';
import 'node.dart';

enum SubscriptionFormat {
  base64Links,
  plainLinks,
  clashYaml,
  singBoxJson,
  unknown,
}

class SubscriptionParseResult {
  const SubscriptionParseResult(this.nodes, this.format);
  final List<ProxyNode> nodes;
  final SubscriptionFormat format;
}

bool _looksLikeLink(String s) => RegExp(
  r'^(vless|vmess|trojan|ss|hysteria2|hy2|tuic)://',
  caseSensitive: false,
).hasMatch(s.trim());

List<ProxyNode> _parseLinkLines(String text, String? sub) => text
    .split(RegExp(r'\r?\n'))
    .map((l) => parseLink(l, subscriptionId: sub))
    .whereType<ProxyNode>()
    .toList();

String? _tryB64(String s) {
  try {
    var t = s.trim().replaceAll(RegExp(r'\s'), '');
    t = t.replaceAll('-', '+').replaceAll('_', '/');
    while (t.length % 4 != 0) {
      t += '=';
    }
    return utf8.decode(base64.decode(t));
  } catch (_) {
    return null;
  }
}

/// Detect format and parse a subscription body.
SubscriptionParseResult parseSubscription(
  String body, {
  String? subscriptionId,
}) {
  final text = body.trim();
  if (text.isEmpty) {
    return const SubscriptionParseResult([], SubscriptionFormat.unknown);
  }
  // sing-box JSON
  if (text.startsWith('{')) {
    try {
      final nodes = parseSingBoxJson(text, subscriptionId: subscriptionId);
      if (nodes.isNotEmpty) {
        return SubscriptionParseResult(nodes, SubscriptionFormat.singBoxJson);
      }
    } catch (_) {}
  }
  // Clash YAML
  if (RegExp(r'^proxies\s*:', multiLine: true).hasMatch(text)) {
    final nodes = parseClashYaml(text, subscriptionId: subscriptionId);
    if (nodes.isNotEmpty) {
      return SubscriptionParseResult(nodes, SubscriptionFormat.clashYaml);
    }
  }
  // Plain links
  if (text.split(RegExp(r'\r?\n')).any(_looksLikeLink)) {
    return SubscriptionParseResult(
      _parseLinkLines(text, subscriptionId),
      SubscriptionFormat.plainLinks,
    );
  }
  // Base64 of link list
  final decoded = _tryB64(text);
  if (decoded != null && decoded.split(RegExp(r'\r?\n')).any(_looksLikeLink)) {
    return SubscriptionParseResult(
      _parseLinkLines(decoded, subscriptionId),
      SubscriptionFormat.base64Links,
    );
  }
  return const SubscriptionParseResult([], SubscriptionFormat.unknown);
}

/// sing-box JSON subset: top-level `outbounds` array.
List<ProxyNode> parseSingBoxJson(String text, {String? subscriptionId}) {
  final j = jsonDecode(text) as Map<String, dynamic>;
  final outbounds = (j['outbounds'] as List?) ?? const [];
  final nodes = <ProxyNode>[];
  for (final raw in outbounds) {
    if (raw is! Map) continue;
    final o = raw.cast<String, dynamic>();
    final proto = protocolFromName('${o['type'] ?? ''}');
    if (proto == null) continue; // selector/direct/block/dns skipped
    final tls = (o['tls'] as Map?)?.cast<String, dynamic>();
    final reality = (tls?['reality'] as Map?)?.cast<String, dynamic>();
    final transport = (o['transport'] as Map?)?.cast<String, dynamic>();
    final headers = (transport?['headers'] as Map?)?.cast<String, dynamic>();
    nodes.add(
      ProxyNode(
        name: '${o['tag'] ?? o['server'] ?? 'Node'}',
        protocol: proto,
        server: '${o['server'] ?? ''}',
        port: (o['server_port'] as num?)?.toInt() ?? 443,
        uuid: o['uuid'] as String?,
        password: o['password'] as String?,
        method: o['method'] as String?,
        alterId: (o['alter_id'] as num?)?.toInt() ?? 0,
        security: o['security'] as String?,
        flow: o['flow'] as String?,
        transport: '${transport?['type'] ?? 'tcp'}',
        host: headers?['Host'] as String? ?? headers?['host'] as String?,
        path: transport?['path'] as String?,
        serviceName: transport?['service_name'] as String?,
        tls: tls?['enabled'] == true,
        sni: tls?['server_name'] as String?,
        alpn: (tls?['alpn'] as List?)?.map((e) => '$e').toList() ?? const [],
        insecure: tls?['insecure'] == true,
        realityPublicKey: reality?['public_key'] as String?,
        realityShortId: reality?['short_id'] as String?,
        fingerprint: (tls?['utls'] as Map?)?['fingerprint'] as String?,
        congestionControl: o['congestion_control'] as String?,
        udpRelayMode: o['udp_relay_mode'] as String?,
        subscriptionId: subscriptionId,
      ),
    );
  }
  return nodes;
}

// ---------------------------------------------------------------------------
// Clash YAML subset: hand-rolled parser for the `proxies:` list of maps.
// Supports `- name: x` items, scalar values, flow lists `[a, b]`, and one
// level of nested maps (ws-opts / grpc-opts / reality-opts). Not a general
// YAML parser — deliberately scoped to common subscription output.
// ---------------------------------------------------------------------------

String _scalar(String v) {
  var t = v.trim();
  if ((t.startsWith('"') && t.endsWith('"')) ||
      (t.startsWith("'") && t.endsWith("'"))) {
    t = t.substring(1, t.length - 1);
  }
  return t;
}

List<Map<String, Object?>> _clashProxyMaps(String text) {
  final lines = text.split(RegExp(r'\r?\n'));
  final items = <Map<String, Object?>>[];
  var inProxies = false;
  Map<String, Object?>? current;
  // Stack of (indent, map) for nested maps like ws-opts > headers.
  var stack = <(int, Map<String, Object?>)>[];
  int? itemIndent;

  for (final line in lines) {
    if (line.trim().isEmpty || line.trim().startsWith('#')) continue;
    final indent = line.length - line.trimLeft().length;
    final content = line.trim();
    if (!inProxies) {
      if (RegExp(r'^proxies\s*:').hasMatch(content)) inProxies = true;
      continue;
    }
    if (indent == 0 && !content.startsWith('-')) break;
    if (content.startsWith('- ') || content == '-') {
      itemIndent ??= indent;
      if (indent == itemIndent) {
        current = {};
        items.add(current);
        stack = [(indent, current)];
        final rest = content.substring(1).trim();
        if (rest.isEmpty) continue;
        if (rest.startsWith('{')) {
          for (final pair
              in rest.replaceAll(RegExp(r'^\{|\}$'), '').split(',')) {
            final kv = pair.split(':');
            if (kv.length >= 2) {
              current[_scalar(kv[0])] = _scalar(kv.sublist(1).join(':'));
            }
          }
          continue;
        }
        final kv = _splitKey(rest);
        if (kv != null) current[kv.$1] = kv.$2;
        continue;
      }
    }
    if (current == null) continue;
    final kv = _splitKey(content);
    if (kv == null) continue;
    final (key, value) = kv;
    while (stack.length > 1 && indent <= stack.last.$1) {
      stack.removeLast();
    }
    final parent = stack.last.$2;
    if (value.isEmpty) {
      final child = <String, Object?>{};
      parent[key] = child;
      stack.add((indent, child));
    } else {
      parent[key] = value;
    }
  }
  return items;
}

(String, String)? _splitKey(String s) {
  final i = s.indexOf(':');
  if (i <= 0) return null;
  return (_scalar(s.substring(0, i)), _scalar(s.substring(i + 1)));
}

String? _str(Map<String, Object?> m, String k) {
  final v = m[k];
  return (v == null || '$v'.isEmpty) ? null : '$v';
}

bool _bool(Map<String, Object?> m, String k) => m[k] == 'true' || m[k] == true;

List<String> _list(Map<String, Object?> m, String k) {
  final v = m[k];
  if (v == null) return const [];
  final t = '$v'.trim();
  if (t.startsWith('[')) {
    return t
        .replaceAll(RegExp(r'^\[|\]$'), '')
        .split(',')
        .map((e) => _scalar(e))
        .where((e) => e.isNotEmpty)
        .toList();
  }
  return [t];
}

List<ProxyNode> parseClashYaml(String text, {String? subscriptionId}) {
  final nodes = <ProxyNode>[];
  for (final m in _clashProxyMaps(text)) {
    final proto = protocolFromName(_str(m, 'type') ?? '');
    if (proto == null) continue;
    final wsOpts = (m['ws-opts'] as Map?)?.cast<String, Object?>() ?? const {};
    final grpcOpts =
        (m['grpc-opts'] as Map?)?.cast<String, Object?>() ?? const {};
    final realityOpts =
        (m['reality-opts'] as Map?)?.cast<String, Object?>() ?? const {};
    final headers =
        (wsOpts['headers'] as Map?)?.cast<String, Object?>() ?? const {};
    final network = _str(m, 'network') ?? 'tcp';
    nodes.add(
      ProxyNode(
        name: _str(m, 'name') ?? _str(m, 'server') ?? 'Node',
        protocol: proto,
        server: _str(m, 'server') ?? '',
        port: int.tryParse(_str(m, 'port') ?? '') ?? 443,
        uuid: _str(m, 'uuid'),
        password: _str(m, 'password'),
        method: _str(m, 'cipher'),
        alterId: int.tryParse(_str(m, 'alterId') ?? '') ?? 0,
        security: _str(m, 'cipher'),
        flow: _str(m, 'flow'),
        transport: network,
        host: _str(headers, 'Host') ?? _str(m, 'host'),
        path: _str(wsOpts, 'path') ?? _str(m, 'path'),
        serviceName: _str(grpcOpts, 'grpc-service-name'),
        tls: _bool(m, 'tls') || proto == ProxyProtocol.trojan,
        sni: _str(m, 'sni') ?? _str(m, 'servername'),
        alpn: _list(m, 'alpn'),
        insecure: _bool(m, 'skip-cert-verify'),
        realityPublicKey: _str(realityOpts, 'public-key'),
        realityShortId: _str(realityOpts, 'short-id'),
        fingerprint: _str(m, 'client-fingerprint'),
        congestionControl: _str(m, 'congestion-controller'),
        subscriptionId: subscriptionId,
      ),
    );
  }
  return nodes;
}
