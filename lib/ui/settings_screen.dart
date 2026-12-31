import 'package:flutter/material.dart';

import '../state/app_state.dart';
import 'strings.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key, required this.state, required this.s});
  final AppState state;
  final S s;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        ListTile(
          leading: const Icon(Icons.language),
          title: Text(s.language),
          trailing: SegmentedButton<String>(
            segments: [
              ButtonSegment(value: 'my', label: Text(s.burmese)),
              ButtonSegment(value: 'en', label: Text(s.english)),
            ],
            selected: {state.language},
            onSelectionChanged: (v) => state.setLanguage(v.first),
          ),
        ),
        ListTile(
          leading: const Icon(Icons.update_outlined),
          title: Text(s.autoUpdate),
          trailing: DropdownButton<int>(
            value: state.autoUpdateHours,
            items: [
              DropdownMenuItem(value: 0, child: Text(s.autoUpdateOff)),
              for (final h in [1, 6, 12, 24])
                DropdownMenuItem(value: h, child: Text(s.hours(h))),
            ],
            onChanged: (v) {
              if (v != null) state.setAutoUpdateHours(v);
            },
          ),
        ),
        SwitchListTile(
          secondary: const Icon(Icons.lan_outlined),
          title: Text(s.bypassPrivate),
          subtitle: Text(s.bypassPrivateSub),
          value: state.bypassPrivateIps,
          onChanged: state.setBypassPrivateIps,
        ),
        SwitchListTile(
          secondary: const Icon(Icons.wifi_outlined),
          title: Text(s.allowLan),
          subtitle: Text(s.allowLanSub),
          value: state.allowLan,
          onChanged: state.setAllowLan,
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.info_outline),
          title: Text(s.about),
          subtitle: Text('${s.version}: 0.1.0\n${s.licenceNote}'),
          isThreeLine: true,
        ),
        FutureBuilder<String>(
          future: state.core.coreVersion(),
          builder: (context, snap) => ListTile(
            leading: const Icon(Icons.memory_outlined),
            title: Text(s.coreVersion),
            subtitle: Text(snap.data ?? '…'),
          ),
        ),
      ],
    );
  }
}
