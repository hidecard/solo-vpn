class SubscriptionUserInfo {
  const SubscriptionUserInfo({
    this.upload = 0,
    this.download = 0,
    this.total = 0,
    this.expire,
  });
  final int upload;
  final int download;
  final int total;
  final DateTime? expire;

  int get used => upload + download;
  int get remaining => total > 0 ? (total - used).clamp(0, total) : 0;
  bool get isExpired => expire != null && expire!.isBefore(DateTime.now());

  Map<String, Object?> toJson() => {
    'upload': upload,
    'download': download,
    'total': total,
    'expire': expire?.millisecondsSinceEpoch,
  };
  factory SubscriptionUserInfo.fromJson(Map<String, dynamic> j) =>
      SubscriptionUserInfo(
        upload: (j['upload'] as num?)?.toInt() ?? 0,
        download: (j['download'] as num?)?.toInt() ?? 0,
        total: (j['total'] as num?)?.toInt() ?? 0,
        expire: j['expire'] == null
            ? null
            : DateTime.fromMillisecondsSinceEpoch((j['expire'] as num).toInt()),
      );
}

/// Parse `subscription-userinfo: upload=..; download=..; total=..; expire=..`
SubscriptionUserInfo? parseSubscriptionUserInfo(String? header) {
  if (header == null || header.trim().isEmpty) return null;
  final map = <String, int>{};
  for (final part in header.split(';')) {
    final kv = part.split('=');
    if (kv.length != 2) continue;
    final v = int.tryParse(kv[1].trim());
    if (v != null) map[kv[0].trim().toLowerCase()] = v;
  }
  if (map.isEmpty) return null;
  final expireSec = map['expire'];
  return SubscriptionUserInfo(
    upload: map['upload'] ?? 0,
    download: map['download'] ?? 0,
    total: map['total'] ?? 0,
    expire: (expireSec == null || expireSec == 0)
        ? null
        : DateTime.fromMillisecondsSinceEpoch(expireSec * 1000),
  );
}

String formatBytes(int bytes) {
  if (bytes < 1024) return '$bytes B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  var v = bytes / 1024;
  var i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  final s = v == v.roundToDouble() || v >= 100
      ? v.toStringAsFixed(0)
      : v.toStringAsFixed(1);
  return '$s ${units[i]}';
}
