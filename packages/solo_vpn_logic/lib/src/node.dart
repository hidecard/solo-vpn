enum ProxyProtocol { vless, vmess, trojan, ss, hysteria2, tuic }

extension ProxyProtocolX on ProxyProtocol {
  String get label => switch (this) {
    ProxyProtocol.vless => 'VLESS',
    ProxyProtocol.vmess => 'VMess',
    ProxyProtocol.trojan => 'Trojan',
    ProxyProtocol.ss => 'Shadowsocks',
    ProxyProtocol.hysteria2 => 'Hysteria2',
    ProxyProtocol.tuic => 'TUIC',
  };
  String get singBoxType => switch (this) {
    ProxyProtocol.vless => 'vless',
    ProxyProtocol.vmess => 'vmess',
    ProxyProtocol.trojan => 'trojan',
    ProxyProtocol.ss => 'shadowsocks',
    ProxyProtocol.hysteria2 => 'hysteria2',
    ProxyProtocol.tuic => 'tuic',
  };
}

ProxyProtocol? protocolFromName(String s) => switch (s.toLowerCase()) {
  'vless' => ProxyProtocol.vless,
  'vmess' => ProxyProtocol.vmess,
  'trojan' => ProxyProtocol.trojan,
  'ss' || 'shadowsocks' => ProxyProtocol.ss,
  'hysteria2' || 'hy2' => ProxyProtocol.hysteria2,
  'tuic' => ProxyProtocol.tuic,
  _ => null,
};

class ProxyNode {
  const ProxyNode({
    required this.name,
    required this.protocol,
    required this.server,
    required this.port,
    this.uuid,
    this.password,
    this.method,
    this.alterId = 0,
    this.security,
    this.flow,
    this.transport = 'tcp',
    this.host,
    this.path,
    this.serviceName,
    this.tls = false,
    this.sni,
    this.alpn = const [],
    this.insecure = false,
    this.realityPublicKey,
    this.realityShortId,
    this.fingerprint,
    this.congestionControl,
    this.udpRelayMode,
    this.obfs,
    this.obfsPassword,
    this.rawLink,
    this.subscriptionId,
  });

  final String name;
  final ProxyProtocol protocol;
  final String server;
  final int port;
  final String? uuid;
  final String? password;
  final String? method; // ss cipher / vmess security fallback
  final int alterId;
  final String? security; // vmess cipher e.g. auto/aes-128-gcm
  final String? flow;
  final String transport; // tcp | ws | grpc
  final String? host;
  final String? path;
  final String? serviceName;
  final bool tls;
  final String? sni;
  final List<String> alpn;
  final bool insecure;
  final String? realityPublicKey;
  final String? realityShortId;
  final String? fingerprint;
  final String? congestionControl;
  final String? udpRelayMode;
  final String? obfs;
  final String? obfsPassword;
  final String? rawLink;
  final String? subscriptionId;

  /// Stable id derived from identity fields (not name, names can repeat).
  String get id =>
      '${protocol.name}|$server|$port|${uuid ?? password ?? ''}|${path ?? ''}';

  ProxyNode copyWith({String? name, String? subscriptionId}) => ProxyNode(
    name: name ?? this.name,
    protocol: protocol,
    server: server,
    port: port,
    uuid: uuid,
    password: password,
    method: method,
    alterId: alterId,
    security: security,
    flow: flow,
    transport: transport,
    host: host,
    path: path,
    serviceName: serviceName,
    tls: tls,
    sni: sni,
    alpn: alpn,
    insecure: insecure,
    realityPublicKey: realityPublicKey,
    realityShortId: realityShortId,
    fingerprint: fingerprint,
    congestionControl: congestionControl,
    udpRelayMode: udpRelayMode,
    obfs: obfs,
    obfsPassword: obfsPassword,
    rawLink: rawLink,
    subscriptionId: subscriptionId ?? this.subscriptionId,
  );

  Map<String, Object?> toJson() => {
    'name': name,
    'protocol': protocol.name,
    'server': server,
    'port': port,
    'uuid': uuid,
    'password': password,
    'method': method,
    'alterId': alterId,
    'security': security,
    'flow': flow,
    'transport': transport,
    'host': host,
    'path': path,
    'serviceName': serviceName,
    'tls': tls,
    'sni': sni,
    'alpn': alpn,
    'insecure': insecure,
    'realityPublicKey': realityPublicKey,
    'realityShortId': realityShortId,
    'fingerprint': fingerprint,
    'congestionControl': congestionControl,
    'udpRelayMode': udpRelayMode,
    'obfs': obfs,
    'obfsPassword': obfsPassword,
    'rawLink': rawLink,
    'subscriptionId': subscriptionId,
  };

  factory ProxyNode.fromJson(Map<String, dynamic> j) => ProxyNode(
    name: j['name'] as String? ?? 'Node',
    protocol:
        protocolFromName(j['protocol'] as String? ?? '') ?? ProxyProtocol.vless,
    server: j['server'] as String? ?? '',
    port: (j['port'] as num?)?.toInt() ?? 443,
    uuid: j['uuid'] as String?,
    password: j['password'] as String?,
    method: j['method'] as String?,
    alterId: (j['alterId'] as num?)?.toInt() ?? 0,
    security: j['security'] as String?,
    flow: j['flow'] as String?,
    transport: j['transport'] as String? ?? 'tcp',
    host: j['host'] as String?,
    path: j['path'] as String?,
    serviceName: j['serviceName'] as String?,
    tls: j['tls'] as bool? ?? false,
    sni: j['sni'] as String?,
    alpn: (j['alpn'] as List?)?.map((e) => '$e').toList() ?? const [],
    insecure: j['insecure'] as bool? ?? false,
    realityPublicKey: j['realityPublicKey'] as String?,
    realityShortId: j['realityShortId'] as String?,
    fingerprint: j['fingerprint'] as String?,
    congestionControl: j['congestionControl'] as String?,
    udpRelayMode: j['udpRelayMode'] as String?,
    obfs: j['obfs'] as String?,
    obfsPassword: j['obfsPassword'] as String?,
    rawLink: j['rawLink'] as String?,
    subscriptionId: j['subscriptionId'] as String?,
  );
}
