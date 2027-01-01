import 'dart:convert';

import 'node.dart';

class SingBoxOptions {
  const SingBoxOptions({
    this.bypassPrivateIps = true,
    this.allowLan = false,
    this.mixedPort = 2080,
    this.logLevel = 'info',
  });
  final bool bypassPrivateIps;
  final bool allowLan;
  final int mixedPort;
  final String logLevel;
}

/// One sing-box outbound map for [node], tagged [tag].
Map<String, Object?> nodeOutbound(ProxyNode node, {String tag = 'node'}) {
  final o = <String, Object?>{
    'type': node.protocol.singBoxType,
    'tag': tag,
    'server': node.server,
    'server_port': node.port,
  };
  switch (node.protocol) {
    case ProxyProtocol.vless:
      o['uuid'] = node.uuid;
      if (node.flow != null) o['flow'] = node.flow;
    case ProxyProtocol.vmess:
      o['uuid'] = node.uuid;
      o['security'] = node.security ?? 'auto';
      o['alter_id'] = node.alterId;
    case ProxyProtocol.trojan:
      o['password'] = node.password;
    case ProxyProtocol.ss:
      o['method'] = node.method;
      o['password'] = node.password;
    case ProxyProtocol.hysteria2:
      if (node.password != null) o['password'] = node.password;
      if (node.obfs != null) {
        o['obfs'] = {'type': node.obfs, 'password': node.obfsPassword};
      }
    case ProxyProtocol.tuic:
      o['uuid'] = node.uuid;
      if (node.password != null) o['password'] = node.password;
      if (node.congestionControl != null) {
        o['congestion_control'] = node.congestionControl;
      }
      if (node.udpRelayMode != null) o['udp_relay_mode'] = node.udpRelayMode;
  }
  if (node.tls) {
    o['tls'] = {
      'enabled': true,
      if (node.sni != null) 'server_name': node.sni,
      if (node.insecure) 'insecure': true,
      // WS needs HTTP/1.1: without ALPN Cloudflare negotiates h2
      // and the WebSocket upgrade is reset by the edge.
      if (node.alpn.isNotEmpty || node.transport == 'ws')
        'alpn': node.alpn.isNotEmpty ? node.alpn : ['http/1.1'],
      // No uTLS: chrome fingerprint + ALPN http/1.1 made the
      // Cloudflare edge reset the WS upgrade on device.
      if (node.realityPublicKey != null)
        'reality': {
          'enabled': true,
          'public_key': node.realityPublicKey,
          if (node.realityShortId != null) 'short_id': node.realityShortId,
        },
    };
  }
  if (node.transport == 'ws') {
    o['transport'] = {
      'type': 'ws',
      // Strip ?ed= early-data: sing-box does not need it and the
      // duplicate first chunk corrupts the tunnel stream.
      if (node.path != null) 'path': node.path!.split('?').first,
      if (node.host != null) 'headers': {'Host': node.host},
    };
  } else if (node.transport == 'grpc') {
    o['transport'] = {
      'type': 'grpc',
      if (node.serviceName != null) 'service_name': node.serviceName,
    };
  }
  return o;
}

/// Complete sing-box config for the selected node.
/// Selector tag is `proxy` (the app calls setDefaultGroup('proxy')).
Map<String, Object?> buildSingBoxConfig(
  ProxyNode node, {
  SingBoxOptions options = const SingBoxOptions(),
}) {
  final listen = options.allowLan ? '0.0.0.0' : '127.0.0.1';
  return {
    'log': {'level': options.logLevel, 'timestamp': true},
    'dns': {
      'servers': [
        {
          'type': 'https',
          'tag': 'dns-remote',
          // 8.8.8.8, not 1.1.1.1: Cloudflare Workers connect() cannot
          // reach Cloudflare IP ranges, so DoH to 1.1.1.1 through the
          // Worker node always fails and DNS dies with it.
          'server': '8.8.8.8',
          'detour': 'proxy',
        },
        {'type': 'local', 'tag': 'dns-local'},
      ],
      // Local resolver for now: remote DoH through the Worker node
      // is not passing on device yet (DNS_PROBE), local DNS at
      // least resolves; revisit remote DNS with core logs.
      'final': 'dns-local',
      'strategy': 'prefer_ipv4',
    },
    'inbounds': [
      {
        'type': 'tun',
        'tag': 'tun-in',
        'address': ['172.19.0.1/30'],
        'auto_route': true,
        'strict_route': true,
        'stack': 'mixed',
      },
      {
        'type': 'mixed',
        'tag': 'mixed-in',
        'listen': listen,
        'listen_port': options.mixedPort,
      },
    ],
    'outbounds': [
      {
        'type': 'selector',
        'tag': 'proxy',
        'outbounds': ['node', 'direct'],
        'default': 'node',
      },
      nodeOutbound(node),
      {'type': 'direct', 'tag': 'direct'},
    ],
    'route': {
      'rules': [
        {'action': 'sniff'},
        {'protocol': 'dns', 'action': 'hijack-dns'},
        if (options.bypassPrivateIps)
          {'ip_is_private': true, 'outbound': 'direct'},
      ],
      'final': 'proxy',
      'auto_detect_interface': true,
      'default_domain_resolver': 'dns-local',
    },
  };
}

String buildSingBoxConfigJson(
  ProxyNode node, {
  SingBoxOptions options = const SingBoxOptions(),
}) => const JsonEncoder.withIndent(
  '  ',
).convert(buildSingBoxConfig(node, options: options));
