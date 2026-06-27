import 'dart:async';
import 'dart:collection';

import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/bootstrap.dart';
import 'injected_script.dart';
import 'zalo_sync_handler.dart';

final zaloBackgroundRefreshTickProvider = StateProvider<int>((ref) => 0);

class ZaloBackgroundBridge extends ConsumerStatefulWidget {
  const ZaloBackgroundBridge({super.key});

  @override
  ConsumerState<ZaloBackgroundBridge> createState() =>
      _ZaloBackgroundBridgeState();
}

class _ZaloBackgroundBridgeState extends ConsumerState<ZaloBackgroundBridge> {
  static const String _desktopUserAgent =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
      'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  static const String _chatUrl = 'https://chat.zalo.me/';

  InAppWebViewController? _controller;
  Timer? _reinjectTimer;

  @override
  void dispose() {
    _reinjectTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<int>(zaloBackgroundRefreshTickProvider, (_, __) {
      unawaited(_refreshChatSession());
    });

    return SizedBox(
      width: 1,
      height: 1,
      child: InAppWebView(
        initialUrlRequest: URLRequest(url: WebUri('about:blank')),
        initialUserScripts: UnmodifiableListView<UserScript>([
          UserScript(
            source: _desktopEnvironmentScript,
            injectionTime: UserScriptInjectionTime.AT_DOCUMENT_START,
            forMainFrameOnly: false,
          ),
          UserScript(
            source: zaloInjectedScript,
            injectionTime: UserScriptInjectionTime.AT_DOCUMENT_END,
            forMainFrameOnly: false,
          ),
        ]),
        initialSettings: InAppWebViewSettings(
          javaScriptEnabled: true,
          domStorageEnabled: true,
          databaseEnabled: true,
          cacheEnabled: true,
          sharedCookiesEnabled: true,
          userAgent: _desktopUserAgent,
          preferredContentMode: UserPreferredContentMode.DESKTOP,
          transparentBackground: true,
          disableHorizontalScroll: true,
          disableVerticalScroll: true,
          supportZoom: false,
        ),
        onWebViewCreated: _onWebViewCreated,
        onLoadStart: (_, url) {
          debugPrint('Zalo background load start: ${url ?? ''}');
        },
        onLoadStop: (_, url) {
          debugPrint('Zalo background load stop: ${url ?? ''}');
          unawaited(_installBridge());
        },
        onConsoleMessage: (_, message) {
          final text = message.message;
          if (text.contains('zauto') || text.contains('Zalo')) {
            debugPrint('Zalo background console: $text');
          }
        },
      ),
    );
  }

  void _onWebViewCreated(InAppWebViewController controller) {
    _controller = controller;
    controller.addJavaScriptHandler(
      handlerName: 'onZaloMessage',
      callback: (arguments) {
        final payload = arguments.isEmpty ? null : arguments.first;
        unawaited(ZaloSyncHandler(ref).handleMessage(payload));
        return {'ok': true};
      },
    );
    controller.addJavaScriptHandler(
      handlerName: 'onZaloDataSync',
      callback: (arguments) {
        final payload = arguments.isEmpty ? null : arguments.first;
        unawaited(ZaloSyncHandler(ref).handleDataSync(payload));
        return {'ok': true};
      },
    );

    _reinjectTimer?.cancel();
    _reinjectTimer = Timer.periodic(
      const Duration(seconds: 8),
      (_) => unawaited(_installBridge()),
    );
    unawaited(_openChatWithSyncedCookies());
  }

  Future<void> _openChatWithSyncedCookies() async {
    await _syncZaloCookiesToWebView();
    final controller = _controller;
    if (controller == null) return;
    await controller.loadUrl(urlRequest: URLRequest(url: WebUri(_chatUrl)));
  }

  Future<void> _syncZaloCookiesToWebView() async {
    final session = ref.read(localStorageServiceProvider).getZaloSession();
    final credentialsRaw = session['credentials'];
    if (credentialsRaw is! Map) return;
    final credentials = Map<String, dynamic>.from(credentialsRaw);
    final cookieJar = credentials['cookieJar'];
    if (cookieJar is! List) return;

    final cookieManager = CookieManager.instance();
    for (final item in cookieJar.whereType<Map>()) {
      final cookie = Map<String, dynamic>.from(item);
      final name = cookie['name']?.toString() ?? '';
      final value = cookie['value']?.toString() ?? '';
      final domain = cookie['domain']?.toString().replaceFirst(
                RegExp(r'^\.'),
                '',
              ) ??
          '';
      final path = cookie['path']?.toString().isNotEmpty == true
          ? cookie['path'].toString()
          : '/';
      if (name.isEmpty || value.isEmpty || domain.isEmpty) continue;
      try {
        await cookieManager.setCookie(
          url: WebUri('https://$domain/'),
          name: name,
          value: value,
          domain: domain,
          path: path,
          isSecure: true,
        );
      } catch (error) {
        debugPrint('Zalo background cookie sync skipped $name@$domain: $error');
      }
    }
  }

  Future<void> _installBridge() async {
    final controller = _controller;
    if (controller == null) return;

    try {
      await controller.evaluateJavascript(source: _desktopEnvironmentScript);
      await controller.evaluateJavascript(source: zaloInjectedScript);
      final href = await controller.evaluateJavascript(
        source: 'location.href',
      );
      debugPrint('Zalo background bridge installed at: $href');
      await controller.evaluateJavascript(
        source: r'''
(() => {
  if (!window.__zautoRequestedInitialSync) {
    window.__zautoRequestedInitialSync = true;
  }
  try { window.__zautoRefreshData?.(); } catch (_) {}
  const selectors = [
    '[data-translate-inner="STR_CONVERSATION"]',
    '[data-id="conversation"]',
    '.conv-item',
    '.msg-item'
  ];
  setTimeout(() => {
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      if (node) {
        try { node.scrollIntoView({block: 'center'}); } catch (_) {}
        break;
      }
    }
  }, 1500);
})()
''',
      );
    } catch (_) {}
  }

  Future<void> _refreshChatSession() async {
    final controller = _controller;
    if (controller == null) return;

    try {
      await _syncZaloCookiesToWebView();
      await controller.loadUrl(urlRequest: URLRequest(url: WebUri(_chatUrl)));
      await Future<void>.delayed(const Duration(milliseconds: 1200));
      await _installBridge();
      debugPrint('Zalo background manual refresh requested');
    } catch (error) {
      debugPrint('Zalo background refresh failed: $error');
    }
  }
}

const String _desktopEnvironmentScript = r'''
(() => {
  try {
    Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 0 });
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  } catch (_) {}
})();
''';
