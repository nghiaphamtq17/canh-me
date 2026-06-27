import 'dart:async';
import 'dart:collection';
import 'dart:convert';
import 'dart:io' as io;
import 'dart:math';
import 'dart:typed_data';

import 'package:crypto/crypto.dart' as crypto;
import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:pointycastle/export.dart' as pc;

import '../../app/theme.dart';
import '../account/application/account_controller.dart';
import 'injected_script.dart';
import 'zalo_sync_handler.dart';
import 'zalo_web_command_bus.dart';
import 'zca/zca_native_group_service.dart';

class ZaloWebViewPage extends ConsumerStatefulWidget {
  const ZaloWebViewPage({
    super.key,
    this.onClose,
  });

  final VoidCallback? onClose;

  @override
  ConsumerState<ZaloWebViewPage> createState() => _ZaloWebViewPageState();
}

class _ZaloWebViewPageState extends ConsumerState<ZaloWebViewPage> {
  static const String _desktopUserAgent =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) '
      'Gecko/20100101 Firefox/133.0';
  static const String _zaloLoginUrl =
      'https://id.zalo.me/account?continue=https%3A%2F%2Fchat.zalo.me%2F';
  static const bool _showQrDebug = false;

  InAppWebViewController? _controller;
  Timer? _countdownTimer;
  late final ZaloWebCommandBus _commandBus;
  int _loginAttempt = 0;
  late final String _initialLoginUrl;
  int _secondsLeft = 179;
  String _statusMessage = 'Đang tạo mã QR đăng nhập Zalo.';
  String? _currentUrl;
  String? _lastError;
  String? _debugMessage;
  String? _qrDataUrl;
  String? _qrImageUrl;
  String? _zaloDisplayName;
  String? _zaloAvatarUrl;
  String? _zaloChatUid;
  Map<String, dynamic>? _zaloCredentialPayload;
  bool _qrScanned = false;
  bool _loggedIn = false;
  bool _finishingLogin = false;
  bool _zaloConnectionSaved = false;
  bool _closeScheduled = false;
  bool _nativeQrStarted = false;
  bool _nativeQrCancelled = false;
  final Map<String, String> _nativeQrCookies = <String, String>{};
  final List<_NativeQrCookie> _nativeQrCookieJar = <_NativeQrCookie>[];
  Map<String, dynamic>? _nativeQrScanData;

  bool get _isChatPage =>
      Uri.tryParse(_currentUrl ?? '')?.host == 'chat.zalo.me';

  @override
  void initState() {
    super.initState();
    _initialLoginUrl = _freshLoginUrl();
    _commandBus = ref.read(zaloWebCommandBusProvider);
    _commandBus.attach(_executeZaloWebCommand);
    _startCountdown();
    unawaited(_startNativeQrLogin());
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _nativeQrCancelled = true;
    _commandBus.detach(_executeZaloWebCommand);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      body: SafeArea(
        child: Column(
          children: [
            _QrHeader(onBack: widget.onClose),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(24, 18, 24, 28),
                child: Column(
                  children: [
                    Text(
                      'Hướng dẫn liên kết Zalo với Zauto Pro',
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Sử dụng 2 thiết bị:',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppTheme.textPrimary,
                        fontSize: 16,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      '1 thiết bị đăng nhập Zalo',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppTheme.textPrimary,
                        fontSize: 16,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      '1 thiết bị đăng nhập Zauto Pro',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppTheme.textPrimary,
                        fontSize: 16,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 18),
                    _QrProgressSteps(
                      scanned: _qrScanned,
                      loggedIn: _loggedIn || _isChatPage,
                    ),
                    const SizedBox(height: 26),
                    _ZaloQrPreview(
                      engine: _buildQrEngineView(),
                      qrDataUrl: _qrDataUrl,
                      qrImageUrl: _qrImageUrl,
                      isReady: _qrDataUrl != null || _qrImageUrl != null,
                      statusMessage: _statusMessage,
                      errorMessage: _lastError,
                      isExpired: _secondsLeft <= 0,
                      onReload: _reloadQr,
                    ),
                    const SizedBox(height: 18),
                    if (_showQrDebug && _debugMessage != null) ...[
                      Text(
                        _debugMessage!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Color(0xFF6B7280),
                          fontSize: 12,
                          height: 1.25,
                        ),
                      ),
                      const SizedBox(height: 10),
                    ],
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(
                          Icons.timer_outlined,
                          size: 20,
                          color: AppTheme.textPrimary,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          _formattedSecondsLeft,
                          style: const TextStyle(
                            color: AppTheme.textPrimary,
                            fontSize: 18,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    TextButton.icon(
                      onPressed: widget.onClose,
                      icon: const Icon(
                        Icons.close,
                        color: Color(0xFFE11D48),
                        size: 24,
                      ),
                      label: const Text(
                        'Hủy',
                        style: TextStyle(
                          color: Color(0xFFE11D48),
                          fontSize: 18,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 14,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFF3B30),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      alignment: Alignment.center,
                      child: const Text(
                        'Lưu ý quan trọng khi liên kết',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        '1. Không chụp ảnh để quét mã QR\n'
                        '2. Xác nhận là Tôi khi đăng nhập thành công\n'
                        '3. Không đăng nhập Zalo trên Web đồng thời\n'
                        '4. Không đăng xuất phiên bản đã đăng nhập khỏi\n'
                        '   Web của Zauto Pro',
                        style: TextStyle(
                          color: AppTheme.textPrimary,
                          fontSize: 16,
                          height: 1.42,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildQrEngineView() {
    return const SizedBox.shrink();
  }

  // ignore: unused_element
  Widget _buildLegacyWebQrEngineView() {
    return InAppWebView(
      initialUrlRequest: URLRequest(url: WebUri(_initialLoginUrl)),
      initialUserScripts: UnmodifiableListView<UserScript>([
        UserScript(
          source: _desktopEnvironmentScript,
          injectionTime: UserScriptInjectionTime.AT_DOCUMENT_START,
          forMainFrameOnly: false,
        ),
      ]),
      initialSettings: InAppWebViewSettings(
        javaScriptEnabled: true,
        domStorageEnabled: true,
        databaseEnabled: true,
        cacheEnabled: true,
        useShouldOverrideUrlLoading: true,
        sharedCookiesEnabled: true,
        userAgent: _desktopUserAgent,
        preferredContentMode: UserPreferredContentMode.DESKTOP,
        underPageBackgroundColor: Colors.white,
        transparentBackground: false,
        disableHorizontalScroll: true,
        disableVerticalScroll: true,
        pageZoom: 1,
        supportZoom: false,
      ),
      onWebViewCreated: _onWebViewCreated,
      onLoadStart: (_, url) {
        if (!mounted) return;
        setState(() {
          _currentUrl = url?.toString();
          _lastError = null;
          _statusMessage = 'Đang tải trang đăng nhập Zalo.';
        });
      },
      onLoadStop: (_, url) {
        if (!mounted) return;
        setState(() {
          _currentUrl = url?.toString() ?? _currentUrl;
        });
        unawaited(_handleLoadStop());
      },
      onProgressChanged: (_, progress) {
        if (!mounted || _qrDataUrl != null || _qrImageUrl != null) {
          return;
        }
        setState(() {
          _statusMessage = progress >= 100
              ? 'Đang chờ mã QR đăng nhập.'
              : 'Đang tạo mã QR: $progress%';
        });
      },
      onReceivedError: (_, request, error) {
        if (request.isForMainFrame != true || !mounted) return;
        setState(() {
          _lastError = 'Không tạo được QR: ${error.description}';
          _statusMessage = 'Không tạo được mã QR.';
        });
      },
      onConsoleMessage: (_, consoleMessage) {
        debugPrint(
          'Zalo Web console: ${consoleMessage.message}',
          wrapWidth: 1024,
        );
      },
      shouldOverrideUrlLoading: (_, navigationAction) async {
        final url = navigationAction.request.url?.toString();
        if (mounted && url != null) {
          setState(() => _currentUrl = url);
        }
        return NavigationActionPolicy.ALLOW;
      },
    );
  }

  String get _formattedSecondsLeft {
    final minutes = _secondsLeft ~/ 60;
    final seconds = _secondsLeft % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  void _startCountdown() {
    _countdownTimer?.cancel();
    _secondsLeft = 179;
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() {
        if (_secondsLeft > 0) {
          _secondsLeft -= 1;
        } else {
          _lastError = 'QR đã hết hạn. Bấm Làm mới QR để lấy mã mới.';
          _statusMessage = 'QR đã hết hạn.';
        }
      });
    });
  }

  Future<void> _startNativeQrLogin() async {
    if (_nativeQrStarted) return;
    _nativeQrStarted = true;
    _nativeQrCancelled = false;
    _nativeQrCookies.clear();
    _nativeQrCookieJar.clear();

    try {
      _setQrStatus('Đang tạo mã QR đăng nhập Zalo.', null);
      final loginVersion = await _nativeLoadLoginVersion();
      if (loginVersion.isEmpty) {
        throw const _NativeQrException('Không lấy được phiên bản QR login.');
      }
      await _nativePostJson(
        'https://id.zalo.me/account/logininfo',
        {'continue': 'https://zalo.me/pc', 'v': loginVersion},
        referer:
            'https://id.zalo.me/account?continue=https%3A%2F%2Fzalo.me%2Fpc',
      );
      await _nativePostJson(
        'https://id.zalo.me/account/verify-client',
        {
          'type': 'device',
          'continue': 'https://zalo.me/pc',
          'v': loginVersion,
        },
        referer:
            'https://id.zalo.me/account?continue=https%3A%2F%2Fzalo.me%2Fpc',
      );
      final generated = await _nativePostJson(
        'https://id.zalo.me/account/authen/qr/generate',
        {'continue': 'https://zalo.me/pc', 'v': loginVersion},
        referer:
            'https://id.zalo.me/account?continue=https%3A%2F%2Fzalo.me%2Fpc',
      );
      final data = generated['data'];
      if (data is! Map) {
        throw _NativeQrException(
          'QR generate không có data: ${jsonEncode(generated)}',
        );
      }
      final code = data['code']?.toString() ?? '';
      final image = data['image']?.toString() ?? '';
      if (code.isEmpty || image.isEmpty) {
        throw _NativeQrException(
          'QR generate thiếu code/image: ${jsonEncode(generated)}',
        );
      }
      if (!mounted || _nativeQrCancelled) return;
      setState(() {
        _qrDataUrl = image.startsWith('data:image')
            ? image
            : 'data:image/png;base64,$image';
        _qrImageUrl = null;
        _lastError = null;
        _statusMessage = 'Quét QR bằng Zalo để liên kết.';
      });
      debugPrint('ZCA QR API generated code=${code.takePrefix(16)}');
      await _nativeWaitForScan(loginVersion, code);
      await _nativeWaitForConfirm(loginVersion, code);
      await _nativeCheckSession();
      Map<String, dynamic> userInfo = const <String, dynamic>{};
      try {
        userInfo = await _nativeGetUserInfo();
      } catch (error) {
        debugPrint('ZCA QR API userinfo skipped: $error');
      }
      await _finishNativeQrLogin(userInfo);
    } catch (error) {
      debugPrint('ZCA QR API login failed: $error');
      if (!mounted || _nativeQrCancelled) return;
      setState(() {
        _lastError = error.toString();
        _statusMessage = 'Không tạo/hoàn tất được QR native.';
      });
    }
  }

  void _setQrStatus(String status, String? error) {
    if (!mounted) return;
    setState(() {
      _statusMessage = status;
      _lastError = error;
    });
  }

  Future<String> _nativeLoadLoginVersion() async {
    final response = await _nativeRequest(
      'GET',
      Uri.parse(
        'https://id.zalo.me/account?continue=https%3A%2F%2Fchat.zalo.me%2F',
      ),
      referer: 'https://chat.zalo.me/',
      accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    );
    final match = RegExp(r'https:\/\/stc-zlogin\.zdn\.vn\/main-([\d.]+)\.js')
        .firstMatch(response);
    return match?.group(1) ?? '';
  }

  Future<void> _nativeWaitForScan(String version, String code) async {
    while (!_nativeQrCancelled) {
      final result = await _nativePostJson(
        'https://id.zalo.me/account/authen/qr/waiting-scan',
        {
          'code': code,
          'continue': 'https://chat.zalo.me/',
          'v': version,
        },
        referer:
            'https://id.zalo.me/account?continue=https%3A%2F%2Fchat.zalo.me%2F',
      );
      final errorCode = result['error_code']?.toString();
      if (errorCode == '8') continue;
      if (errorCode == '-14') {
        throw const _NativeQrException(
          'QR đã hết hạn. Bấm Tải lại QR để lấy mã mới.',
        );
      }
      if (result['data'] is! Map) {
        debugPrint('ZCA QR API scan unexpected: ${jsonEncode(result)}');
        throw const _NativeQrException('Không nhận được trạng thái scan QR.');
      }
      _nativeQrScanData = Map<String, dynamic>.from(result['data'] as Map);
      _zaloDisplayName = _nativeQrScanData?['display_name']?.toString() ??
          _nativeQrScanData?['name']?.toString() ??
          _zaloDisplayName;
      _zaloAvatarUrl = _nativeQrScanData?['avatar']?.toString() ??
          _nativeQrScanData?['avatar_url']?.toString() ??
          _zaloAvatarUrl;
      if (!mounted) return;
      setState(() {
        _qrScanned = true;
        _statusMessage = 'Đã quét QR. Hãy xác nhận đăng nhập trên Zalo.';
      });
      return;
    }
  }

  Future<void> _nativeWaitForConfirm(String version, String code) async {
    while (!_nativeQrCancelled) {
      final result = await _nativePostJson(
        'https://id.zalo.me/account/authen/qr/waiting-confirm',
        {
          'code': code,
          'gToken': '',
          'gAction': 'CONFIRM_QR',
          'continue': 'https://chat.zalo.me/',
          'v': version,
        },
        referer:
            'https://id.zalo.me/account?continue=https%3A%2F%2Fchat.zalo.me%2F',
      );
      final errorCode = result['error_code']?.toString();
      if (errorCode == '8') continue;
      if (errorCode == '-13') {
        throw const _NativeQrException('Bạn đã từ chối đăng nhập QR.');
      }
      if (errorCode != '0') {
        throw _NativeQrException('QR confirm lỗi: ${jsonEncode(result)}');
      }
      if (!mounted) return;
      setState(() {
        _loggedIn = true;
        _statusMessage = 'Đã xác nhận. Đang nhận session Zalo...';
      });
      return;
    }
  }

  Future<void> _nativeCheckSession() async {
    await _nativeRequest(
      'GET',
      Uri.parse(
        'https://id.zalo.me/account/checksession?continue=https%3A%2F%2Fchat.zalo.me%2Findex.html',
      ),
      referer:
          'https://id.zalo.me/account?continue=https%3A%2F%2Fchat.zalo.me%2F',
      accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    );
  }

  Future<Map<String, dynamic>> _nativeGetUserInfo() async {
    final raw = await _nativeRequest(
      'GET',
      Uri.parse('https://jr.chat.zalo.me/jr/userinfo'),
      referer: 'https://chat.zalo.me/',
      accept: '*/*',
    );
    final decoded = jsonDecode(raw);
    if (decoded is Map) return Map<String, dynamic>.from(decoded);
    throw const _NativeQrException('UserInfo không hợp lệ.');
  }

  Future<void> _finishNativeQrLogin(Map<String, dynamic> userInfo) async {
    final infoRoot = userInfo['data'];
    final info = infoRoot is Map && infoRoot['info'] is Map
        ? Map<String, dynamic>.from(infoRoot['info'] as Map)
        : <String, dynamic>{};
    final cookieHeader =
        _nativeCookieHeaderFor(Uri.parse('https://wpa.chat.zalo.me/'));
    if (!cookieHeader.contains('zpw_sek')) {
      throw const _NativeQrException('Session QR thiếu zpw_sek.');
    }
    debugPrint(
      'ZCA QR cookie jar: ${_nativeQrCookieJar.map((cookie) => '${cookie.name}@${cookie.domain}${cookie.path}${cookie.hostOnly ? ':host' : ''}').join(', ')}',
      wrapWidth: 1024,
    );
    _zaloDisplayName = info['display_name']?.toString() ??
        info['name']?.toString() ??
        _zaloDisplayName;
    _zaloAvatarUrl =
        info['avatar']?.toString() ?? info['avatar_url']?.toString();
    _zaloChatUid = info['uid']?.toString() ??
        (infoRoot is Map ? infoRoot['uid']?.toString() : null) ??
        _nativeQrScanData?['uid']?.toString();
    _zaloCredentialPayload = _mergeCredentialPayload(_zaloCredentialPayload, {
      'source': 'zca-native-qr-api',
      'collectedAt': DateTime.now().toUtc().toIso8601String(),
      'chatUid': _zaloChatUid ?? '',
      'imei': _generateZaloUuid(_desktopUserAgent),
      'userAgent': _desktopUserAgent,
      'language': 'vi',
      'cookies': cookieHeader,
      'cookieJar': _nativeQrCookieJar.map((cookie) => cookie.toMap()).toList(),
      'zpwSek': _nativeQrCookies['zpw_sek'] ?? '',
      'zpsid': _nativeQrCookies['zpsid'] ?? '',
      'zloginSession': _nativeQrCookies['zlogin_session'] ?? '',
      'zpdid': _nativeQrCookies['zpdid'] ?? '',
    });
    _zaloCredentialPayload = await ref
        .read(zcaNativeGroupServiceProvider)
        .resolveLoginCredentials(_zaloCredentialPayload!);
    if (!mounted) return;
    setState(() {
      _qrScanned = true;
      _loggedIn = true;
      _lastError = null;
      _statusMessage = 'Đăng nhập Zalo thành công. Đang chuyển về Canh me...';
    });
    await _persistZaloConnection();
    Future<void>.delayed(const Duration(milliseconds: 600), () {
      if (mounted) widget.onClose?.call();
    });
  }

  Future<Map<String, dynamic>> _nativePostJson(
    String url,
    Map<String, String> body, {
    required String referer,
  }) async {
    final raw = await _nativeRequest(
      'POST',
      Uri.parse(url),
      referer: referer,
      accept: '*/*',
      body: body,
    );
    final decoded = jsonDecode(raw);
    if (decoded is Map) return Map<String, dynamic>.from(decoded);
    throw _NativeQrException('$url trả JSON không hợp lệ.');
  }

  Future<String> _nativeRequest(
    String method,
    Uri uri, {
    required String referer,
    required String accept,
    Map<String, String>? body,
    int redirectDepth = 0,
  }) async {
    if (redirectDepth > 6) {
      throw const _NativeQrException('QR redirect quá nhiều lần.');
    }
    final client = io.HttpClient()
      ..connectionTimeout = const Duration(seconds: 35)
      ..idleTimeout = const Duration(seconds: 35);
    try {
      final request = await client.openUrl(method, uri);
      request.followRedirects = false;
      request.headers
        ..set('accept', accept)
        ..set('accept-language', 'vi-VN,vi;q=0.9,en-US;q=0.6,en;q=0.5')
        ..set('user-agent', _desktopUserAgent)
        ..set('referer', referer)
        ..set('sec-ch-ua', '"Chromium";v="124", "Google Chrome";v="124"')
        ..set('sec-ch-ua-mobile', '?0')
        ..set('sec-ch-ua-platform', '"Windows"')
        ..set('referrer-policy', 'strict-origin-when-cross-origin');
      final cookieHeader = _nativeCookieHeaderFor(uri);
      if (cookieHeader.isNotEmpty) {
        request.headers.set(io.HttpHeaders.cookieHeader, cookieHeader);
      }
      if (body != null) {
        final form = body.entries
            .map((e) =>
                '${Uri.encodeQueryComponent(e.key)}=${Uri.encodeQueryComponent(e.value)}')
            .join('&');
        final bytes = utf8.encode(form);
        request.headers
          ..set(
            io.HttpHeaders.contentTypeHeader,
            'application/x-www-form-urlencoded',
          )
          ..set(io.HttpHeaders.contentLengthHeader, bytes.length);
        request.add(bytes);
      }
      final response = await request.close();
      _storeNativeCookies(response.cookies, uri);
      final location = response.headers.value(io.HttpHeaders.locationHeader);
      if (location != null && location.isNotEmpty) {
        return _nativeRequest(
          'GET',
          uri.resolve(location),
          referer: 'https://id.zalo.me/',
          accept: accept,
          redirectDepth: redirectDepth + 1,
        );
      }
      final text = await utf8.decodeStream(response);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw _NativeQrException(
          '${uri.path} HTTP ${response.statusCode}: ${text.takePrefix(180)}',
        );
      }
      return text;
    } finally {
      client.close(force: true);
    }
  }

  void _storeNativeCookies(List<io.Cookie> cookies, Uri sourceUri) {
    for (final cookie in cookies) {
      if (cookie.name.isEmpty || cookie.value.isEmpty) continue;
      final domain = ((cookie.domain?.isNotEmpty == true)
              ? cookie.domain!
              : sourceUri.host)
          .toLowerCase()
          .replaceFirst(RegExp(r'^\.'), '');
      final path = cookie.path?.isNotEmpty == true ? cookie.path! : '/';
      final next = _NativeQrCookie(
        name: cookie.name,
        value: cookie.value,
        domain: domain,
        path: path,
        hostOnly: cookie.domain == null || cookie.domain!.isEmpty,
      );
      _nativeQrCookies[cookie.name] = cookie.value;
      final index = _nativeQrCookieJar.indexWhere(
        (item) =>
            item.name == next.name &&
            item.domain == next.domain &&
            item.path == next.path,
      );
      if (index >= 0) {
        _nativeQrCookieJar[index] = next;
      } else {
        _nativeQrCookieJar.add(next);
      }
    }
  }

  String _nativeCookieHeaderFor(Uri uri) {
    final cookies = _dedupeNativeCookiesForUri(_nativeQrCookieJar, uri);
    return cookies.map((cookie) => '${cookie.name}=${cookie.value}').join('; ');
  }

  String _freshLoginUrl() {
    _loginAttempt += 1;
    final separator = _zaloLoginUrl.contains('?') ? '&' : '?';
    return '$_zaloLoginUrl${separator}zauto_ts=${DateTime.now().millisecondsSinceEpoch}_$_loginAttempt';
  }

  void _onWebViewCreated(InAppWebViewController controller) {
    _controller = controller;
    controller.addJavaScriptHandler(
      handlerName: 'onZautoQrExtracted',
      callback: (arguments) {
        for (final argument in arguments) {
          if (argument is! Map) continue;
          final dataUrl = (argument['dataUrl'] ?? '').toString();
          final imageUrl = (argument['imageUrl'] ?? '').toString();
          final scanned = argument['scanned'] == true;
          final loggedIn = argument['loggedIn'] == true;
          final displayName = (argument['displayName'] ??
                  argument['display_name'] ??
                  argument['name'] ??
                  '')
              .toString();
          final avatarUrl =
              (argument['avatarUrl'] ?? argument['avatar'] ?? '').toString();
          final chatUid =
              (argument['chatUid'] ?? argument['chat_uid'] ?? '').toString();
          final zcaCredentials = argument['zcaCredentials'];
          if (zcaCredentials is Map) {
            _zaloCredentialPayload = Map<String, dynamic>.from(zcaCredentials);
            debugPrint(
              'Zalo credentials candidate: ${jsonEncode(_zaloCredentialPayload)}',
              wrapWidth: 1024,
            );
          }
          if (dataUrl.isEmpty && imageUrl.isEmpty && !scanned && !loggedIn) {
            continue;
          }
          if (!mounted) return {'ok': false};
          setState(() {
            _qrDataUrl = dataUrl.isEmpty ? _qrDataUrl : dataUrl;
            _qrImageUrl = imageUrl.isEmpty ? _qrImageUrl : imageUrl;
            _qrScanned = scanned || loggedIn || _qrScanned;
            _loggedIn = loggedIn || _loggedIn;
            if (displayName.isNotEmpty) _zaloDisplayName = displayName;
            if (avatarUrl.isNotEmpty) _zaloAvatarUrl = avatarUrl;
            if (chatUid.isNotEmpty) _zaloChatUid = chatUid;
            _lastError = null;
            _statusMessage = loggedIn
                ? 'Đã xác nhận đăng nhập. Đang dựng credential Zalo như APK...'
                : scanned
                    ? 'Đã quét QR. Vui lòng xác nhận trên Zalo.'
                    : 'Đã tạo QR. Hãy quét bằng Zalo trên thiết bị khác.';
          });
          if (loggedIn) {
            unawaited(_completeQrConfirmWithNativeCredentials());
          }
          // The APK extractor returns SVG QR data. Keep this DOM-extracted
          // image as the active source; bitmap cropping is intentionally not
          // promoted here because iOS WebView screenshots can return a blank
          // white QR container before the SVG styles finish painting.
          return {'ok': true};
        }
        return {'ok': false};
      },
    );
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
        final conversationCount = _payloadListLength(payload, 'conversations');
        if (conversationCount > 0) {
          _scheduleCloseAfterGroupSync(conversationCount);
        }
        return {'ok': true};
      },
    );
    controller.addJavaScriptHandler(
      handlerName: 'onZautoQrDebug',
      callback: (arguments) {
        final argument = arguments.isEmpty ? null : arguments.first;
        if (argument is! Map || !mounted) return {'ok': false};
        final reason = (argument['reason'] ?? '').toString();
        final url = (argument['url'] ?? '').toString();
        final text = (argument['text'] ?? '').toString();
        final api = (argument['api'] ?? '').toString();
        final counts = argument['counts'];
        final viewport = argument['viewport'];
        final nextMessage = [
          if (reason.isNotEmpty) reason,
          if (api.isNotEmpty) api,
          if (counts != null) 'DOM $counts',
          if (viewport != null) 'viewport $viewport',
          if (url.isNotEmpty) Uri.tryParse(url)?.host ?? url,
          if (text.isNotEmpty) text,
        ].join(' · ');
        debugPrint('Zalo QR debug: $nextMessage');
        setState(() {
          if (nextMessage.isNotEmpty) {
            final debugLength =
                nextMessage.length > 220 ? 220 : nextMessage.length;
            _debugMessage = nextMessage.substring(0, debugLength);
          }
          if (_qrDataUrl == null && _qrImageUrl == null) {
            final statusLength =
                nextMessage.length > 180 ? 180 : nextMessage.length;
            _statusMessage = nextMessage.isEmpty
                ? 'Đang chờ Zalo tạo QR.'
                : nextMessage.substring(0, statusLength);
          }
        });
        return {'ok': true};
      },
    );
  }

  Future<void> _handleLoadStop() async {
    final cookieCredentials = await _collectStoredZaloCookieCredentials();
    if (_hasUsableCredentialPayload(cookieCredentials)) {
      _zaloCredentialPayload =
          _mergeCredentialPayload(_zaloCredentialPayload, cookieCredentials!);
      await _persistZaloConnection();
      if (mounted) {
        setState(() {
          _qrScanned = true;
          _loggedIn = true;
          _lastError = null;
          _statusMessage = 'Đã có phiên Zalo. Đang chuyển về Canh me...';
        });
        Future<void>.delayed(const Duration(milliseconds: 250), () {
          if (mounted) widget.onClose?.call();
        });
      }
      return;
    }

    if (_isChatPage || await _hasLoggedInChatSession()) {
      await _installZaloBridge();
      await _persistZaloConnection();
      if (mounted) {
        setState(() {
          _qrScanned = true;
          _loggedIn = true;
          _lastError = null;
          _statusMessage = 'Đã đăng nhập. Đang tải danh sách nhóm Zalo...';
        });
      }
      return;
    }

    if (_finishingLogin || _loggedIn || _qrScanned) {
      if (mounted) {
        setState(() {
          _lastError = null;
          _statusMessage =
              'Đã xác nhận đăng nhập. Đang dựng phiên Zalo, không tạo QR mới.';
        });
      }
      return;
    }

    await _installQrExtractor();
  }

  Future<bool> _hasLoggedInChatSession() async {
    final controller = _controller;
    if (controller == null || !_isChatPage) return false;

    try {
      final result = await controller.evaluateJavascript(
        source: r'''
JSON.stringify((() => {
  const hasChatContainer =
    document.querySelector('#app') !== null ||
    document.querySelector('.chat-container') !== null ||
    document.querySelector('[data-translate-inner="KEY_ZCHAT_CONVERSATION"]') !== null;
  const cookies = document.cookie || '';
  const hasSessionCookies = cookies.includes('zpsid') || cookies.includes('zpw_sek');
  const hasQr =
    document.querySelector('.qrcode') !== null ||
    document.querySelector('.qr-container') !== null;
  return {
    isLoggedIn: hasChatContainer && hasSessionCookies && !hasQr,
    hasQr,
    hasChatContainer,
    hasSessionCookies
  };
})())
''',
      );
      final decoded = jsonDecode(result?.toString() ?? '{}');
      return decoded is Map && decoded['isLoggedIn'] == true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _installQrExtractor() async {
    final controller = _controller;
    if (controller == null) return;
    if (_finishingLogin || _loggedIn || _qrScanned) return;

    try {
      await controller.evaluateJavascript(source: _desktopEnvironmentScript);
      await controller.evaluateJavascript(source: _qrExtractorScript);
      await Future<void>.delayed(const Duration(milliseconds: 500));
      await controller.evaluateJavascript(source: 'window.__zautoFindQr?.();');
      await Future<void>.delayed(const Duration(milliseconds: 1500));
      if (!mounted) return;
      if (_qrDataUrl == null && _qrImageUrl == null) {
        await controller.evaluateJavascript(
          source: 'window.__zautoFetchQrApi?.();',
        );
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _lastError = 'Không đọc được QR từ trang đăng nhập: $error';
      });
    }
  }

  Future<void> _installZaloBridge() async {
    final controller = _controller;
    if (controller == null) return;

    try {
      await controller.evaluateJavascript(source: _desktopEnvironmentScript);
      await controller.evaluateJavascript(source: zaloInjectedScript);
    } catch (_) {}
  }

  int _payloadListLength(dynamic payload, String key) {
    if (payload is! Map) return 0;
    final value = payload[key];
    return value is List ? value.length : 0;
  }

  void _scheduleCloseAfterGroupSync(int conversationCount) {
    if (_closeScheduled) return;
    _closeScheduled = true;
    if (mounted) {
      setState(() {
        _statusMessage =
            'Đã tải $conversationCount nhóm Zalo. Đang chuyển về Canh me...';
      });
    }
    Future<void>.delayed(const Duration(milliseconds: 900), () {
      if (mounted) widget.onClose?.call();
    });
  }

  Future<void> _persistZaloConnection() async {
    if (_zaloConnectionSaved) return;
    _zaloConnectionSaved = true;
    await ref.read(accountControllerProvider.notifier).updateZaloConnection(
          connected: true,
          displayName: _zaloDisplayName,
          avatarUrl: _zaloAvatarUrl,
          chatUid: _zaloChatUid,
          credentialsReady: _zaloCredentialPayload != null,
          credentialPayload: _zaloCredentialPayload,
        );
  }

  bool _hasUsableCredentialPayload(Map<String, dynamic>? payload) {
    if (payload == null) return false;
    String pick(String key) => (payload[key] ?? '').toString();
    final serviceMap =
        payload['zpwServiceMap'] ?? payload['zpw_service_map_v3'];
    if (pick('imei').isNotEmpty &&
        (pick('secretKey').isNotEmpty ||
            pick('zpwEnk').isNotEmpty ||
            pick('zpw_enk').isNotEmpty) &&
        serviceMap is Map) {
      return true;
    }
    final endpoints = payload['endpoints'];
    if (endpoints is Map) {
      for (final value in endpoints.values) {
        if (value is Map) {
          final text = [
            value['text'],
            jsonEncode(value['json'] ?? const {}),
          ].join(' ');
          if (text.contains('zpw_sek') &&
              (text.contains('secretKey') || text.contains('imei'))) {
            return true;
          }
        }
      }
    }
    return false;
  }

  Future<void> _completeQrConfirmWithNativeCredentials() async {
    if (_finishingLogin) return;
    if (mounted) {
      setState(() {
        _qrScanned = true;
        _loggedIn = false;
        _lastError = null;
        _statusMessage =
            'Đã xác nhận QR. Đang lấy credential/session Zalo giống APK...';
      });
    }

    await Future<void>.delayed(const Duration(milliseconds: 1600));
    final nativeCredentials = await _collectNativeZaloCredentials();
    if (nativeCredentials != null) {
      _zaloCredentialPayload = _mergeCredentialPayload(
        _zaloCredentialPayload,
        nativeCredentials,
      );
      debugPrint(
        'Zalo native credentials candidate: ${jsonEncode(_zaloCredentialPayload)}',
        wrapWidth: 1024,
      );
    }

    if (_hasUsableCredentialPayload(_zaloCredentialPayload)) {
      await _finishZaloLogin();
      return;
    }

    if (!mounted) return;
    setState(() {
      _loggedIn = false;
      _lastError =
          'Đã xác nhận QR nhưng chưa dựng được credential Zalo Web/ZCA. Không tạo QR mới.';
      _statusMessage =
          'QR đã xác nhận, nhưng thiếu credential/session để tải nhóm. Đang giữ phiên để kiểm tra.';
    });
  }

  Map<String, dynamic> _mergeCredentialPayload(
    Map<String, dynamic>? previous,
    Map<String, dynamic> next,
  ) {
    final merged = <String, dynamic>{
      if (previous != null) ...previous,
      ...next,
    };
    final previousEndpoints = previous?['endpoints'];
    final nextEndpoints = next['endpoints'];
    if (previousEndpoints is Map || nextEndpoints is Map) {
      merged['endpoints'] = <String, dynamic>{
        if (previousEndpoints is Map) ...previousEndpoints,
        if (nextEndpoints is Map) ...nextEndpoints,
      };
    }
    for (final key in const [
      'imei',
      'secretKey',
      'zpwSek',
      'zpwEnk',
      'zcid',
      'zcidExt',
      'signKey',
    ]) {
      final current = (merged[key] ?? '').toString();
      final previousValue = (previous?[key] ?? '').toString();
      if (current.isEmpty && previousValue.isNotEmpty) {
        merged[key] = previousValue;
      }
    }
    return merged;
  }

  Future<Map<String, dynamic>?> _collectNativeZaloCredentials() async {
    final controller = _controller;
    if (controller == null) return null;

    String pageCookies = '';
    try {
      pageCookies = (await controller.evaluateJavascript(
            source: 'document.cookie || ""',
          ))
              ?.toString() ??
          '';
    } catch (_) {}

    final cookies = <String, String>{};
    void addCookieHeader(String header) {
      for (final part in header.split(';')) {
        final index = part.indexOf('=');
        if (index <= 0) continue;
        final name = part.substring(0, index).trim();
        final value = part.substring(index + 1).trim();
        if (name.isNotEmpty && value.isNotEmpty) cookies[name] = value;
      }
    }

    addCookieHeader(pageCookies);
    final cookieManager = CookieManager.instance();
    for (final url in const [
      'https://id.zalo.me/',
      'https://chat.zalo.me/',
      'https://wpa.chat.zalo.me/',
    ]) {
      try {
        final webCookies = await cookieManager.getCookies(url: WebUri(url));
        for (final cookie in webCookies) {
          final name = cookie.name;
          final value = cookie.value;
          if (name.isNotEmpty && value.toString().isNotEmpty) {
            cookies[name] = value.toString();
          }
        }
      } catch (_) {}
    }

    final artifacts = <String, dynamic>{
      'source': 'native-dart-qr-confirm',
      'collectedAt': DateTime.now().toUtc().toIso8601String(),
      'chatUid': _zaloChatUid ?? '',
      'userAgent': _desktopUserAgent,
      'language': 'vi',
      'cookies': cookies.entries.map((e) => '${e.key}=${e.value}').join('; '),
      'endpoints': <String, dynamic>{},
    };

    final endpoints = artifacts['endpoints']! as Map<String, dynamic>;
    final client = io.HttpClient()
      ..connectionTimeout = const Duration(seconds: 12)
      ..idleTimeout = const Duration(seconds: 12);

    try {
      Future<Map<String, dynamic>> requestArtifact(
        String method,
        Uri uri, {
        String? body,
        Map<String, String> extraHeaders = const {},
      }) async {
        try {
          final request = await client.openUrl(method, uri);
          request.followRedirects = false;
          request.headers.set('Accept', 'application/json, text/plain, */*');
          request.headers.set('User-Agent', _desktopUserAgent);
          request.headers.set('Origin', 'https://id.zalo.me');
          request.headers.set('Referer', _zaloLoginUrl);
          request.headers.set('X-Requested-With', 'XMLHttpRequest');
          final cookieHeader =
              cookies.entries.map((e) => '${e.key}=${e.value}').join('; ');
          if (cookieHeader.isNotEmpty) {
            request.headers.set(io.HttpHeaders.cookieHeader, cookieHeader);
          }
          for (final entry in extraHeaders.entries) {
            request.headers.set(entry.key, entry.value);
          }
          if (body != null) {
            request.headers.contentType = io.ContentType(
              'application',
              'x-www-form-urlencoded',
              charset: 'utf-8',
            );
            request.write(body);
          }
          final response = await request.close();
          final text = await utf8.decodeStream(response);
          dynamic jsonValue;
          try {
            jsonValue = jsonDecode(text);
          } catch (_) {}
          final setCookie = response.cookies
              .map((cookie) => '${cookie.name}=${cookie.value}')
              .join('; ');
          addCookieHeader(setCookie);
          return {
            'ok': response.statusCode >= 200 && response.statusCode < 300,
            'status': response.statusCode,
            'method': method,
            'url': uri.toString(),
            'text': text.length > 4000 ? text.substring(0, 4000) : text,
            'json': jsonValue,
            'setCookie': setCookie,
            'redirect':
                response.redirects.map((e) => e.location.toString()).toList(),
          };
        } catch (error) {
          return {
            'ok': false,
            'status': 0,
            'method': method,
            'url': uri.toString(),
            'error': error.toString(),
          };
        }
      }

      endpoints['idCheckSession'] = await requestArtifact(
        'GET',
        Uri.parse(
          'https://id.zalo.me/account/checksession?continue=https%3A%2F%2Fchat.zalo.me%2Findex.html',
        ),
      );
      endpoints['idLoginInfo'] = await requestArtifact(
        'GET',
        Uri.parse('https://id.zalo.me/account/logininfo'),
      );
      endpoints['idVerifyClient'] = await requestArtifact(
        'POST',
        Uri.parse('https://id.zalo.me/account/verify-client'),
        body: Uri(queryParameters: {
          'type': 'device',
          'continue': 'https://chat.zalo.me/',
          'computer_name': 'Zauto Pro',
          'browser': 'Chrome',
          'os': 'Mac OS',
        }).query,
      );
      endpoints['wpaLoginInfoGet'] = await requestArtifact(
        'GET',
        Uri.parse('https://wpa.chat.zalo.me/api/login/getLoginInfo'),
        extraHeaders: {
          'Origin': 'https://chat.zalo.me',
          'Referer': 'https://chat.zalo.me/',
        },
      );
      endpoints['wpaLoginInfoPost'] = await requestArtifact(
        'POST',
        Uri.parse('https://wpa.chat.zalo.me/api/login/getLoginInfo'),
        body: '',
        extraHeaders: {
          'Origin': 'https://chat.zalo.me',
          'Referer': 'https://chat.zalo.me/',
        },
      );
      endpoints['wpaServerInfoGet'] = await requestArtifact(
        'GET',
        Uri.parse('https://wpa.chat.zalo.me/api/login/getServerInfo'),
        extraHeaders: {
          'Origin': 'https://chat.zalo.me',
          'Referer': 'https://chat.zalo.me/',
        },
      );
      endpoints['wpaServerInfoPost'] = await requestArtifact(
        'POST',
        Uri.parse('https://wpa.chat.zalo.me/api/login/getServerInfo'),
        body: '',
        extraHeaders: {
          'Origin': 'https://chat.zalo.me',
          'Referer': 'https://chat.zalo.me/',
        },
      );
      final encryptedServerInfoBodies = _buildEncryptedServerInfoBodies();
      for (final entry in encryptedServerInfoBodies.entries) {
        endpoints['wpaServerInfoEncrypted_${entry.key}'] =
            await requestArtifact(
          'POST',
          Uri.parse('https://wpa.chat.zalo.me/api/login/getServerInfo'),
          body: entry.value,
          extraHeaders: {
            'Origin': 'https://chat.zalo.me',
            'Referer': 'https://chat.zalo.me/',
          },
        );
      }
    } finally {
      client.close(force: true);
    }

    final flattened = jsonEncode(endpoints);
    String findValue(List<String> keys) {
      for (final key in keys) {
        final regex = RegExp(
          '"${RegExp.escape(key)}"\\s*:\\s*"([^"]+)"',
          caseSensitive: false,
        );
        final match = regex.firstMatch(flattened);
        if (match != null) return match.group(1) ?? '';
      }
      return '';
    }

    artifacts['imei'] = findValue(['imei', 'deviceId', 'device_id']);
    artifacts['secretKey'] =
        findValue(['secretKey', 'secret_key', 'skey', 'key']);
    artifacts['zpwSek'] = findValue(['zpw_sek', 'zpwSek']);
    artifacts['zpwEnk'] = findValue(['zpw_enk', 'zpwEnk']);
    artifacts['zcid'] = findValue(['zcid']);
    artifacts['zcidExt'] = findValue(['zcid_ext', 'zcidExt']);
    artifacts['signKey'] = findValue(['signkey', 'signKey']);
    artifacts['zpwSek'] = (artifacts['zpwSek'] ?? '').toString().isNotEmpty
        ? artifacts['zpwSek']
        : cookies['zpw_sek'] ?? '';
    artifacts['zpsid'] = cookies['zpsid'] ?? '';
    artifacts['zloginSession'] = cookies['zlogin_session'] ?? '';
    artifacts['zpdid'] = cookies['zpdid'] ?? '';
    return artifacts;
  }

  Future<Map<String, dynamic>?> _collectStoredZaloCookieCredentials() async {
    final cookies = <String, String>{};
    final cookieManager = CookieManager.instance();
    for (final url in const [
      'https://id.zalo.me/',
      'https://chat.zalo.me/',
      'https://wpa.chat.zalo.me/',
    ]) {
      try {
        final webCookies = await cookieManager.getCookies(url: WebUri(url));
        for (final cookie in webCookies) {
          final name = cookie.name;
          final value = cookie.value.toString();
          if (name.isNotEmpty && value.isNotEmpty) {
            cookies[name] = value;
          }
        }
      } catch (_) {}
    }
    final zpwSek = cookies['zpw_sek'] ?? '';
    if (zpwSek.isEmpty) return null;
    return {
      'source': 'webview-cookie-store',
      'collectedAt': DateTime.now().toUtc().toIso8601String(),
      'chatUid': _zaloChatUid ?? '',
      'cookies': cookies.entries.map((e) => '${e.key}=${e.value}').join('; '),
      'zpwSek': zpwSek,
      'zpsid': cookies['zpsid'] ?? '',
      'zloginSession': cookies['zlogin_session'] ?? '',
      'zpdid': cookies['zpdid'] ?? '',
    };
  }

  Map<String, String> _buildEncryptedServerInfoBodies() {
    final imeiSeed = (_zaloChatUid?.isNotEmpty == true)
        ? _zaloChatUid!
        : DateTime.now().millisecondsSinceEpoch.toString();
    final imei = 'zauto-$imeiSeed';
    final basePayloads = <String, Map<String, dynamic>>{
      'basic': {
        'computer_name': 'Zauto Pro',
        'browser': 'Chrome',
        'os': 'Mac OS',
        'imei': imei,
      },
      'client': {
        'computer_name': 'Zauto Pro',
        'browser': 'Chrome',
        'os': 'Mac OS',
        'imei': imei,
        'client_version': 665,
        'zpw_ver': 665,
        'zpw_type': 30,
      },
      'device': {
        'computer_name': 'Zauto Pro',
        'browser': 'Chrome',
        'os': 'Mac OS',
        'imei': imei,
        'device_id': imei,
        'active_device_id': imei,
        'skip_device_kick': false,
      },
    };
    final ivs = <String, Uint8List>{
      'zero': Uint8List(16),
      'lower': Uint8List.fromList(utf8.encode('0123456789abcdef')),
      'upper': Uint8List.fromList(utf8.encode('0123456789ABCDEF')),
    };
    final bodies = <String, String>{};
    for (final payloadEntry in basePayloads.entries) {
      final jsonPayload = jsonEncode(payloadEntry.value);
      for (final ivEntry in ivs.entries) {
        final encrypted =
            _encryptLoginParamsCandidate(jsonPayload, ivEntry.value);
        if (encrypted.isEmpty) continue;
        bodies['${payloadEntry.key}_${ivEntry.key}'] =
            Uri(queryParameters: {'params': encrypted}).query;
      }
    }
    return bodies;
  }

  String _encryptLoginParamsCandidate(String plainText, Uint8List iv) {
    try {
      final key = _hexToBytes('3FC4F0D2AB50057BCE0D90D9187A22B1');
      final cipher = pc.PaddedBlockCipherImpl(
        pc.PKCS7Padding(),
        pc.CBCBlockCipher(pc.AESEngine()),
      )..init(
          true,
          pc.PaddedBlockCipherParameters<pc.ParametersWithIV<pc.KeyParameter>,
              pc.CipherParameters>(
            pc.ParametersWithIV<pc.KeyParameter>(pc.KeyParameter(key), iv),
            null,
          ),
        );
      final input = Uint8List.fromList(utf8.encode(plainText));
      return base64Encode(cipher.process(input));
    } catch (error) {
      debugPrint('Zalo encryptLoginParams candidate failed: $error');
      return '';
    }
  }

  Uint8List _hexToBytes(String hex) {
    final result = Uint8List(hex.length ~/ 2);
    for (var i = 0; i < result.length; i++) {
      result[i] = int.parse(hex.substring(i * 2, i * 2 + 2), radix: 16);
    }
    return result;
  }

  Future<void> _reloadQr() async {
    _nativeQrCancelled = true;
    _nativeQrStarted = false;
    _nativeQrCookies.clear();
    _nativeQrCookieJar.clear();
    _nativeQrScanData = null;
    _startCountdown();
    setState(() {
      _qrDataUrl = null;
      _qrImageUrl = null;
      _qrScanned = false;
      _loggedIn = false;
      _finishingLogin = false;
      _zaloConnectionSaved = false;
      _closeScheduled = false;
      _zaloCredentialPayload = null;
      _lastError = null;
      _debugMessage = null;
      _statusMessage = 'Đang tạo mã QR đăng nhập Zalo.';
    });
    await _controller?.evaluateJavascript(
        source: 'window.__zautoStopQrPolling?.();');
    unawaited(_startNativeQrLogin());
  }

  Future<void> _finishZaloLogin() async {
    if (_finishingLogin) return;
    _finishingLogin = true;
    await _controller?.evaluateJavascript(
      source:
          'window.__zautoLoginComplete = true; window.__zautoStopQrPolling?.();',
    );
    if (mounted) {
      setState(() {
        _qrScanned = true;
        _loggedIn = true;
        _lastError = null;
        _statusMessage =
            'Đăng nhập Zalo thành công. Đang tải danh sách nhóm...';
      });
    }

    if (!mounted) return;
    await _persistZaloConnection();
    await _controller?.loadUrl(
      urlRequest: URLRequest(
        url: WebUri(
          'https://id.zalo.me/account/checksession?continue=https%3A%2F%2Fchat.zalo.me%2Findex.html',
        ),
      ),
    );
    await Future<void>.delayed(const Duration(milliseconds: 900));
    await _installZaloBridge();
    await _controller?.evaluateJavascript(
      source: 'window.__zautoRefreshData?.();',
    );
    if (!mounted) return;
    setState(() {
      _qrScanned = true;
      _loggedIn = true;
      _lastError = null;
      _statusMessage = 'Đã đăng nhập. Đang đồng bộ danh sách nhóm Zalo...';
    });
    Future<void>.delayed(const Duration(seconds: 18), () {
      if (mounted && !_closeScheduled) {
        setState(() {
          _statusMessage =
              'Chưa nhận được danh sách nhóm. Hãy bấm Làm mới QR hoặc thử lại.';
        });
      }
    });
  }

  Future<ZaloWebCommandResult> _executeZaloWebCommand(
    ZaloWebCommand command,
  ) async {
    return const ZaloWebCommandResult(
      success: false,
      message: 'Cần đăng nhập Zalo bằng màn QR trước khi thao tác tin nhắn.',
    );
  }
}

class _NativeQrException implements Exception {
  const _NativeQrException(this.message);

  final String message;

  @override
  String toString() => message;
}

class _NativeQrCookie {
  const _NativeQrCookie({
    required this.name,
    required this.value,
    required this.domain,
    required this.path,
    required this.hostOnly,
  });

  final String name;
  final String value;
  final String domain;
  final String path;
  final bool hostOnly;

  String get normalizedDomain =>
      domain.toLowerCase().replaceFirst(RegExp(r'^\.'), '');

  bool matches(Uri uri) {
    final host = uri.host.toLowerCase();
    final domainMatches = hostOnly
        ? host == normalizedDomain
        : host == normalizedDomain || host.endsWith('.$normalizedDomain');
    if (!domainMatches) return false;
    final requestPath = uri.path.isEmpty ? '/' : uri.path;
    return requestPath.startsWith(path);
  }

  Map<String, dynamic> toMap() => {
        'name': name,
        'value': value,
        'domain': domain,
        'path': path,
        'hostOnly': hostOnly,
      };
}

List<_NativeQrCookie> _dedupeNativeCookiesForUri(
  List<_NativeQrCookie> source,
  Uri uri,
) {
  final matches = source.where((cookie) => cookie.matches(uri)).toList()
    ..sort((a, b) {
      final domainCompare = b.normalizedDomain.length.compareTo(
        a.normalizedDomain.length,
      );
      if (domainCompare != 0) return domainCompare;
      return b.path.length.compareTo(a.path.length);
    });
  final seen = <String>{};
  return [
    for (final cookie in matches)
      if (seen.add(cookie.name)) cookie,
  ];
}

extension _ZaloQrStringDebug on String {
  String takePrefix(int length) =>
      this.length <= length ? this : substring(0, length);
}

String _generateZaloUuid(String userAgent) {
  final random = Random.secure();
  int next(int max) => random.nextInt(max);
  String hex(int value, int width) =>
      value.toRadixString(16).padLeft(width, '0');
  final uuid = [
    hex(next(0x100000000), 8),
    hex(next(0x10000), 4),
    hex(0x4000 | next(0x1000), 4),
    hex(0x8000 | next(0x4000), 4),
    '${hex(next(0x1000000), 6)}${hex(next(0x1000000), 6)}',
  ].join('-');
  final uaHash = crypto.md5.convert(utf8.encode(userAgent));
  return '$uuid-$uaHash';
}

class _QrHeader extends StatelessWidget {
  const _QrHeader({required this.onBack});

  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 64,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: IconButton(
              onPressed: onBack,
              padding: const EdgeInsets.only(left: 20),
              icon: const Icon(
                Icons.arrow_back_ios_new_rounded,
                color: AppTheme.textPrimary,
                size: 28,
              ),
            ),
          ),
          const Text(
            'Đăng nhập Zalo',
            style: TextStyle(
              color: AppTheme.textPrimary,
              fontSize: 25,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}

class _QrProgressSteps extends StatelessWidget {
  const _QrProgressSteps({
    required this.scanned,
    required this.loggedIn,
  });

  final bool scanned;
  final bool loggedIn;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const _StepNumber(number: '1', active: true, outlined: false),
        _StepLine(active: scanned || loggedIn),
        const _StepNumber(number: '2', active: false, outlined: true),
        _StepLine(active: loggedIn),
        const _StepNumber(number: '3', active: false, outlined: true),
        const SizedBox(width: 0),
      ],
    );
  }
}

class _StepLine extends StatelessWidget {
  const _StepLine({required this.active});

  final bool active;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 20),
      child: Container(
        width: 54,
        height: 3,
        color: active ? AppTheme.textPrimary : const Color(0xFF5D6370),
      ),
    );
  }
}

class _StepNumber extends StatelessWidget {
  const _StepNumber({
    required this.number,
    required this.active,
    required this.outlined,
  });

  final String number;
  final bool active;
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    if (!outlined) {
      return SizedBox(
        width: 42,
        child: Column(
          children: [
            SizedBox(
              height: 42,
              child: Center(
                child: Text(
                  number,
                  style: const TextStyle(
                    color: AppTheme.textPrimary,
                    fontSize: 21,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }

    final isScan = number == '2';
    return SizedBox(
      width: 48,
      child: Column(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: active ? AppTheme.textPrimary : const Color(0xFF5D6370),
                width: 3,
              ),
            ),
            alignment: Alignment.center,
            child: Text(
              number,
              style: TextStyle(
                color: active ? AppTheme.textPrimary : const Color(0xFF5D6370),
                fontSize: 19,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            isScan ? 'Scan' : 'Login',
            style: const TextStyle(
              color: Color(0xFF5D6370),
              fontSize: 14,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}

class _ZaloQrPreview extends StatelessWidget {
  const _ZaloQrPreview({
    required this.engine,
    required this.qrDataUrl,
    required this.qrImageUrl,
    required this.isReady,
    required this.statusMessage,
    required this.errorMessage,
    required this.isExpired,
    required this.onReload,
  });

  final Widget engine;
  final String? qrDataUrl;
  final String? qrImageUrl;
  final bool isReady;
  final String statusMessage;
  final String? errorMessage;
  final bool isExpired;
  final VoidCallback onReload;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 254,
      height: 254,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(8),
        child: Stack(
          fit: StackFit.expand,
          children: [
            Positioned(
              left: -333,
              top: -333,
              width: 920,
              height: 920,
              child: IgnorePointer(
                child: engine,
              ),
            ),
            if (isReady && errorMessage == null)
              ColoredBox(
                color: Colors.white,
                child: _QrImage(
                  dataUrl: qrDataUrl,
                  imageUrl: qrImageUrl,
                ),
              ),
            if (!isReady || errorMessage != null || isExpired)
              ColoredBox(
                color: Colors.white.withValues(alpha: isReady ? 0.92 : 1),
                child: _QrLoadingStatus(
                  statusMessage: statusMessage,
                  errorMessage: errorMessage ??
                      (isExpired
                          ? 'QR đã hết hạn. Bấm Làm mới QR để lấy mã mới.'
                          : null),
                  onReload: onReload,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _QrImage extends StatelessWidget {
  const _QrImage({
    required this.dataUrl,
    required this.imageUrl,
  });

  final String? dataUrl;
  final String? imageUrl;

  @override
  Widget build(BuildContext context) {
    final data = dataUrl;
    if (data != null && data.startsWith('data:image')) {
      final commaIndex = data.indexOf(',');
      if (commaIndex > 0) {
        final meta = data.substring(0, commaIndex).toLowerCase();
        final payload = data.substring(commaIndex + 1);
        final bytes = base64Decode(payload);
        if (meta.contains('svg')) {
          return SvgPicture.memory(
            bytes,
            fit: BoxFit.contain,
          );
        }
        return Image.memory(
          bytes,
          fit: BoxFit.contain,
          gaplessPlayback: true,
          filterQuality: FilterQuality.none,
        );
      }
    }

    final url = imageUrl;
    if (url != null && url.isNotEmpty) {
      return Image.network(
        url,
        fit: BoxFit.contain,
        gaplessPlayback: true,
        filterQuality: FilterQuality.none,
      );
    }

    return const SizedBox.shrink();
  }
}

class _QrLoadingStatus extends StatelessWidget {
  const _QrLoadingStatus({
    required this.statusMessage,
    required this.errorMessage,
    required this.onReload,
  });

  final String statusMessage;
  final String? errorMessage;
  final VoidCallback onReload;

  @override
  Widget build(BuildContext context) {
    final message = errorMessage ?? statusMessage;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const SizedBox(
            width: 34,
            height: 34,
            child: CircularProgressIndicator(strokeWidth: 3),
          ),
          const SizedBox(height: 18),
          Flexible(
            child: SingleChildScrollView(
              child: Text(
                message,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: Colors.black87,
                  fontSize: 12,
                  height: 1.24,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
          const SizedBox(height: 14),
          SizedBox(
            height: 40,
            child: FilledButton.icon(
              onPressed: onReload,
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFF2196F3),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: Text(errorMessage == null ? 'Làm mới QR' : 'Tải lại QR'),
            ),
          ),
        ],
      ),
    );
  }
}

const String _desktopEnvironmentScript = r'''
(() => {
  try {
    const define = (target, prop, value) => {
      try {
        Object.defineProperty(target, prop, {
          get: () => value,
          configurable: true
        });
      } catch (_) {}
    };

    define(window, 'innerWidth', 1366);
    define(window, 'innerHeight', 900);
    define(window, 'outerWidth', 1366);
    define(window, 'outerHeight', 900);
    define(window, 'devicePixelRatio', 1);
    define(screen, 'width', 1366);
    define(screen, 'height', 900);
    define(screen, 'availWidth', 1366);
    define(screen, 'availHeight', 860);
    define(navigator, 'platform', 'MacIntel');
    define(navigator, 'maxTouchPoints', 0);
    window.__zautoUseDirectQrApi = true;
    window.__zautoBlockNativeQrGenerate = true;

    let viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) {
      viewport = document.createElement('meta');
      viewport.setAttribute('name', 'viewport');
      document.head.appendChild(viewport);
    }
    viewport.setAttribute(
      'content',
      'width=1366, initial-scale=1, minimum-scale=1, maximum-scale=1'
    );

    if (window.__zautoBlockNativeQrGenerate === true && !window.__zautoEarlyQrGenerateGuardInstalled) {
      window.__zautoEarlyQrGenerateGuardInstalled = true;
      const isQrGenerateUrl = (input) => {
        try {
          const url = String(input && input.url ? input.url : input || '');
          return url.includes('/account/authen/qr/generate') ||
            url.includes('/authen/qr/generate');
        } catch (_) {
          return false;
        }
      };

      const blockedQrGenerateBody = JSON.stringify({
        error_code: -9001,
        error_message: 'blocked duplicate qr generate',
        data: null
      });

      const hasZautoQrHeader = (init) => {
        try {
          const headers = init && init.headers ? init.headers : {};
          if (headers instanceof Headers) {
            return headers.get('X-Zauto-QR') === '1';
          }
          if (Array.isArray(headers)) {
            return headers.some((entry) =>
              Array.isArray(entry) &&
              String(entry[0]).toLowerCase() === 'x-zauto-qr' &&
              String(entry[1]) === '1'
            );
          }
          return String(headers['X-Zauto-QR'] || headers['x-zauto-qr'] || '') === '1';
        } catch (_) {
          return false;
        }
      };

      const nativeFetch = window.fetch;
      if (nativeFetch) {
        window.fetch = function(input, init) {
          if (isQrGenerateUrl(input) && !hasZautoQrHeader(init)) {
            return Promise.resolve(new Response(blockedQrGenerateBody, {
              status: 200,
              headers: { 'Content-Type': 'application/json;charset=utf-8' }
            }));
          }
          return nativeFetch.apply(this, arguments);
        };
      }

      const nativeOpen = XMLHttpRequest.prototype.open;
      const nativeSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function(method, url) {
        this.__zautoIsQrGenerate = isQrGenerateUrl(url);
        this.__zautoAllowedQrGenerate = false;
        return nativeOpen.apply(this, arguments);
      };
      const nativeSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;
      XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
        if (String(name).toLowerCase() === 'x-zauto-qr' && String(value) === '1') {
          this.__zautoAllowedQrGenerate = true;
        }
        return nativeSetRequestHeader.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function() {
        if (this.__zautoIsQrGenerate && !this.__zautoAllowedQrGenerate) {
          try {
            Object.defineProperty(this, 'readyState', { get: () => 4, configurable: true });
            Object.defineProperty(this, 'status', { get: () => 200, configurable: true });
            Object.defineProperty(this, 'responseText', {
              get: () => blockedQrGenerateBody,
              configurable: true
            });
            Object.defineProperty(this, 'response', {
              get: () => blockedQrGenerateBody,
              configurable: true
            });
            this.dispatchEvent(new Event('readystatechange'));
            this.dispatchEvent(new Event('load'));
            this.dispatchEvent(new Event('loadend'));
          } catch (_) {
            try { this.abort(); } catch (_) {}
          }
          return;
        }
        return nativeSend.apply(this, arguments);
      };
    }
  } catch (_) {}
})();
''';

const String _qrExtractorScript = r'''
(() => {
  if (window.__zautoQrExtractorInstalled) {
    try {
      window.__zautoQrObserver && window.__zautoQrObserver.disconnect();
    } catch (_) {}
  }
  window.__zautoQrExtractorInstalled = true;

  function post(payload) {
    try {
      window.flutter_inappwebview.callHandler('onZautoQrExtracted', payload);
    } catch (_) {}
  }

  function postDebug(payload) {
    try {
      window.flutter_inappwebview.callHandler('onZautoQrDebug', payload);
    } catch (_) {}
  }

  function snapshot(reason, extra) {
    try {
      const bodyText = (document.body?.innerText || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 90);
      postDebug(Object.assign({
        reason,
        url: location.href,
        text: bodyText,
        counts: {
          qrContainer: document.querySelectorAll('.qr-container').length,
          qrcode: document.querySelectorAll('.qrcode').length,
          svg: document.querySelectorAll('svg').length,
          img: document.querySelectorAll('img').length,
          canvas: document.querySelectorAll('canvas').length
        },
        viewport: {
          inner: window.innerWidth + 'x' + window.innerHeight,
          screen: screen.width + 'x' + screen.height,
          dpr: window.devicePixelRatio,
          touch: navigator.maxTouchPoints,
          platform: navigator.platform
        }
      }, extra || {}));
    } catch (_) {}
  }

  function installApiDebugHooks() {
    if (window.__zautoQrApiDebugHooksInstalled) return;
    window.__zautoQrApiDebugHooksInstalled = true;

    function handleQrApiText(url, status, text) {
      snapshot('QR API', {
        api: status + ' ' + String(url || '').split('/account/').pop() + ' ' + String(text || '').slice(0, 120)
      });

      try {
        const json = JSON.parse(String(text || ''));
        const data = json && json.data ? json.data : {};
        if (
          String(url || '').includes('/authen/qr/generate') &&
          json.error_code === 0 &&
          data.image
        ) {
          window.__zautoQrCode = data.code || window.__zautoQrCode || '';
          window.__zautoQrToken = data.token || window.__zautoQrToken || '';
          post({
            dataUrl: data.image,
            imageUrl: '',
            scanned: false,
            api: true,
            nativeFlow: true,
            code: window.__zautoQrCode,
            token: window.__zautoQrToken
          });
          snapshot('qr-native-api-ready', {
            api: status + ' /authen/qr/generate error_code=0 code=' + String(window.__zautoQrCode).slice(0, 16)
          });
          window.__zautoStartQrPolling?.();
          return;
        }

        if (
          String(url || '').includes('/authen/qr/waiting-scan') &&
          json.error_code === 0
        ) {
          post({ dataUrl: '', imageUrl: '', scanned: true });
          return;
        }

        if (
          String(url || '').includes('/authen/qr/waiting-confirm') &&
          json.error_code === 0
        ) {
          post({ dataUrl: '', imageUrl: '', scanned: true, loggedIn: false });
        }
      } catch (_) {}
    }

    function isQrAuthenUrl(url) {
      const value = String(url || '');
      return value.includes('/account/authen/qr/') ||
        value.includes('/authen/qr/');
    }

    try {
      const nativeFetch = window.fetch;
      if (nativeFetch) {
        window.fetch = function(input, init) {
          const url = String(input && input.url ? input.url : input);
          return nativeFetch.apply(this, arguments).then((response) => {
            if (isQrAuthenUrl(url)) {
              try {
                response.clone().text().then((text) => {
                  handleQrApiText(url, response.status, text);
                });
              } catch (_) {}
            }
            return response;
          });
        };
      }
    } catch (_) {}

    try {
      const nativeOpen = XMLHttpRequest.prototype.open;
      const nativeSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function(method, url) {
        this.__zautoQrUrl = String(url || '');
        return nativeOpen.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function() {
        if (isQrAuthenUrl(this.__zautoQrUrl)) {
          this.addEventListener('loadend', () => {
            handleQrApiText(this.__zautoQrUrl, this.status, this.responseText);
          });
        }
        return nativeSend.apply(this, arguments);
      };
    } catch (_) {}
  }

  installApiDebugHooks();

  window.__zautoFetchQrApi = async function() {
    if (window.__zautoLoginComplete) return true;
    if (window.__zautoQrCode && window.__zautoQrToken) return true;
    if (window.__zautoQrApiPending) return false;
    if (location.hostname !== 'id.zalo.me') return false;
    window.__zautoQrApiPending = true;
    try {
      snapshot('fetch-qr-api');
      const response = await fetch('/account/authen/qr/generate', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Zauto-QR': '1'
        },
        body: 'type=device&continue=https%3A%2F%2Fzalo.me%2Fpc&v='
      });
      const text = await response.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch (_) {}

      if (json && json.error_code === 0 && json.data && json.data.image) {
        window.__zautoQrApiPending = false;
        window.__zautoStopQrPolling?.();
        window.__zautoQrCode = json.data.code || '';
        window.__zautoQrToken = json.data.token || '';
        post({
          dataUrl: json.data.image,
          imageUrl: '',
          scanned: false,
          api: true,
          code: window.__zautoQrCode,
          token: window.__zautoQrToken
        });
        snapshot('qr-api-ready', {
          api: '200 /authen/qr/generate error_code=0 code=' + String(window.__zautoQrCode).slice(0, 16)
        });
        window.__zautoStartQrPolling?.();
        return true;
      }

      snapshot('qr-api-error', {
        api: response.status + ' /authen/qr/generate ' + text.slice(0, 160)
      });
      window.__zautoQrApiPending = false;
      return false;
    } catch (error) {
      snapshot('qr-api-exception', { api: String(error).slice(0, 160) });
      window.__zautoQrApiPending = false;
      return false;
    }
  };

  function qrBody(extra) {
    const params = new URLSearchParams();
    params.set('code', window.__zautoQrCode || '');
    params.set('token', window.__zautoQrToken || '');
    params.set('type', 'device');
    params.set('continue', 'https://chat.zalo.me/');
    params.set('v', '');
    for (const [key, value] of Object.entries(extra || {})) {
      if (value !== undefined && value !== null) {
        params.set(key, String(value));
      }
    }
    return params.toString();
  }

  async function postQrStatus(path, extra) {
    const response = await fetch('/account/authen/qr/' + path, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: qrBody(extra)
    });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch (_) {}
    snapshot('qr-' + path, {
      api: response.status + ' /authen/qr/' + path + ' ' + text.slice(0, 160)
    });
    return json || { error_code: -9999, error_message: text };
  }

  function hasLoggedInCookies() {
    try {
      const cookies = document.cookie || '';
      return cookies.includes('zpsid') || cookies.includes('zpw_sek');
    } catch (_) {
      return false;
    }
  }

  async function verifyChatSession() {
    try {
      await fetch('/account/checksession?continue=https%3A%2F%2Fchat.zalo.me%2Findex.html', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json, text/plain, */*' }
      });
    } catch (_) {}

    if (hasLoggedInCookies()) {
      post({
        dataUrl: '',
        imageUrl: '',
        scanned: true,
        loggedIn: true,
        chatUid: window.__zautoQrChatUid || ''
      });
      try {
        location.href = 'https://id.zalo.me/account/checksession?continue=https%3A%2F%2Fchat.zalo.me%2Findex.html';
      } catch (_) {}
      return true;
    }
    return false;
  }

  function findDeepValue(source, keys) {
    const wanted = new Set(keys.map((key) => String(key).toLowerCase()));
    const seen = new WeakSet();
    function walk(value) {
      if (!value || typeof value !== 'object') return '';
      if (seen.has(value)) return '';
      seen.add(value);
      if (Array.isArray(value)) {
        for (const item of value) {
          const found = walk(item);
          if (found) return found;
        }
        return '';
      }
      for (const [key, nested] of Object.entries(value)) {
        if (wanted.has(String(key).toLowerCase()) && nested !== null && nested !== undefined) {
          const text = String(nested);
          if (text) return text;
        }
      }
      for (const nested of Object.values(value)) {
        const found = walk(nested);
        if (found) return found;
      }
      return '';
    }
    return walk(source);
  }

  async function fetchJsonArtifact(label, url) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
      const text = await response.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch (_) {}
      snapshot('zca-' + label, {
        api: response.status + ' ' + url + ' ' + text.slice(0, 220)
      });
      return {
        ok: response.ok,
        status: response.status,
        url,
        text: text.slice(0, 4000),
        json
      };
    } catch (error) {
      snapshot('zca-' + label + '-exception', {
        api: url + ' ' + String(error).slice(0, 220)
      });
      return {
        ok: false,
        status: 0,
        url,
        error: String(error)
      };
    }
  }

  async function collectZcaCredentials(confirmData) {
    const artifacts = {
      source: 'id.zalo.me-qr-confirm',
      collectedAt: new Date().toISOString(),
      chatUid: confirmData.chatUid || confirmData.chat_uid || confirmData.uid || window.__zautoQrChatUid || '',
      confirmData: confirmData || {},
      cookies: document.cookie || '',
      endpoints: {}
    };

    artifacts.endpoints.idLoginInfo =
      await fetchJsonArtifact('id-logininfo', 'https://id.zalo.me/account/logininfo');
    artifacts.endpoints.wpaLoginInfo =
      await fetchJsonArtifact('wpa-logininfo', 'https://wpa.chat.zalo.me/api/login/getLoginInfo');
    artifacts.endpoints.wpaServerInfo =
      await fetchJsonArtifact('wpa-serverinfo', 'https://wpa.chat.zalo.me/api/login/getServerInfo');

    const searchRoot = {
      confirmData,
      idLoginInfo: artifacts.endpoints.idLoginInfo.json,
      wpaLoginInfo: artifacts.endpoints.wpaLoginInfo.json,
      wpaServerInfo: artifacts.endpoints.wpaServerInfo.json
    };
    artifacts.imei = findDeepValue(searchRoot, ['imei', 'deviceId', 'device_id']);
    artifacts.secretKey = findDeepValue(searchRoot, ['secretKey', 'secret_key', 'skey', 'key']);
    artifacts.zpwSek = findDeepValue(searchRoot, ['zpw_sek', 'zpwSek']);
    artifacts.zpwEnk = findDeepValue(searchRoot, ['zpw_enk', 'zpwEnk']);
    artifacts.zcid = findDeepValue(searchRoot, ['zcid']);
    artifacts.zcidExt = findDeepValue(searchRoot, ['zcid_ext', 'zcidExt']);
    artifacts.signKey = findDeepValue(searchRoot, ['signkey', 'signKey']);

    snapshot('zca-credentials-candidate', {
      api: JSON.stringify({
        chatUid: artifacts.chatUid,
        hasImei: !!artifacts.imei,
        hasSecretKey: !!artifacts.secretKey,
        hasZpwSek: !!artifacts.zpwSek,
        hasZpwEnk: !!artifacts.zpwEnk,
        hasZcid: !!artifacts.zcid,
        endpointStatuses: {
          idLoginInfo: artifacts.endpoints.idLoginInfo.status,
          wpaLoginInfo: artifacts.endpoints.wpaLoginInfo.status,
          wpaServerInfo: artifacts.endpoints.wpaServerInfo.status
        }
      })
    });
    return artifacts;
  }

  async function pollWaitingConfirm(gToken) {
    if (window.__zautoQrPollingStopped) return;
    try {
      const json = await postQrStatus('waiting-confirm', {
        gToken: gToken || '',
        gAction: 'CONFIRM_QR',
        continue: 'https://chat.zalo.me/'
      });
      const data = json && json.data ? json.data : {};
      const statusText = String(
        data.status || data.state || data.result || json.error_message || ''
      ).toUpperCase();

      if (json.error_code === 0) {
        window.__zautoQrChatUid =
          data.chatUid || data.chat_uid || data.uid || window.__zautoQrChatUid || '';
        post({
          dataUrl: '',
          imageUrl: '',
          scanned: true,
          loggedIn: false,
          chatUid: window.__zautoQrChatUid || ''
        });
        const zcaCredentials = await collectZcaCredentials(data);
        post({
          dataUrl: '',
          imageUrl: '',
          scanned: true,
          loggedIn: true,
          chatUid: window.__zautoQrChatUid || '',
          confirmToken: data.gToken || data.g_token || data.token || '',
          zcaCredentials
        });
        try {
          location.href = String(
            data.url ||
            data.redirect ||
            'https://id.zalo.me/account/checksession?continue=https%3A%2F%2Fchat.zalo.me%2Findex.html'
          );
        } catch (_) {}
        return;
      }

      if (await verifyChatSession()) return;

      if (json.error_code === -14 || statusText.includes('EXPIRED')) {
        postDebug({ reason: 'qr-expired-confirm', api: JSON.stringify(json).slice(0, 160) });
        return;
      }
    } catch (error) {
      snapshot('qr-waiting-confirm-exception', { api: String(error).slice(0, 160) });
    }

    if (!window.__zautoQrPollingStopped) {
      window.__zautoQrPollTimer = setTimeout(() => pollWaitingConfirm(gToken), 1200);
    }
  }

  async function pollWaitingScan() {
    if (window.__zautoQrPollingStopped) return;
    if (!window.__zautoQrCode || !window.__zautoQrToken) return;
    try {
      const json = await postQrStatus('waiting-scan');
      const data = json && json.data ? json.data : {};
      const statusText = String(
        data.status || data.state || data.result || json.error_message || ''
      ).toUpperCase();

      if (json.error_code === 0) {
        const gToken = data.gToken || data.g_token || data.token || '';
        window.__zautoQrChatUid =
          data.chatUid || data.chat_uid || data.uid || window.__zautoQrChatUid || '';
        post({
          dataUrl: '',
          imageUrl: '',
          scanned: true,
          chatUid: window.__zautoQrChatUid || '',
          displayName: data.display_name || data.displayName || data.name || '',
          avatarUrl: data.avatar || data.avatar_url || data.avatarUrl || '',
          confirmToken: gToken
        });
        pollWaitingConfirm(gToken);
        return;
      }

      if (await verifyChatSession()) return;

      if (json.error_code === -14 || statusText.includes('EXPIRED')) {
        postDebug({ reason: 'qr-expired-scan', api: JSON.stringify(json).slice(0, 160) });
        return;
      }
    } catch (error) {
      snapshot('qr-waiting-scan-exception', { api: String(error).slice(0, 160) });
    }

    if (!window.__zautoQrPollingStopped) {
      window.__zautoQrPollTimer = setTimeout(pollWaitingScan, 1200);
    }
  }

  window.__zautoStopQrPolling = function() {
    window.__zautoQrPollingStopped = true;
    if (window.__zautoQrPollTimer) {
      clearTimeout(window.__zautoQrPollTimer);
      window.__zautoQrPollTimer = null;
    }
  };

  window.__zautoStartQrPolling = function() {
    window.__zautoStopQrPolling();
    window.__zautoQrPollingStopped = false;
    window.__zautoQrPollTimer = setTimeout(pollWaitingScan, 300);
  };

  function serializeSvg(svg) {
    try {
      const serializer = new XMLSerializer();
      const clone = svg.cloneNode(true);
      if (!clone.getAttribute('xmlns')) {
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      }
      let cssText = '';
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules || [])) {
            cssText += rule.cssText + '\n';
          }
        } catch (_) {}
      }
      if (cssText) {
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        style.setAttribute('type', 'text/css');
        style.textContent = cssText;
        defs.appendChild(style);
        clone.insertBefore(defs, clone.firstChild);
      }
      const svgString = serializer.serializeToString(clone);
      return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgString)));
    } catch (_) {
      return '';
    }
  }

  function rasterizeSvg(svg) {
    return new Promise((resolve) => {
      try {
        const serialized = serializeSvg(svg);
        if (!serialized) {
          resolve('');
          return;
        }

        const rect = svg.getBoundingClientRect();
        const size = Math.max(240, Math.ceil(Math.max(rect.width, rect.height)));
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, size, size);

        const image = new Image();
        image.onload = () => {
          try {
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, size, size);
            context.drawImage(image, 0, 0, size, size);
            resolve(canvas.toDataURL('image/png'));
          } catch (_) {
            resolve('');
          }
        };
        image.onerror = () => resolve('');
        image.src = serialized;
      } catch (_) {
        resolve('');
      }
    });
  }

  function extractCanvas(canvas) {
    try {
      return canvas.toDataURL('image/png');
    } catch (_) {
      return '';
    }
  }

  function renderQrOnly(qrElement) {
    try {
      const hostId = 'zauto-qr-only-host';
      let host = document.getElementById(hostId);
      if (!host) {
        host = document.createElement('div');
        host.id = hostId;
        document.body.appendChild(host);
      }

      const tag = qrElement.tagName.toUpperCase();
      let visual;
      if (tag === 'IMG') {
        visual = document.createElement('img');
        visual.src = qrElement.currentSrc || qrElement.src || '';
        visual.alt = 'QR';
      } else if (tag === 'CANVAS') {
        visual = document.createElement('img');
        visual.src = extractCanvas(qrElement);
        visual.alt = 'QR';
      } else {
        visual = qrElement.cloneNode(true);
      }

      host.replaceChildren(visual);
      Object.assign(host.style, {
        position: 'fixed',
        inset: '0',
        width: '100vw',
        height: '100vh',
        zIndex: '2147483647',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#ffffff',
        visibility: 'visible',
        overflow: 'hidden',
        margin: '0',
        padding: '0'
      });
      Object.assign(visual.style, {
        display: 'block',
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        objectFit: 'contain',
        background: '#ffffff',
        visibility: 'visible',
        opacity: '1',
        margin: '0',
        padding: '0',
        transform: 'none'
      });
    } catch (_) {}
  }

  function visible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (el.tagName && el.tagName.toUpperCase() === 'IMG') {
      const src = el.currentSrc || el.src || '';
      if (src && (el.naturalWidth > 0 || el.width > 0 || src.startsWith('data:image'))) {
        return true;
      }
    }
    if (el.tagName && (el.tagName.toUpperCase() === 'SVG' || el.tagName.toUpperCase() === 'CANVAS')) {
      const parentText = String(el.closest('.qr-container, .qrcode, .form-signin') || '');
      if (parentText !== null) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) return true;
      }
    }
    const rect = el.getBoundingClientRect();
    return rect.width >= 60 && rect.height >= 60;
  }

  function clickLoginButtonIfNeeded() {
    if (window.__zautoUseDirectQrApi === true) return false;
    if (window.__zautoLoginButtonClicked) return false;
    const candidates = Array.from(document.querySelectorAll('button, a, [role="button"], div, span'))
      .filter((el) => {
        const text = (el.innerText || el.textContent || '').trim().toLowerCase();
        if (!text) return false;
        if (!text.includes('đăng') && !text.includes('login')) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width < 40 || rect.height < 24) return false;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      });

    candidates.sort((a, b) => {
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      const aScore = (ar.top > window.innerHeight * 0.45 ? 1000 : 0) + ar.width * ar.height;
      const bScore = (br.top > window.innerHeight * 0.45 ? 1000 : 0) + br.width * br.height;
      return bScore - aScore;
    });

    const button = candidates[0];
    if (!button) return false;
    window.__zautoLoginButtonClicked = true;
    try {
      button.scrollIntoView({ block: 'center', inline: 'center' });
    } catch (_) {}
    setTimeout(() => {
      try {
        button.click();
      } catch (_) {}
    }, 150);
    return true;
  }

  function findQrElement() {
    const qrSelectors = [
      '.qr-container img[alt="QR"]',
      'img[alt="QR"]',
      '.qr-container img[src^="data:image"]',
      '.qr-container img',
      '.qr-container canvas',
      '.qrcode .qr-container img[alt="QR"]',
      '.qrcode .qr-container img',
      '.qrcode .qr-container canvas',
      '.form-signin .qr-container img',
      '.form-signin .qr-container canvas',
      'img[src^="data:image/png"]',
      'img[src*="base64"]',
      '.qr-container svg',
      '.qrcode .qr-container svg',
      '.form-signin .qr-container svg',
      'canvas',
      'svg'
    ];

    for (const selector of qrSelectors) {
      const candidates = Array.from(document.querySelectorAll(selector)).filter(visible);
      if (candidates.length > 0) {
        candidates.sort((a, b) => {
          const ar = a.getBoundingClientRect();
          const br = b.getBoundingClientRect();
          return (br.width * br.height) - (ar.width * ar.height);
        });
        try {
          candidates[0].scrollIntoView({ block: 'center', inline: 'center' });
        } catch (_) {}
        return candidates[0];
      }
    }

    const allImages = Array.from(document.querySelectorAll('img')).filter((img) => {
      const src = img.currentSrc || img.src || '';
      if (!visible(img) || !src) return false;
      return src.startsWith('data:image') ||
        img.alt === 'QR' ||
        String(img.className || '').includes('img') ||
        (img.width > 80 && img.height > 80) ||
        (img.naturalWidth > 80 && img.naturalHeight > 80);
    });
    return allImages[0] || null;
  }

  window.__zautoFindQr = function() {
    if (window.__zautoLoginComplete) return true;
    if (window.__zautoUseDirectQrApi === true) {
      window.__zautoFetchQrApi?.();
      return false;
    }
    const qrElement = findQrElement();
    if (qrElement) {
      renderQrOnly(qrElement);
      const tag = qrElement.tagName.toUpperCase();
      let qrSrc = '';
      if (tag === 'SVG') {
        rasterizeSvg(qrElement).then((rasterizedQr) => {
          if (!rasterizedQr) return;
          const rect = qrElement.getBoundingClientRect();
          post({
            dataUrl: rasterizedQr,
            imageUrl: '',
            scanned: false,
            bounds: {
              x: Math.max(0, rect.left),
              y: Math.max(0, rect.top),
              width: Math.max(0, rect.width),
              height: Math.max(0, rect.height)
            }
          });
        });
        return true;
      } else if (tag === 'IMG') {
        qrSrc = qrElement.currentSrc || qrElement.src || '';
      } else if (tag === 'CANVAS') {
        qrSrc = extractCanvas(qrElement);
      }

      if (qrSrc) {
        const rect = qrElement.getBoundingClientRect();
        post({
          dataUrl: qrSrc.startsWith('data:image') ? qrSrc : '',
          imageUrl: qrSrc.startsWith('data:image') ? '' : qrSrc,
          scanned: false,
          bounds: {
            x: Math.max(0, rect.left),
            y: Math.max(0, rect.top),
            width: Math.max(0, rect.width),
            height: Math.max(0, rect.height)
          }
        });
        return true;
      }
    }

    const qrcodeElement = document.querySelector('.qrcode');
    const avatarElement = document.querySelector('.avatar');
    if (!qrcodeElement && avatarElement) {
      post({ dataUrl: '', imageUrl: '', scanned: true });
      return true;
    }

    if (clickLoginButtonIfNeeded()) {
      snapshot('clicked-login-button');
      return false;
    }

    const text = (document.body?.innerText || '').toLowerCase();
    if (text.includes('đã quét') || text.includes('scanned') || text.includes('confirm')) {
      post({ dataUrl: '', imageUrl: '', scanned: true });
      return true;
    }
    snapshot('qr-not-found');
    return false;
  };

  window.__zautoQrObserver = new MutationObserver(() => window.__zautoFindQr());
  window.__zautoQrObserver.observe(document.documentElement || document.body, {
    childList: true,
    subtree: true,
    attributes: true
  });
  window.__zautoFindQr();
})();
''';
