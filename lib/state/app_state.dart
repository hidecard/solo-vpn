import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:solo_vpn_logic/solo_vpn_logic.dart';

import '../core/vpn_core.dart';

class Subscription {
  Subscription({
    required this.id,
    required this.name,
    required this.url,
    this.lastUpdated,
    this.userInfo,
  });
  final String id;
  String name;
  final String url;
  DateTime? lastUpdated;
  SubscriptionUserInfo? userInfo;

  Map<String, Object?> toJson() => {
    'id': id,
    'name': name,
    'url': url,
    'lastUpdated': lastUpdated?.millisecondsSinceEpoch,
    'userInfo': userInfo?.toJson(),
  };
  factory Subscription.fromJson(Map<String, dynamic> j) => Subscription(
    id: j['id'] as String,
    name: j['name'] as String? ?? 'Subscription',
    url: j['url'] as String,
    lastUpdated: j['lastUpdated'] == null
        ? null
        : DateTime.fromMillisecondsSinceEpoch(
            (j['lastUpdated'] as num).toInt(),
          ),
    userInfo: j['userInfo'] == null
        ? null
        : SubscriptionUserInfo.fromJson(
            (j['userInfo'] as Map).cast<String, dynamic>(),
          ),
  );
}

class AppState extends ChangeNotifier {
  AppState(this.core);

  final VpnCore core;

  List<Subscription> subscriptions = [];
  List<ProxyNode> nodes = [];
  String? selectedNodeId;
  Set<String> favouriteIds = {};
  Map<String, int?> latencyMs = {};

  String language = 'my';
  int autoUpdateHours = 12; // 0 = off
  bool bypassPrivateIps = true;
  bool allowLan = false;

  VpnState vpnState = const VpnStopped();
  TrafficStats traffic = const TrafficStats();
  List<String> coreLogs = const [];
  bool busy = false;
  String? lastError;

  SharedPreferences? _prefs;

  ProxyNode? get selectedNode {
    for (final n in nodes) {
      if (n.id == selectedNodeId) return n;
    }
    return nodes.isEmpty ? null : nodes.first;
  }

  Subscription? subscriptionOf(ProxyNode node) {
    for (final s in subscriptions) {
      if (s.id == node.subscriptionId) return s;
    }
    return null;
  }

  Future<void> load() async {
    _prefs = await SharedPreferences.getInstance();
    final p = _prefs!;
    try {
      subscriptions = (jsonDecode(p.getString('subscriptions') ?? '[]') as List)
          .map((e) => Subscription.fromJson((e as Map).cast<String, dynamic>()))
          .toList();
      nodes = (jsonDecode(p.getString('nodes') ?? '[]') as List)
          .map((e) => ProxyNode.fromJson((e as Map).cast<String, dynamic>()))
          .toList();
    } catch (_) {
      subscriptions = [];
      nodes = [];
    }
    selectedNodeId = p.getString('selectedNodeId');
    favouriteIds = (p.getStringList('favouriteIds') ?? []).toSet();
    language = p.getString('language') ?? 'my';
    autoUpdateHours = p.getInt('autoUpdateHours') ?? 12;
    bypassPrivateIps = p.getBool('bypassPrivateIps') ?? true;
    allowLan = p.getBool('allowLan') ?? false;

    core.stateStream.listen((s) {
      vpnState = s;
      notifyListeners();
    });
    core.trafficStream.listen((t) {
      traffic = t;
      notifyListeners();
    });
    core.logsStream.listen((logs) {
      coreLogs = logs;
      notifyListeners();
    });
    notifyListeners();
    unawaited(_autoUpdateIfDue());
  }

  Future<void> _save() async {
    final p = _prefs;
    if (p == null) return;
    await p.setString(
      'subscriptions',
      jsonEncode(subscriptions.map((s) => s.toJson()).toList()),
    );
    await p.setString(
      'nodes',
      jsonEncode(nodes.map((n) => n.toJson()).toList()),
    );
    if (selectedNodeId != null) {
      await p.setString('selectedNodeId', selectedNodeId!);
    }
    await p.setStringList('favouriteIds', favouriteIds.toList());
    await p.setString('language', language);
    await p.setInt('autoUpdateHours', autoUpdateHours);
    await p.setBool('bypassPrivateIps', bypassPrivateIps);
    await p.setBool('allowLan', allowLan);
  }

  // --- VPN ---------------------------------------------------------------

  Future<void> toggleConnection() async {
    if (vpnState is VpnStarted || vpnState is VpnStarting) {
      await core.stop();
      return;
    }
    final node = selectedNode;
    if (node == null) return;
    selectedNodeId = node.id;
    final config = buildSingBoxConfigJson(
      node,
      options: SingBoxOptions(
        bypassPrivateIps: bypassPrivateIps,
        allowLan: allowLan,
      ),
    );
    try {
      await core.start(config);
    } catch (e) {
      lastError = '$e';
      notifyListeners();
    }
    await _save();
  }

  // --- Subscriptions -----------------------------------------------------

  Future<void> _autoUpdateIfDue() async {
    if (autoUpdateHours <= 0) return;
    for (final sub in subscriptions) {
      final last = sub.lastUpdated;
      if (last == null ||
          DateTime.now().difference(last).inHours >= autoUpdateHours) {
        await updateSubscription(sub, silent: true);
      }
    }
  }

  Future<bool> addSubscription(String url, String name) async {
    final sub = Subscription(
      id: 'sub-${DateTime.now().millisecondsSinceEpoch}',
      name: name.trim().isEmpty ? 'Subscription' : name.trim(),
      url: url.trim(),
    );
    subscriptions.add(sub);
    notifyListeners();
    final ok = await updateSubscription(sub);
    if (!ok) {
      // Keep it so the user can retry; nodes simply stay empty.
    }
    await _save();
    return ok;
  }

  Future<bool> updateSubscription(
    Subscription sub, {
    bool silent = false,
  }) async {
    busy = true;
    notifyListeners();
    try {
      final client = HttpClient()
        ..connectionTimeout = const Duration(seconds: 15)
        ..userAgent = 'SoloVPN/0.1.0';
      final request = await client.getUrl(Uri.parse(sub.url));
      request.followRedirects = true;
      final response = await request.close();
      if (response.statusCode != 200) {
        throw HttpException('HTTP ${response.statusCode}');
      }
      final body = await response.transform(utf8.decoder).join();
      client.close();
      final userInfo = parseSubscriptionUserInfo(
        response.headers.value('subscription-userinfo'),
      );
      final title = response.headers.value('profile-title');
      if (title != null && title.isNotEmpty && sub.name == 'Subscription') {
        sub.name = _decodeProfileTitle(title);
      }
      final result = parseSubscription(body, subscriptionId: sub.id);
      if (result.nodes.isEmpty) {
        throw const FormatException('No nodes in subscription response');
      }
      nodes = [
        ...nodes.where((n) => n.subscriptionId != sub.id),
        ...result.nodes,
      ];
      sub.lastUpdated = DateTime.now();
      if (userInfo != null) sub.userInfo = userInfo;
      selectedNodeId ??= nodes.isEmpty ? null : nodes.first.id;
      lastError = null;
      await _save();
      return true;
    } catch (e) {
      if (!silent) lastError = '$e';
      return false;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  String _decodeProfileTitle(String title) {
    // profile-title may be `base64:<...>` per common subscription convention.
    if (title.startsWith('base64:')) {
      try {
        return utf8.decode(base64.decode(title.substring(7)));
      } catch (_) {}
    }
    return title;
  }

  Future<void> deleteSubscription(Subscription sub) async {
    subscriptions.removeWhere((s) => s.id == sub.id);
    nodes.removeWhere((n) => n.subscriptionId == sub.id);
    if (selectedNode == null) selectedNodeId = null;
    await _save();
    notifyListeners();
  }

  // --- Nodes -------------------------------------------------------------

  bool addManualLink(String link) {
    final node = parseLink(link);
    if (node == null) return false;
    nodes = [...nodes.where((n) => n.id != node.id), node];
    selectedNodeId ??= node.id;
    unawaited(_save());
    notifyListeners();
    return true;
  }

  void selectNode(ProxyNode node) {
    selectedNodeId = node.id;
    unawaited(_save());
    notifyListeners();
  }

  void toggleFavourite(ProxyNode node) {
    if (!favouriteIds.remove(node.id)) favouriteIds.add(node.id);
    unawaited(_save());
    notifyListeners();
  }

  Future<int?> pingNode(ProxyNode node) async {
    final sw = Stopwatch()..start();
    try {
      final socket = await Socket.connect(
        node.server,
        node.port,
        timeout: const Duration(seconds: 3),
      );
      sw.stop();
      socket.destroy();
      latencyMs[node.id] = sw.elapsedMilliseconds;
    } catch (_) {
      latencyMs[node.id] = -1;
    }
    notifyListeners();
    return latencyMs[node.id];
  }

  /// TCP-connect latency for all nodes, concurrency limited to 8.
  Future<void> pingAll() async {
    final queue = [...nodes];
    Future<void> worker() async {
      while (queue.isNotEmpty) {
        await pingNode(queue.removeAt(0));
      }
    }

    await Future.wait(List.generate(8, (_) => worker()));
  }

  // --- Settings ----------------------------------------------------------

  void setLanguage(String lang) {
    language = lang;
    unawaited(_save());
    notifyListeners();
  }

  void setAutoUpdateHours(int hours) {
    autoUpdateHours = hours;
    unawaited(_save());
    notifyListeners();
  }

  void setBypassPrivateIps(bool v) {
    bypassPrivateIps = v;
    unawaited(_save());
    notifyListeners();
  }

  void setAllowLan(bool v) {
    allowLan = v;
    unawaited(_save());
    notifyListeners();
  }
}
