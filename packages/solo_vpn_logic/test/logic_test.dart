import 'dart:convert';

import 'package:solo_vpn_logic/solo_vpn_logic.dart';
import 'package:test/test.dart';

String b64(String s) => base64.encode(utf8.encode(s));

const uuid = '11111111-2222-3333-4444-555555555555';
const vlessWs =
    'vless://$uuid@cf.example.com:443?encryption=none&security=tls&type=ws&host=cf.example.com&path=%2Fws%3Fed%3D2048&sni=cf.example.com&fp=chrome#CF%20Node';

void main() {
  group('link parsers', () {
    test('vless ws+tls CF-style with ed=2048 path', () {
      final n = parseLink(vlessWs)!;
      expect(n.protocol, ProxyProtocol.vless);
      expect(n.name, 'CF Node');
      expect(n.server, 'cf.example.com');
      expect(n.port, 443);
      expect(n.uuid, uuid);
      expect(n.transport, 'ws');
      expect(n.host, 'cf.example.com');
      expect(n.path, '/ws?ed=2048');
      expect(n.tls, isTrue);
      expect(n.sni, 'cf.example.com');
      expect(n.fingerprint, 'chrome');
    });

    test('vless reality + flow', () {
      final n = parseLink(
        'vless://$uuid@1.2.3.4:443?security=reality&pbk=PUBKEY&sid=ab12&flow=xtls-rprx-vision&sni=www.microsoft.com#R',
      )!;
      expect(n.realityPublicKey, 'PUBKEY');
      expect(n.realityShortId, 'ab12');
      expect(n.flow, 'xtls-rprx-vision');
      expect(n.tls, isTrue);
    });

    test('vmess base64 JSON', () {
      final link =
          'vmess://${b64(jsonEncode({'v': '2', 'ps': 'VM Node', 'add': 'vm.example.com', 'port': '8443', 'id': uuid, 'aid': '0', 'scy': 'auto', 'net': 'ws', 'host': 'vm.example.com', 'path': '/vm', 'tls': 'tls', 'sni': 'vm.example.com'}))}';
      final n = parseLink(link)!;
      expect(n.protocol, ProxyProtocol.vmess);
      expect(n.name, 'VM Node');
      expect(n.port, 8443);
      expect(n.transport, 'ws');
      expect(n.path, '/vm');
      expect(n.tls, isTrue);
    });

    test('trojan', () {
      final n = parseLink(
        'trojan://secret@tr.example.com:443?sni=tr.example.com&allowInsecure=1#Trojan%201',
      )!;
      expect(n.protocol, ProxyProtocol.trojan);
      expect(n.password, 'secret');
      expect(n.insecure, isTrue);
      expect(n.tls, isTrue);
    });

    test('ss SIP002', () {
      final n = parseLink(
        'ss://${b64('aes-256-gcm:pass123')}@ss.example.com:8388#SS%20One',
      )!;
      expect(n.protocol, ProxyProtocol.ss);
      expect(n.method, 'aes-256-gcm');
      expect(n.password, 'pass123');
      expect(n.port, 8388);
      expect(n.name, 'SS One');
    });

    test('ss legacy', () {
      final n = parseLink(
        'ss://${b64('chacha20-ietf-poly1305:pw@10.0.0.1:1080')}#Legacy',
      )!;
      expect(n.method, 'chacha20-ietf-poly1305');
      expect(n.server, '10.0.0.1');
      expect(n.port, 1080);
    });

    test('hysteria2 + hy2 alias', () {
      final n = parseLink(
        'hysteria2://pw@hy.example.com:443?sni=hy.example.com&obfs=salamander&obfs-password=ob#HY',
      )!;
      expect(n.protocol, ProxyProtocol.hysteria2);
      expect(n.obfs, 'salamander');
      expect(n.obfsPassword, 'ob');
      expect(
        parseLink('hy2://pw@hy.example.com:443#HY2')!.protocol,
        ProxyProtocol.hysteria2,
      );
    });

    test('tuic', () {
      final n = parseLink(
        'tuic://$uuid:pw@tu.example.com:443?congestion_control=bbr&udp_relay_mode=native&alpn=h3#TU',
      )!;
      expect(n.protocol, ProxyProtocol.tuic);
      expect(n.uuid, uuid);
      expect(n.password, 'pw');
      expect(n.congestionControl, 'bbr');
      expect(n.alpn, ['h3']);
    });

    test('garbage returns null', () {
      expect(parseLink('https://example.com'), isNull);
      expect(parseLink(''), isNull);
      expect(parseLink('vless://'), isNull);
    });

    test('node JSON round-trip', () {
      final n = parseLink(vlessWs)!;
      final back = ProxyNode.fromJson(
        jsonDecode(jsonEncode(n.toJson())) as Map<String, dynamic>,
      );
      expect(back.id, n.id);
      expect(back.path, '/ws?ed=2048');
    });
  });

  group('subscription parser', () {
    final links = [vlessWs, 'trojan://secret@tr.example.com:443#T'].join('\n');

    test('plain links', () {
      final r = parseSubscription(links, subscriptionId: 's1');
      expect(r.format, SubscriptionFormat.plainLinks);
      expect(r.nodes, hasLength(2));
      expect(r.nodes.first.subscriptionId, 's1');
    });

    test('base64 links', () {
      final r = parseSubscription(b64(links));
      expect(r.format, SubscriptionFormat.base64Links);
      expect(r.nodes, hasLength(2));
    });

    test('clash yaml subset', () {
      const yaml =
          '''
mixed-port: 7890
proxies:
  - name: "Clash VLESS"
    type: vless
    server: cf.example.com
    port: 443
    uuid: $uuid
    network: ws
    tls: true
    servername: cf.example.com
    ws-opts:
      path: /ws?ed=2048
      headers:
        Host: cf.example.com
  - name: Clash SS
    type: ss
    server: ss.example.com
    port: 8388
    cipher: aes-256-gcm
    password: pass123
proxy-groups:
  - name: PROXY
    type: select
''';
      final r = parseSubscription(yaml);
      expect(r.format, SubscriptionFormat.clashYaml);
      expect(r.nodes, hasLength(2));
      expect(r.nodes.first.name, 'Clash VLESS');
      expect(r.nodes.first.transport, 'ws');
      expect(r.nodes.first.path, '/ws?ed=2048');
      expect(r.nodes.first.host, 'cf.example.com');
      expect(r.nodes.last.method, 'aes-256-gcm');
    });

    test('sing-box json subset', () {
      final body = jsonEncode({
        'outbounds': [
          {
            'type': 'selector',
            'tag': 'proxy',
            'outbounds': ['A', 'direct'],
          },
          {
            'type': 'vless',
            'tag': 'A',
            'server': 'cf.example.com',
            'server_port': 443,
            'uuid': uuid,
            'tls': {
              'enabled': true,
              'server_name': 'cf.example.com',
              'alpn': ['http/1.1'],
            },
            'transport': {
              'type': 'ws',
              'path': '/ws',
              'headers': {'Host': 'cf.example.com'},
            },
          },
          {'type': 'direct', 'tag': 'direct'},
        ],
      });
      final r = parseSubscription(body);
      expect(r.format, SubscriptionFormat.singBoxJson);
      expect(r.nodes, hasLength(1));
      expect(r.nodes.single.name, 'A');
      expect(r.nodes.single.path, '/ws');
    });

    test('unknown body', () {
      expect(parseSubscription('hello world').nodes, isEmpty);
    });
  });

  group('userinfo', () {
    test('parse header', () {
      final u = parseSubscriptionUserInfo(
        'upload=1024; download=2048; total=10737418240; expire=1893456000',
      )!;
      expect(u.used, 3072);
      expect(u.total, 10737418240);
      expect(u.expire!.year, 2030);
      expect(formatBytes(10737418240), '10 GB');
    });
    test('empty header', () {
      expect(parseSubscriptionUserInfo(null), isNull);
      expect(parseSubscriptionUserInfo(''), isNull);
    });
  });

  group('sing-box config', () {
    test('vless ws tls shape', () {
      final cfg = buildSingBoxConfig(parseLink(vlessWs)!);
      final outbounds = cfg['outbounds'] as List;
      expect((outbounds.first as Map)['tag'], 'proxy');
      expect((outbounds.first as Map)['default'], 'node');
      final node = outbounds[1] as Map;
      expect(node['type'], 'vless');
      expect(node['uuid'], uuid);
      expect((node['tls'] as Map)['server_name'], 'cf.example.com');
      expect((node['transport'] as Map)['path'], '/ws');
      final inbounds = cfg['inbounds'] as List;
      expect((inbounds.first as Map)['auto_route'], isTrue);
      expect((inbounds.first as Map)['strict_route'], isTrue);
      expect((inbounds[1] as Map)['listen'], '127.0.0.1');
      final dns = cfg['dns'] as Map;
      expect(((dns['servers'] as List).first as Map)['detour'], 'proxy');
      final route = cfg['route'] as Map;
      expect(route['final'], 'proxy');
      expect(
        (route['rules'] as List).any(
          (r) => (r as Map)['ip_is_private'] == true,
        ),
        isTrue,
      );
      // JSON-encodable end to end.
      expect(() => jsonEncode(cfg), returnsNormally);
    });

    test('trojan + ss outbounds', () {
      final trojan = nodeOutbound(
        parseLink('trojan://secret@tr.example.com:443?sni=tr.example.com#T')!,
      );
      expect(trojan['type'], 'trojan');
      expect(trojan['password'], 'secret');
      expect((trojan['tls'] as Map)['enabled'], isTrue);
      final ss = nodeOutbound(
        parseLink('ss://${b64('aes-256-gcm:pass123')}@ss.example.com:8388#S')!,
      );
      expect(ss['type'], 'shadowsocks');
      expect(ss['method'], 'aes-256-gcm');
      expect(ss.containsKey('tls'), isFalse);
    });

    test('allowLan + bypass off', () {
      final cfg = buildSingBoxConfig(
        parseLink(vlessWs)!,
        options: const SingBoxOptions(allowLan: true, bypassPrivateIps: false),
      );
      expect(((cfg['inbounds'] as List)[1] as Map)['listen'], '0.0.0.0');
      expect(
        ((cfg['route'] as Map)['rules'] as List).any(
          (r) => (r as Map)['ip_is_private'] == true,
        ),
        isFalse,
      );
    });
  });

  group('helpers', () {
    test('latency sort, unknown last', () {
      final a = parseLink('trojan://p@a.example.com:443#A')!;
      final b = parseLink('trojan://p@b.example.com:443#B')!;
      final c = parseLink('trojan://p@c.example.com:443#C')!;
      final sorted = sortByLatency([a, b, c], {a.id: 300, b.id: 50});
      expect(sorted.map((n) => n.name), ['B', 'A', 'C']);
    });
    test('filter by query/protocol/favourite', () {
      final nodes = [
        parseLink(vlessWs)!,
        parseLink('trojan://p@tr.example.com:443#T')!,
      ];
      expect(filterNodes(nodes, query: 'cf'), hasLength(1));
      expect(filterNodes(nodes, protocol: ProxyProtocol.trojan), hasLength(1));
      expect(
        filterNodes(
          nodes,
          favouriteIds: {nodes.first.id},
          favouritesOnly: true,
        ),
        hasLength(1),
      );
    });
  });
}
