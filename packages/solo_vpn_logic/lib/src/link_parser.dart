import 'dart:convert';

import 'node.dart';

String _b64decode(String s) {
  var t = s.trim().replaceAll('-', '+').replaceAll('_', '/');
  while (t.length % 4 != 0) {
    t += '=';
  }
  return utf8.decode(base64.decode(t));
}

bool _truthy(String? v) => v == '1' || v?.toLowerCase() == 'true';

List<String> _alpn(String? v) => (v == null || v.isEmpty)
    ? const []
    : v.split(',').map((e) => e.trim()).toList();

String _name(Uri uri, String fallback) {
  final f = uri.fragment;
  if (f.isEmpty) return fallback;
  try {
    return Uri.decodeComponent(f);
  } catch (_) {
    return f;
  }
}

/// Parse one share link. Returns null for unsupported/malformed links.
ProxyNode? parseLink(String link, {String? subscriptionId}) {
  final raw = link.trim();
  if (raw.isEmpty) return null;
  try {
    final lower = raw.toLowerCase();
    if (lower.startsWith('vmess://')) return _vmess(raw, subscriptionId);
    if (lower.startsWith('ss://')) return _ss(raw, subscriptionId);
    final uri = Uri.parse(raw);
    return switch (uri.scheme.toLowerCase()) {
      'vless' => _vless(uri, raw, subscriptionId),
      'trojan' => _trojan(uri, raw, subscriptionId),
      'hysteria2' || 'hy2' => _hysteria2(uri, raw, subscriptionId),
      'tuic' => _tuic(uri, raw, subscriptionId),
      _ => null,
    };
  } catch (_) {
    return null;
  }
}

ProxyNode? _vless(Uri uri, String raw, String? sub) {
  if (uri.host.isEmpty || uri.userInfo.isEmpty) return null;
  final q = uri.queryParameters;
  final security = q['security'] ?? 'none';
  return ProxyNode(
    name: _name(uri, uri.host),
    protocol: ProxyProtocol.vless,
    server: uri.host,
    port: uri.hasPort ? uri.port : 443,
    uuid: Uri.decodeComponent(uri.userInfo),
    flow: (q['flow']?.isEmpty ?? true) ? null : q['flow'],
    transport: q['type'] ?? 'tcp',
    host: q['host'],
    path: q['path'],
    serviceName: q['serviceName'] ?? q['service_name'],
    tls: security == 'tls' || security == 'reality',
    sni: q['sni'] ?? q['host'],
    alpn: _alpn(q['alpn']),
    insecure: _truthy(q['allowInsecure'] ?? q['insecure']),
    realityPublicKey: q['pbk'],
    realityShortId: q['sid'],
    fingerprint: q['fp'],
    rawLink: raw,
    subscriptionId: sub,
  );
}

ProxyNode? _trojan(Uri uri, String raw, String? sub) {
  if (uri.host.isEmpty || uri.userInfo.isEmpty) return null;
  final q = uri.queryParameters;
  return ProxyNode(
    name: _name(uri, uri.host),
    protocol: ProxyProtocol.trojan,
    server: uri.host,
    port: uri.hasPort ? uri.port : 443,
    password: Uri.decodeComponent(uri.userInfo),
    transport: q['type'] ?? 'tcp',
    host: q['host'],
    path: q['path'],
    serviceName: q['serviceName'],
    tls: true,
    sni: q['sni'] ?? q['peer'] ?? uri.host,
    alpn: _alpn(q['alpn']),
    insecure: _truthy(q['allowInsecure'] ?? q['insecure']),
    fingerprint: q['fp'],
    rawLink: raw,
    subscriptionId: sub,
  );
}

ProxyNode? _hysteria2(Uri uri, String raw, String? sub) {
  if (uri.host.isEmpty) return null;
  final q = uri.queryParameters;
  return ProxyNode(
    name: _name(uri, uri.host),
    protocol: ProxyProtocol.hysteria2,
    server: uri.host,
    port: uri.hasPort ? uri.port : 443,
    password: uri.userInfo.isEmpty ? null : Uri.decodeComponent(uri.userInfo),
    tls: true,
    sni: q['sni'] ?? uri.host,
    alpn: _alpn(q['alpn']),
    insecure: _truthy(q['insecure'] ?? q['allowInsecure']),
    obfs: q['obfs'],
    obfsPassword: q['obfs-password'] ?? q['obfsPassword'],
    rawLink: raw,
    subscriptionId: sub,
  );
}

ProxyNode? _tuic(Uri uri, String raw, String? sub) {
  if (uri.host.isEmpty) return null;
  final q = uri.queryParameters;
  final user = Uri.decodeComponent(uri.userInfo);
  final parts = user.split(':');
  return ProxyNode(
    name: _name(uri, uri.host),
    protocol: ProxyProtocol.tuic,
    server: uri.host,
    port: uri.hasPort ? uri.port : 443,
    uuid: parts.first,
    password: parts.length > 1 ? parts.sublist(1).join(':') : null,
    tls: true,
    sni: q['sni'] ?? uri.host,
    alpn: _alpn(q['alpn']),
    insecure: _truthy(q['allow_insecure'] ?? q['insecure']),
    congestionControl: q['congestion_control'] ?? q['congestionControl'],
    udpRelayMode: q['udp_relay_mode'] ?? q['udpRelayMode'],
    rawLink: raw,
    subscriptionId: sub,
  );
}

ProxyNode? _vmess(String raw, String? sub) {
  final body = raw.substring('vmess://'.length).split('#').first;
  final j = jsonDecode(_b64decode(body)) as Map<String, dynamic>;
  String s(String k) => '${j[k] ?? ''}';
  final net = s('net').isEmpty ? 'tcp' : s('net');
  return ProxyNode(
    name: s('ps').isEmpty ? s('add') : s('ps'),
    protocol: ProxyProtocol.vmess,
    server: s('add'),
    port: int.tryParse(s('port')) ?? 443,
    uuid: s('id'),
    alterId: int.tryParse(s('aid')) ?? 0,
    security: s('scy').isEmpty ? 'auto' : s('scy'),
    transport: net,
    host: s('host').isEmpty ? null : s('host'),
    path: s('path').isEmpty ? null : s('path'),
    serviceName: net == 'grpc' && s('path').isNotEmpty ? s('path') : null,
    tls: s('tls') == 'tls',
    sni: s('sni').isEmpty ? (s('host').isEmpty ? null : s('host')) : s('sni'),
    alpn: _alpn(s('alpn').isEmpty ? null : s('alpn')),
    rawLink: raw,
    subscriptionId: sub,
  );
}

ProxyNode? _ss(String raw, String? sub) {
  var rest = raw.substring('ss://'.length);
  String? name;
  final hash = rest.indexOf('#');
  if (hash >= 0) {
    name = Uri.decodeComponent(rest.substring(hash + 1));
    rest = rest.substring(0, hash);
  }
  // Strip query (plugin etc. not supported in V1).
  rest = rest.split('?').first;
  String method, password, host;
  int port;
  if (rest.contains('@')) {
    // SIP002: base64(method:password)@host:port  (userinfo may also be plain)
    final at = rest.lastIndexOf('@');
    var userinfo = rest.substring(0, at);
    final hostPort = rest.substring(at + 1);
    if (!userinfo.contains(':')) {
      try {
        userinfo = _b64decode(Uri.decodeComponent(userinfo));
      } catch (_) {}
    } else {
      userinfo = Uri.decodeComponent(userinfo);
    }
    final c = userinfo.indexOf(':');
    if (c < 0) return null;
    method = userinfo.substring(0, c);
    password = userinfo.substring(c + 1);
    final hp = _splitHostPort(hostPort);
    if (hp == null) return null;
    (host, port) = hp;
  } else {
    // Legacy: base64(method:password@host:port)
    final decoded = _b64decode(rest);
    final at = decoded.lastIndexOf('@');
    if (at < 0) return null;
    final cred = decoded.substring(0, at);
    final c = cred.indexOf(':');
    if (c < 0) return null;
    method = cred.substring(0, c);
    password = cred.substring(c + 1);
    final hp = _splitHostPort(decoded.substring(at + 1));
    if (hp == null) return null;
    (host, port) = hp;
  }
  return ProxyNode(
    name: (name == null || name.isEmpty) ? host : name,
    protocol: ProxyProtocol.ss,
    server: host,
    port: port,
    method: method,
    password: password,
    rawLink: raw,
    subscriptionId: sub,
  );
}

(String, int)? _splitHostPort(String s) {
  final t = s.replaceAll(RegExp(r'/$'), '');
  if (t.startsWith('[')) {
    final end = t.indexOf(']');
    if (end < 0) return null;
    final host = t.substring(1, end);
    final port = int.tryParse(t.substring(end + 2));
    return port == null ? null : (host, port);
  }
  final c = t.lastIndexOf(':');
  if (c < 0) return null;
  final port = int.tryParse(t.substring(c + 1));
  return port == null ? null : (t.substring(0, c), port);
}
