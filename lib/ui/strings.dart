/// Burmese default, English toggle. Simple, correct Burmese.
class S {
  const S(this.lang);
  final String lang; // 'my' | 'en'
  bool get my => lang == 'my';
  String _p(String burmese, String english) => my ? burmese : english;

  String get appName => 'Solo VPN';
  String get home => _p('ပင်မ', 'Home');
  String get nodes => _p('ဆာဗာများ', 'Nodes');
  String get subscriptions => _p('စာရင်းသွင်းမှုများ', 'Subscriptions');
  String get settings => _p('ဆက်တင်များ', 'Settings');
  String get connect => _p('ချိတ်ဆက်ပါ', 'Connect');
  String get disconnect => _p('ချိတ်ဆက်မှု ဖြတ်ပါ', 'Disconnect');
  String get connected => _p('ချိတ်ဆက်ထားသည်', 'Connected');
  String get disconnected => _p('မချိတ်ဆက်ရသေးပါ', 'Disconnected');
  String get connecting => _p('ချိတ်ဆက်နေသည်…', 'Connecting…');
  String get disconnecting => _p('ဖြတ်နေသည်…', 'Disconnecting…');
  String get error => _p('အမှားရှိသည်', 'Error');
  String get noNodeSelected => _p('ဆာဗာ မရွေးရသေးပါ', 'No node selected');
  String get emptyTitle => _p('ဆာဗာ မရှိသေးပါ', 'No nodes yet');
  String get emptyBody => _p(
    'သင်၏ Cloudflare ဆာဗာမှ ရသော subscription link ကို '
        '"စာရင်းသွင်းမှုများ" တွင် ထည့်ပါ။ သို့မဟုတ် ဆာဗာ link ကို '
        '"ဆာဗာများ" တွင် ကိုယ်တိုင် ထည့်နိုင်သည်။',
    'Add the subscription link from your Cloudflare server in '
        'Subscriptions, or paste a node link manually in Nodes.',
  );
  String get coreUnsupported => _p(
    'ဤပလပ်ဖောင်းတွင် VPN core မရသေးပါ။',
    'The VPN core is not supported on this platform yet.',
  );
  String get coreNotReady => _p('VPN core အဆင်မပြေပါ', 'VPN core is not ready');
  String get upload => _p('အတက်', 'Upload');
  String get download => _p('အဆင်း', 'Download');
  String get trafficUsed => _p('အသုံးပြုပြီး', 'Used');
  String get expires => _p('သက်တမ်းကုန်ရက်', 'Expires');
  String get search => _p('ရှာပါ', 'Search');
  String get all => _p('အားလုံး', 'All');
  String get favourites => _p('အကြိုက်ဆုံး', 'Favourites');
  String get pingAll => _p('အားလုံး စမ်းပါ', 'Ping all');
  String get ping => _p('စမ်းပါ', 'Ping');
  String get sortByLatency => _p('အမြန်နှုန်းအလိုက် စီပါ', 'Sort by latency');
  String get addManually => _p('ကိုယ်တိုင် ထည့်ပါ', 'Add manually');
  String get pasteLink => _p('ဆာဗာ link ကို ကူးထည့်ပါ', 'Paste node link');
  String get add => _p('ထည့်ပါ', 'Add');
  String get cancel => _p('မလုပ်တော့ပါ', 'Cancel');
  String get copyLink => _p('Link ကူးယူပါ', 'Copy link');
  String get copied => _p('ကူးယူပြီးပါပြီ', 'Copied');
  String get noLink => _p('Link မရှိပါ', 'No link for this node');
  String get invalidLink => _p('Link မမှန်ပါ', 'Invalid link');
  String get manual => _p('ကိုယ်တိုင်', 'Manual');
  String get addSubscription => _p('စာရင်းသွင်းမှု ထည့်ပါ', 'Add subscription');
  String get subName => _p('အမည် (မထည့်လည်းရသည်)', 'Name (optional)');
  String get subUrl => 'Subscription URL';
  String get update => _p('အသစ်ယူပါ', 'Update');
  String get delete => _p('ဖျက်ပါ', 'Delete');
  String get lastUpdated => _p('နောက်ဆုံး အသစ်ယူချိန်', 'Last updated');
  String get never => _p('မယူရသေးပါ', 'Never');
  String get nodesCount => _p('ဆာဗာ', 'nodes');
  String get updateFailed => _p('အသစ်ယူ၍ မရပါ', 'Update failed');
  String get language => _p('ဘာသာစကား', 'Language');
  String get burmese => 'မြန်မာ';
  String get english => 'English';
  String get autoUpdate => _p('အလိုအလျောက် အသစ်ယူခြင်း', 'Auto-update');
  String get autoUpdateOff => _p('ပိတ်ထားသည်', 'Off');
  String hours(int h) => my ? '$h နာရီတိုင်း' : 'Every $h hours';
  String get bypassPrivate =>
      _p('ကိုယ်ပိုင် IP များကို ကျော်ပါ', 'Bypass private IPs');
  String get bypassPrivateSub => _p(
    'အိမ်တွင်း ကွန်ရက် (192.168.x.x စသည်) ကို VPN မဖြတ်ဘဲ တိုက်ရိုက်သွားမည်',
    'Local network traffic goes direct, not through the VPN',
  );
  String get allowLan => _p('LAN မှ ချိတ်ခွင့်ပြုပါ', 'Allow LAN connections');
  String get allowLanSub => _p(
    'တူညီသော Wi-Fi ပေါ်မှ စက်များက proxy ကို သုံးနိုင်မည် (port 2080)',
    'Devices on the same Wi-Fi can use the proxy (port 2080)',
  );
  String get about => _p('အကြောင်း', 'About');
  String get version => _p('ဗားရှင်း', 'Version');
  String get coreVersion => 'sing-box core';
  String get licenceNote => _p(
    'ကိုယ်ပိုင်အသုံးပြုရန်သာ။ VPN core (sing-box / flutter_sing_box) သည် '
        'GPL-3.0 လိုင်စင်ဖြင့် ဖြစ်သည်။',
    'For personal use. The VPN core (sing-box / flutter_sing_box) '
        'is licensed under GPL-3.0.',
  );
}
