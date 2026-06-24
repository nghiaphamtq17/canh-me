import 'dart:convert';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../app/theme.dart';
import '../messages/application/conversation_messages_controller.dart';
import '../messages/application/conversations_controller.dart';
import '../messages/models/conversation_message.dart';
import '../messages/models/conversation.dart';
import '../notifications/application/notifications_controller.dart';
import '../notifications/notification_engine.dart';
import '../notifications/models/trip_notification.dart';
import '../settings/application/app_settings_controller.dart';
import '../settings/models/app_settings.dart';
import '../account/application/account_controller.dart';
import 'filter_engine.dart';
import 'injected_script.dart';
import 'zalo_bridge_service.dart';

class ZaloWebViewPage extends ConsumerStatefulWidget {
  const ZaloWebViewPage({super.key});

  @override
  ConsumerState<ZaloWebViewPage> createState() => _ZaloWebViewPageState();
}

class _ZaloWebViewPageState extends ConsumerState<ZaloWebViewPage> {
  static const String _desktopUserAgent =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
      'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  static const String _zaloLoginUrl =
      'https://id.zalo.me/account?continue=https%3A%2F%2Fchat.zalo.me%2F';
  static const String _zaloChatUrl = 'https://chat.zalo.me/';

  final ZaloBridgeService _bridgeService = ZaloBridgeService();
  final FilterEngine _filterEngine = FilterEngine();
  final NotificationEngine _notificationEngine = NotificationEngine();
  final List<TripNotification> _notifications = [];

  InAppWebViewController? _controller;
  Timer? _backgroundSyncTimer;
  double _progress = 0;
  bool _bridgeInstalled = false;
  bool _isSyncingBridgeData = false;
  String _statusMessage = 'Đang mở Zalo Web.';
  String? _currentUrl;
  String? _lastError;
  String? _qrDataUrl;
  String? _qrImageUrl;
  String? _qrSourceType;
  DateTime? _qrCapturedAt;
  bool _qrExpired = false;
  bool _qrScanned = false;
  String? _qrScanUsername;
  String? _qrScanAvatarUrl;

  bool get _isChatPage => _hostOf(_currentUrl) == 'chat.zalo.me';

  @override
  void dispose() {
    _backgroundSyncTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Zalo Web'),
        actions: [
          IconButton(
            onPressed: () => _controller?.reload(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const _StepLine(
                  so: '1',
                  noiDung: 'Mở Zalo Web trong WebView và tự đăng nhập bằng QR.',
                ),
                const SizedBox(height: 8),
                const _StepLine(
                  so: '2',
                  noiDung:
                      'Ứng dụng chỉ xử lý nội dung hiển thị trong WebView của chính người dùng.',
                ),
                const SizedBox(height: 8),
                const _StepLine(
                  so: '3',
                  noiDung:
                      'Không gửi cookie hoặc token lên server, không tự động chiếm quyền tài khoản.',
                ),
                const SizedBox(height: 12),
                if (_progress > 0 && _progress < 1)
                  LinearProgressIndicator(value: _progress),
                const SizedBox(height: 10),
                Text(
                  _statusMessage,
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                if (_lastError != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    _lastError!,
                    style: const TextStyle(
                      color: AppTheme.warning,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                if (_qrDataUrl != null || _qrImageUrl != null) ...[
                  const SizedBox(height: 12),
                  _ZaloQrPreview(
                    dataUrl: _qrDataUrl,
                    imageUrl: _qrImageUrl,
                    sourceType: _qrSourceType,
                    capturedAt: _qrCapturedAt,
                    isExpired: _qrExpired,
                    isScanned: _qrScanned,
                    scanUsername: _qrScanUsername,
                    scanAvatarUrl: _qrScanAvatarUrl,
                    onRefreshQr: _refreshQrFromZaloPage,
                  ),
                ],
              ],
            ),
          ),
          Expanded(
            child: InAppWebView(
              initialUrlRequest: URLRequest(
                url: WebUri(_zaloChatUrl),
              ),
              initialSettings: InAppWebViewSettings(
                javaScriptEnabled: true,
                domStorageEnabled: true,
                databaseEnabled: true,
                incognito: false,
                cacheEnabled: true,
                allowsInlineMediaPlayback: true,
                mediaPlaybackRequiresUserGesture: false,
                useShouldOverrideUrlLoading: true,
                javaScriptCanOpenWindowsAutomatically: true,
                supportMultipleWindows: false,
                sharedCookiesEnabled: true,
                userAgent: _desktopUserAgent,
                preferredContentMode: UserPreferredContentMode.DESKTOP,
                underPageBackgroundColor: Colors.white,
              ),
              onWebViewCreated: (controller) {
                _controller = controller;
                setState(() {
                  _statusMessage =
                      'Đã tạo WebView. Đang mở Zalo Web bằng phiên đã lưu trong app.';
                });
                controller.addJavaScriptHandler(
                  handlerName: 'onZaloMessage',
                  callback: (arguments) async {
                    for (final argument in arguments) {
                      final settings = ref.read(appSettingsControllerProvider);
                      final result = _bridgeService.handleRawMessage(argument);
                      await _upsertConversationFromPayload(result.rawPayload);
                      await _upsertMessageFromPayload(result.rawPayload);
                      final parsed = result.parsedEvent;
                      if (parsed != null &&
                          _coTheTaoThongBao(
                            parsed.rawMessage,
                            settings,
                            parsed.createdAt,
                          )) {
                        final notification = parsed.toTripNotification(
                          'trip-${DateTime.now().microsecondsSinceEpoch}',
                        );
                        ref
                            .read(notificationsControllerProvider.notifier)
                            .addNotification(notification);
                        _notificationEngine.processMatchedNotification(
                          notification,
                          settings,
                        );
                        setState(() {
                          _notifications.insert(0, notification);
                        });
                      } else {
                        setState(() {
                          _bridgeInstalled = true;
                        });
                      }
                    }

                    if (mounted) {
                      setState(() {
                        _bridgeInstalled = true;
                        _statusMessage =
                            'Đã nhận tin nhắn mới và đồng bộ sang tab Tin nhắn.';
                      });
                    }
                    return {'ok': true};
                  },
                );
                controller.addJavaScriptHandler(
                  handlerName: 'onZaloQr',
                  callback: (arguments) {
                    Map<dynamic, dynamic>? payload;
                    for (final argument in arguments) {
                      if (argument is Map) {
                        payload = argument;
                        break;
                      }
                    }

                    if (payload == null || !mounted) {
                      return {'ok': false};
                    }
                    final qrPayload = payload;

                    final qrDataUrl = (payload['qrDataUrl'] ?? '').toString();
                    final qrImageUrl = (payload['qrImageUrl'] ?? '').toString();
                    if (qrDataUrl.isEmpty && qrImageUrl.isEmpty) {
                      return {'ok': false};
                    }

                    setState(() {
                      _qrDataUrl = qrDataUrl.isEmpty ? null : qrDataUrl;
                      _qrImageUrl = qrImageUrl.isEmpty ? null : qrImageUrl;
                      _qrSourceType =
                          (qrPayload['sourceType'] ?? 'qr').toString();
                      _applyQrStatusPayload(qrPayload);
                      _qrCapturedAt = DateTime.now();
                      _bridgeInstalled = true;
                      _lastError = null;
                      _statusMessage = _qrScanned
                          ? 'Đã quét QR. Vui lòng xác nhận đăng nhập trên Zalo.'
                          : 'Đã tự động lấy QR đăng nhập. Hãy quét trong khoảng 2 phút.';
                    });

                    return {'ok': true};
                  },
                );
                controller.addJavaScriptHandler(
                  handlerName: 'onZaloDataSync',
                  callback: (arguments) async {
                    var conversationCount = 0;
                    var messageCount = 0;

                    for (final argument in arguments) {
                      if (argument is! Map) continue;
                      final result = await _handleZaloDataSyncPayload(argument);
                      conversationCount += result.$1;
                      messageCount += result.$2;
                    }

                    if (mounted &&
                        (conversationCount > 0 || messageCount > 0)) {
                      setState(() {
                        _bridgeInstalled = true;
                        _lastError = null;
                        _statusMessage =
                            'Đã đồng bộ $conversationCount hội thoại và $messageCount tin nhắn từ Zalo Web.';
                      });
                    }

                    return {
                      'ok': conversationCount > 0 || messageCount > 0,
                      'conversationCount': conversationCount,
                      'messageCount': messageCount,
                    };
                  },
                );
                controller.addJavaScriptHandler(
                  handlerName: 'onZaloQrStatusChange',
                  callback: (arguments) {
                    Map<dynamic, dynamic>? payload;
                    for (final argument in arguments) {
                      if (argument is Map) {
                        payload = argument;
                        break;
                      }
                    }

                    if (payload == null || !mounted) {
                      return {'ok': false};
                    }
                    final statusPayload = payload;

                    setState(() {
                      _applyQrStatusPayload(statusPayload);
                      _bridgeInstalled = true;
                      if (_qrScanned) {
                        _statusMessage =
                            'Đã quét QR. Vui lòng xác nhận đăng nhập trên Zalo.';
                      } else if (_qrExpired) {
                        _statusMessage =
                            'QR đã hết hạn. Hãy lấy mã mới để đăng nhập.';
                      }
                    });

                    return {'ok': true};
                  },
                );
              },
              onLoadStart: (_, url) {
                setState(() {
                  _currentUrl = url?.toString();
                  _lastError = null;
                  _bridgeInstalled = false;
                  _statusMessage = (_currentUrl ?? '').startsWith('about:blank')
                      ? 'Đang chuẩn bị Zalo Web.'
                      : 'Đang tải ${url ?? 'Zalo Web'}';
                });
              },
              onLoadStop: (_, __) {
                unawaited(_handleLoadCompleted());
              },
              onTitleChanged: (_, title) {
                if (title == null || title.trim().isEmpty) return;
                if (!mounted) return;
                setState(() {
                  _statusMessage = 'Trang hiện tại: $title';
                });
              },
              onProgressChanged: (_, progress) {
                if (!mounted) return;
                setState(() {
                  _progress = progress / 100;
                  if (progress < 100) {
                    _statusMessage = 'Đang tải Zalo Web: $progress%';
                  } else if (_isChatPage) {
                    _statusMessage =
                        'Zalo Web đã sẵn sàng. Đang gắn listener tin nhắn.';
                  }
                });
              },
              onReceivedError: (_, request, error) {
                if (request.isForMainFrame != true) return;
                if (!mounted) return;
                setState(() {
                  _lastError = 'Lỗi tải trang: ${error.description}';
                  _statusMessage = 'Không tải được Zalo Web.';
                });
              },
              onReceivedHttpError: (_, request, errorResponse) {
                if (request.isForMainFrame != true) return;
                if (!mounted) return;
                setState(() {
                  _lastError =
                      'Máy chủ trả về lỗi ${errorResponse.statusCode ?? '-'}';
                  _statusMessage = 'Zalo Web trả về lỗi HTTP.';
                });
              },
              shouldOverrideUrlLoading: (_, navigationAction) async {
                final url = navigationAction.request.url?.toString() ?? '';
                if (!mounted) return NavigationActionPolicy.ALLOW;
                setState(() {
                  _currentUrl = url;
                  _statusMessage = 'Đang chuyển hướng tới $url';
                });
                return NavigationActionPolicy.ALLOW;
              },
              onConsoleMessage: (_, consoleMessage) {
                final message = consoleMessage.message.trim();
                if (message.isEmpty) return;
                if (!mounted) return;
                setState(() {
                  _statusMessage = 'Console: $message';
                });
              },
            ),
          ),
          Container(
            color: AppTheme.card,
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: _bridgeInstalled
                            ? Colors.greenAccent
                            : AppTheme.warning,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        _bridgeInstalled
                            ? 'Listener Zalo Web đã sẵn sàng.'
                            : 'Đang chờ Zalo Web tải xong.',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ),
                  ],
                ),
                if (_currentUrl != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    'URL hiện tại: $_currentUrl',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AppTheme.textSecondary,
                      fontSize: 12,
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                Text(
                  'Sự kiện mới nhận',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                if (_notifications.isEmpty)
                  const Text(
                    'Chưa có tin nhắn mới được đẩy về từ WebView.',
                    style: TextStyle(color: AppTheme.textSecondary),
                  )
                else
                  SizedBox(
                    height: 112,
                    child: ListView.separated(
                      itemCount:
                          _notifications.length > 3 ? 3 : _notifications.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (context, index) {
                        final item = _notifications[index];
                        return Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.04),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Text(
                            '${item.parsedRoute} • ${item.conversationTitle}',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: AppTheme.textPrimary,
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () async {
                          await _controller?.loadUrl(
                            urlRequest: URLRequest(
                              url: WebUri(_zaloChatUrl),
                            ),
                          );
                        },
                        child: const Text('Mở Zalo Web'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton(
                        onPressed: () => _controller?.reload(),
                        child: const Text('Tải lại'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                if (_isChatPage) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppTheme.primary.withValues(alpha: 0.10),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: AppTheme.primary.withValues(alpha: 0.28),
                      ),
                    ),
                    child: const Text(
                      'Đã vào Zalo Web. App sẽ giữ phiên WebView và tự đồng bộ tin nhắn mới sang tab Tin nhắn.',
                      style: TextStyle(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                OutlinedButton.icon(
                  onPressed: () async {
                    await _controller?.loadUrl(
                      urlRequest: URLRequest(url: WebUri(_zaloLoginUrl)),
                    );
                  },
                  icon: const Icon(Icons.qr_code_2_rounded),
                  label: const Text('Đăng nhập lại bằng QR'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  bool _coTheTaoThongBao(
    String text,
    AppSettings settings,
    DateTime createdAt,
  ) {
    return _filterEngine.shouldCreateNotification(
      text,
      settings,
      now: createdAt,
    );
  }

  Future<void> _handleLoadCompleted() async {
    final controller = _controller;
    final currentUrl = await controller?.getUrl();
    if (currentUrl != null) {
      _currentUrl = currentUrl.toString();
    }

    if ((_currentUrl ?? '').startsWith('about:blank')) {
      return;
    }

    final detectedZaloName = _qrScanUsername;
    final detectedAvatarUrl = _qrScanAvatarUrl;
    setState(() {
      _bridgeInstalled = true;
      _lastError = null;
      if (_isChatPage) {
        _qrDataUrl = null;
        _qrImageUrl = null;
        _qrCapturedAt = null;
        _qrExpired = false;
        _qrScanned = false;
        _qrScanUsername = null;
        _qrScanAvatarUrl = null;
        _statusMessage = 'Zalo Web đã tải. Đang chờ dữ liệu tin nhắn hiển thị.';
      } else {
        _statusMessage = 'Zalo Web đã tải xong. Đang tự động tìm QR đăng nhập.';
      }
    });

    if (_isChatPage) {
      await ref.read(accountControllerProvider.notifier).updateZaloConnection(
            connected: true,
            displayName: detectedZaloName,
            avatarUrl: detectedAvatarUrl,
          );
    }

    await _injectBridgeListener(updateStatus: _isChatPage);

    if (!_isChatPage) {
      if (!mounted) return;
      setState(() {
        _statusMessage = _qrDataUrl == null && _qrImageUrl == null
            ? 'Đang chờ Zalo Web tạo QR đăng nhập.'
            : 'Đã tự động lấy QR đăng nhập. Hãy quét trong khoảng 2 phút.';
      });
      return;
    }

    _startBackgroundSync();
    await _syncBridgeDataInBackground();
  }

  void _applyQrStatusPayload(Map<dynamic, dynamic> payload) {
    final status = payload['status'];
    if (status is Map) {
      _qrExpired = status['isExpired'] == true;
    }

    final scan = payload['scan'];
    if (scan is Map) {
      _qrScanned = scan['isScanned'] == true;
      final userInfo = scan['userInfo'];
      if (userInfo is Map) {
        final username = (userInfo['username'] ?? '').toString().trim();
        final avatarUrl = (userInfo['avatarUrl'] ?? '').toString().trim();
        _qrScanUsername = username.isEmpty ? null : username;
        _qrScanAvatarUrl = avatarUrl.isEmpty ? null : avatarUrl;
      }
    }

    final login = payload['login'];
    if (login is Map &&
        (login['isChatPage'] == true || login['hasLoginElements'] == true)) {
      _qrExpired = false;
      _qrScanned = false;
      _qrScanUsername = null;
      _qrScanAvatarUrl = null;
    }
  }

  Future<void> _refreshQrFromZaloPage() async {
    final controller = _controller;
    if (controller == null) return;

    final result = await controller.evaluateJavascript(
      source: r'''
(() => {
  if (typeof window.__zautoRefreshQr === 'function') {
    return window.__zautoRefreshQr();
  }
  const button =
    document.querySelector('.qrcode-expired .btn.btn--s') ||
    document.querySelector('.qrcode-expired .btn') ||
    document.querySelector('.btn.btn--s[tabindex="0"]');
  if (!button) return false;
  button.click();
  return true;
})()
''',
    );

    if (!mounted) return;
    setState(() {
      _qrExpired = false;
      _statusMessage = result == true || result?.toString() == 'true'
          ? 'Đã yêu cầu Zalo tạo QR mới.'
          : 'Không tìm thấy nút lấy QR mới trên trang Zalo.';
    });
  }

  Future<(int, int)> _handleZaloDataSyncPayload(
    Map<dynamic, dynamic> payload,
  ) async {
    final conversationTitleById = <String, String>{};
    var conversationCount = 0;
    var messageCount = 0;

    final rawConversations = payload['conversations'];
    if (rawConversations is List) {
      final conversationsController =
          ref.read(conversationsControllerProvider.notifier);

      for (final rawItem in rawConversations) {
        if (rawItem is! Map) continue;
        final rawId = _normalizeMessageText(
          (rawItem['id'] ?? rawItem['conversationId'] ?? '').toString(),
        );
        final title = _normalizeConversationTitle(
          (rawItem['title'] ?? rawItem['conversationTitle'] ?? '').toString(),
        );
        final lastMessage = _normalizeMessageText(
          (rawItem['lastMessage'] ?? rawItem['messageText'] ?? '').toString(),
        );
        if (!_isMeaningfulPayload(title, lastMessage)) continue;

        if (rawId.isNotEmpty) {
          conversationTitleById[rawId] = title;
        }

        await conversationsController.upsert(
          Conversation(
            id: _conversationIdFromTitle(title),
            title: title,
            avatarUrl: (rawItem['avatarUrl'] ?? '').toString(),
            lastMessage: lastMessage,
            lastMessageAt: _dateFromAny(rawItem['lastMessageAt']),
            unreadCount: _intFromAny(rawItem['unreadCount']),
            isNotifying: rawItem['isNotifying'] == true ||
                _intFromAny(rawItem['unreadCount']) > 0,
          ),
        );
        conversationCount++;
      }
    }

    final rawMessages = payload['messages'];
    if (rawMessages is List) {
      final messagesController =
          ref.read(conversationMessagesControllerProvider.notifier);
      final conversationsController =
          ref.read(conversationsControllerProvider.notifier);

      for (final rawItem in rawMessages) {
        if (rawItem is! Map) continue;
        final rawConversationId = _normalizeMessageText(
          (rawItem['conversationId'] ?? '').toString(),
        );
        final title = _normalizeConversationTitle(
          (rawItem['conversationTitle'] ??
                  conversationTitleById[rawConversationId] ??
                  '')
              .toString(),
        );
        final text = _normalizeMessageText(
          (rawItem['messageText'] ?? rawItem['text'] ?? '').toString(),
        );
        if (!_isMeaningfulPayload(title, text)) continue;

        final createdAt = _dateFromAny(rawItem['timestamp']);
        final conversationId = _conversationIdFromTitle(title);
        final isOutgoing = rawItem['isOutgoing'] == true;

        await messagesController.upsert(
          ConversationMessage(
            id: _buildMessageId(conversationId, text, createdAt),
            conversationId: conversationId,
            conversationTitle: title,
            text: text,
            createdAt: createdAt,
            isOutgoing: isOutgoing,
          ),
        );

        await conversationsController.upsert(
          Conversation(
            id: conversationId,
            title: title,
            avatarUrl: '',
            lastMessage: text,
            lastMessageAt: createdAt,
            unreadCount: isOutgoing ? 0 : 1,
            isNotifying: !isOutgoing,
          ),
        );
        messageCount++;
      }
    }

    return (conversationCount, messageCount);
  }

  DateTime _dateFromAny(dynamic value) {
    if (value is DateTime) return value;
    if (value is int) {
      final millis = value < 10000000000 ? value * 1000 : value;
      return DateTime.fromMillisecondsSinceEpoch(millis);
    }
    if (value is double && value.isFinite) {
      final number = value.round();
      final millis = number < 10000000000 ? number * 1000 : number;
      return DateTime.fromMillisecondsSinceEpoch(millis);
    }
    if (value is String) {
      final parsed = DateTime.tryParse(value);
      if (parsed != null) return parsed;
      final number = int.tryParse(value);
      if (number != null) {
        final millis = number < 10000000000 ? number * 1000 : number;
        return DateTime.fromMillisecondsSinceEpoch(millis);
      }
    }
    return DateTime.now();
  }

  int _intFromAny(dynamic value) {
    if (value is int) return value;
    if (value is double && value.isFinite) return value.round();
    if (value is String) return int.tryParse(value) ?? 0;
    return 0;
  }

  void _startBackgroundSync() {
    if (_backgroundSyncTimer?.isActive == true) return;

    _backgroundSyncTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      unawaited(_syncBridgeDataInBackground());
    });
  }

  Future<void> _syncBridgeDataInBackground() async {
    if (!mounted ||
        !_isChatPage ||
        _controller == null ||
        _isSyncingBridgeData) {
      return;
    }

    _isSyncingBridgeData = true;
    try {
      await _injectBridgeListener();
      final zaloState = await _readZaloPageState();
      if (zaloState?.isSyncingMessages == true) {
        if (!mounted) return;
        setState(() {
          _bridgeInstalled = true;
          _statusMessage =
              'Zalo Web vẫn đang đồng bộ tin nhắn, app giữ WebView mở và chờ.';
          _lastError = null;
        });
        return;
      }

      if (zaloState != null && !zaloState.hasConversationSurface) {
        if (!mounted) return;
        setState(() {
          _bridgeInstalled = true;
          _statusMessage =
              'Đang chờ Zalo Web hiển thị danh sách hội thoại trước khi đồng bộ.';
          _lastError = null;
        });
        return;
      }

      final conversationCount = await _syncVisibleConversations();
      final messageCount = await _syncVisibleMessages();
      if (!mounted) return;
      setState(() {
        _bridgeInstalled = true;
        _statusMessage =
            'Đã quét $conversationCount hội thoại, $messageCount tin nhắn từ Zalo Web.';
      });
    } finally {
      _isSyncingBridgeData = false;
    }
  }

  Future<_ZaloPageState?> _readZaloPageState() async {
    final controller = _controller;
    if (controller == null) return null;

    try {
      final result = await controller.evaluateJavascript(
        source: r'''
(() => {
  function textOf(node) {
    return (node?.innerText || node?.textContent || '').trim();
  }

  const bodyText = textOf(document.body);
  const normalized = bodyText
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  const isSyncingMessages =
    normalized.includes('đang đồng bộ tin nhắn') ||
    normalized.includes('dang dong bo tin nhan') ||
    normalized.includes('syncing messages');

  const hasConversationList = Array.from(document.querySelectorAll('div, li, a, section'))
    .some((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 180 || rect.height < 44) return false;
      if (rect.left > window.innerWidth * 0.45) return false;
      const lines = textOf(node)
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      return lines.length >= 2;
    });

  const hasMessageSurface =
    !!document.querySelector('[contenteditable="true"], textarea, [role="textbox"]') ||
    Array.from(document.querySelectorAll('div, li, article, p, span'))
      .some((node) => {
        const rect = node.getBoundingClientRect();
        const text = textOf(node);
        return text &&
          rect.width >= 80 &&
          rect.height >= 18 &&
          rect.left >= window.innerWidth * 0.28;
      });

  return JSON.stringify({
    isSyncingMessages,
    hasConversationSurface: hasConversationList || hasMessageSurface,
    title: document.title || '',
  });
})()
''',
      );

      final decoded = jsonDecode(result?.toString() ?? '{}');
      if (decoded is! Map) return null;
      return _ZaloPageState(
        isSyncingMessages: decoded['isSyncingMessages'] == true,
        hasConversationSurface: decoded['hasConversationSurface'] == true,
      );
    } catch (_) {
      return null;
    }
  }

  Future<int> _syncVisibleConversations() async {
    final webController = _controller;
    if (webController == null) return 0;

    try {
      final result = await webController.evaluateJavascript(
        source: r'''
(() => {
  function textOf(node) {
    return (node?.innerText || node?.textContent || '').trim();
  }

  const candidates = Array.from(document.querySelectorAll('div, li, a, section'))
    .filter((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 180 || rect.height < 44 || rect.height > 140) return false;
      if (rect.left > window.innerWidth * 0.45) return false;
      if (rect.top < -10 || rect.bottom > window.innerHeight + 20) return false;
      const lines = textOf(node)
        .split('\\n')
        .map((line) => line.trim())
        .filter(Boolean);
      return lines.length >= 2;
    });

  const seen = new Set();
  const items = [];

  for (const node of candidates) {
    const lines = textOf(node)
      .split('\\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const title = lines[0] || '';
    const lastMessage = lines.find((line) => line !== title) || '';

    if (!title || !lastMessage) continue;
    if (seen.has(title)) continue;
    seen.add(title);

    const badgeTexts = Array.from(node.querySelectorAll('*'))
      .map((child) => textOf(child))
      .filter((value) => /^\\d+\$/.test(value));
    const unreadCount = badgeTexts.length > 0 ? Number(badgeTexts[badgeTexts.length - 1]) : 0;

    items.push({
      id: title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+\$/g, ''),
      title,
      avatarUrl: '',
      lastMessage,
      lastMessageAt: new Date().toISOString(),
      unreadCount,
      isNotifying: unreadCount > 0,
    });
  }

  return JSON.stringify(items.slice(0, 50));
})()
''',
      );

      final raw = result?.toString() ?? '[]';
      final decoded = jsonDecode(raw);
      if (decoded is! List) return 0;

      final conversations = decoded
          .whereType<Map>()
          .map((item) {
            final title = _normalizeConversationTitle(
              (item['title'] ?? '').toString(),
            );
            final lastMessage = _normalizeMessageText(
              (item['lastMessage'] ?? '').toString(),
            );
            final lastMessageAt =
                DateTime.tryParse(item['lastMessageAt']?.toString() ?? '') ??
                    DateTime.now();
            return Conversation(
              id: _conversationIdFromTitle(title),
              title: title,
              avatarUrl: (item['avatarUrl'] ?? '').toString(),
              lastMessage: lastMessage,
              lastMessageAt: lastMessageAt,
              unreadCount: item['unreadCount'] as int? ?? 0,
              isNotifying: item['isNotifying'] == true,
            );
          })
          .where((item) => item.id.isNotEmpty && item.title.isNotEmpty)
          .toList();

      if (conversations.isEmpty) return 0;

      final conversationsController =
          ref.read(conversationsControllerProvider.notifier);
      for (final conversation in conversations) {
        await conversationsController.upsert(conversation);
      }
      return conversations.length;
    } catch (error) {
      if (!mounted) return 0;
      setState(() {
        _lastError = 'Đồng bộ hội thoại thất bại: $error';
        _statusMessage = 'Đã đăng nhập nhưng chưa đồng bộ được hội thoại.';
      });
      return 0;
    }
  }

  Future<void> _injectBridgeListener({bool updateStatus = true}) async {
    final controller = _controller;
    if (controller == null) return;

    try {
      await controller.evaluateJavascript(source: zaloInjectedScript);
      if (!mounted) return;
      if (updateStatus) {
        setState(() {
          _bridgeInstalled = true;
          _statusMessage =
              'Đã kết nối listener Zalo. Chờ tin nhắn và đồng bộ hội thoại.';
        });
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _lastError = 'Không thể gắn listener Zalo: $error';
        _statusMessage = 'Đã đăng nhập nhưng chưa gắn được listener.';
      });
    }
  }

  Future<void> _upsertConversationFromPayload(
      Map<String, dynamic> payload) async {
    final title = _normalizeConversationTitle(
      (payload['conversationTitle'] ?? '').toString(),
    );
    final message = _normalizeMessageText(
      (payload['messageText'] ?? '').toString(),
    );
    if (!_isMeaningfulPayload(title, message)) return;

    final timestamp = payload['timestamp'];
    final createdAt = timestamp is int
        ? DateTime.fromMillisecondsSinceEpoch(timestamp)
        : DateTime.now();

    await ref.read(conversationsControllerProvider.notifier).upsert(
          Conversation(
            id: _slugify(title),
            title: title,
            avatarUrl: '',
            lastMessage: message,
            lastMessageAt: createdAt,
            unreadCount: 1,
            isNotifying: true,
          ),
        );
  }

  Future<void> _upsertMessageFromPayload(Map<String, dynamic> payload) async {
    final title = _normalizeConversationTitle(
      (payload['conversationTitle'] ?? '').toString(),
    );
    final text =
        _normalizeMessageText((payload['messageText'] ?? '').toString());
    if (!_isMeaningfulPayload(title, text)) return;

    final timestamp = payload['timestamp'];
    final createdAt = timestamp is int
        ? DateTime.fromMillisecondsSinceEpoch(timestamp)
        : DateTime.now();
    final conversationId = _slugify(title);
    final isOutgoing = payload['isOutgoing'] == true;

    await ref.read(conversationMessagesControllerProvider.notifier).upsert(
          ConversationMessage(
            id: _buildMessageId(conversationId, text, createdAt),
            conversationId: conversationId,
            conversationTitle: title,
            text: text,
            createdAt: createdAt,
            isOutgoing: isOutgoing,
          ),
        );
  }

  Future<int> _syncVisibleMessages() async {
    final controller = _controller;
    if (controller == null) return 0;

    try {
      final result = await controller.evaluateJavascript(
        source: '''
(() => {
  function textOf(node) {
    return (node?.innerText || node?.textContent || '').trim();
  }

  function slugify(value) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+\$/g, '');
  }

  const heading = document.querySelector('h1, h2, h3, [role="heading"], .title, .name');
  const conversationTitle = textOf(heading) || document.title || 'Hội thoại Zalo';
  const seen = new Set();
  const items = [];

  const nodes = Array.from(document.querySelectorAll('div, li, article, p, span'))
    .filter((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 18 || rect.height > 240) return false;
      if (rect.left < window.innerWidth * 0.28) return false;
      if (rect.top < -20 || rect.bottom > window.innerHeight + 20) return false;
      const text = textOf(node);
      if (!text || text.length > 1200) return false;
      const lines = text.split('\\n').map((line) => line.trim()).filter(Boolean);
      if (lines.length === 0 || lines.length > 8) return false;
      if (text === conversationTitle) return false;
      return true;
    });

  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    const text = textOf(node);
    const normalized = text.replace(/\\s+/g, ' ').trim();
    const key = normalized + '|' + Math.round(rect.top);
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      id: slugify(conversationTitle) + '-' + items.length,
      conversationId: slugify(conversationTitle),
      conversationTitle,
      text: normalized,
      timestamp: Date.now() - (nodes.length - items.length) * 1000,
      isOutgoing: rect.left > window.innerWidth * 0.58,
    });
  }

  return JSON.stringify(items.slice(-80));
})()
''',
      );

      final raw = result?.toString() ?? '[]';
      final decoded = jsonDecode(raw);
      if (decoded is! List || decoded.isEmpty) return 0;

      final messages = decoded
          .whereType<Map>()
          .map((item) {
            final title = (item['conversationTitle'] ?? '').toString().trim();
            final text = _normalizeMessageText((item['text'] ?? '').toString());
            final timestamp = item['timestamp'];
            final createdAt = timestamp is int
                ? DateTime.fromMillisecondsSinceEpoch(timestamp)
                : DateTime.now();
            final conversationId = _conversationIdFromTitle(title);
            return ConversationMessage(
              id: _buildMessageId(conversationId, text, createdAt),
              conversationId: conversationId,
              conversationTitle: _normalizeConversationTitle(title),
              text: text,
              createdAt: createdAt,
              isOutgoing: item['isOutgoing'] == true,
            );
          })
          .where(
            (item) =>
                item.conversationId.isNotEmpty &&
                item.conversationTitle.isNotEmpty &&
                item.text.isNotEmpty &&
                _isMeaningfulPayload(item.conversationTitle, item.text),
          )
          .toList();

      if (messages.isEmpty) return 0;

      await ref
          .read(conversationMessagesControllerProvider.notifier)
          .replaceForConversation(messages.first.conversationId, messages);
      return messages.length;
    } catch (error) {
      if (!mounted) return 0;
      setState(() {
        _lastError = 'Đồng bộ danh sách tin nhắn thất bại: $error';
      });
      return 0;
    }
  }

  String? _hostOf(String? value) {
    final raw = value?.trim();
    if (raw == null || raw.isEmpty) return null;
    final uri = Uri.tryParse(raw);
    final host = uri?.host.trim();
    if (host == null || host.isEmpty) return null;
    return host;
  }

  String _slugify(String input) {
    final asciiSlug = input
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    return asciiSlug.isNotEmpty ? asciiSlug : _conversationIdFromTitle(input);
  }

  String _conversationIdFromTitle(String input) {
    final normalized = _normalizeConversationTitle(input).toLowerCase();
    if (normalized.isEmpty) return '';
    return 'zalo-${base64Url.encode(utf8.encode(normalized)).replaceAll('=', '')}';
  }

  String _normalizeConversationTitle(String input) {
    final value = input
        .replaceFirst(RegExp(r'^Zalo\s*-\s*', caseSensitive: false), '')
        .replaceFirst(RegExp(r'^\s*Zalo\s*', caseSensitive: false), '')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
    return value;
  }

  String _normalizeMessageText(String input) {
    return input.replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  bool _isMeaningfulPayload(String title, String text) {
    final normalizedTitle = _normalizeMessageText(title).toLowerCase();
    final normalizedText = _normalizeMessageText(text).toLowerCase();
    if (normalizedTitle.isEmpty || normalizedText.isEmpty) return false;
    if (normalizedTitle == 'zalo web') return false;
    if (normalizedText == normalizedTitle) return false;
    if (normalizedText.length < 2 || normalizedText.length > 1200) return false;

    const blocked = [
      'đồng bộ ngay',
      'đồng bộ tin nhắn',
      'phân loại',
      'chưa có tin nhắn',
      'danh sách tin nhắn',
      'đang thông báo',
      'chưa đọc:',
      'cập nhật lúc',
      'my documents',
      'liên kết tài khoản',
      'mở trang đăng nhập',
      'tải lại',
      'nhấn để đồng bộ ngay',
      'zalo web của bạn hiện chưa có đầy đủ',
    ];

    return !blocked.any(normalizedText.contains);
  }

  String _buildMessageId(
    String conversationId,
    String text,
    DateTime createdAt,
  ) {
    final normalized =
        text.replaceAll(RegExp(r'\s+'), ' ').trim().toLowerCase();
    final sample =
        normalized.length > 48 ? normalized.substring(0, 48) : normalized;
    return '$conversationId-${createdAt.millisecondsSinceEpoch}-$sample';
  }
}

class _ZaloPageState {
  const _ZaloPageState({
    required this.isSyncingMessages,
    required this.hasConversationSurface,
  });

  final bool isSyncingMessages;
  final bool hasConversationSurface;
}

class _ZaloQrPreview extends StatelessWidget {
  const _ZaloQrPreview({
    required this.dataUrl,
    required this.imageUrl,
    required this.sourceType,
    required this.capturedAt,
    required this.isExpired,
    required this.isScanned,
    required this.scanUsername,
    required this.scanAvatarUrl,
    required this.onRefreshQr,
  });

  final String? dataUrl;
  final String? imageUrl;
  final String? sourceType;
  final DateTime? capturedAt;
  final bool isExpired;
  final bool isScanned;
  final String? scanUsername;
  final String? scanAvatarUrl;
  final VoidCallback onRefreshQr;

  @override
  Widget build(BuildContext context) {
    final image = isScanned && scanAvatarUrl != null
        ? Image.network(scanAvatarUrl!, fit: BoxFit.cover)
        : _buildQrImage();
    if (image == null) return const SizedBox.shrink();

    final capturedText = capturedAt == null
        ? 'QR tự động'
        : 'QR tự động • ${capturedAt!.hour.toString().padLeft(2, '0')}:${capturedAt!.minute.toString().padLeft(2, '0')}';
    final title = isScanned
        ? 'Đã quét QR'
        : isExpired
            ? 'QR đã hết hạn'
            : 'Quét QR để đăng nhập';
    final subtitle = isScanned
        ? (scanUsername == null
            ? 'Chờ xác nhận đăng nhập trên Zalo'
            : 'Chờ $scanUsername xác nhận trên Zalo')
        : isExpired
            ? 'Chọn lấy mã mới để tiếp tục đăng nhập'
            : 'QR thường hết hạn sau khoảng 2 phút.';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppTheme.primary.withValues(alpha: 0.35),
        ),
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox.square(
              dimension: 112,
              child: ColoredBox(
                color: Colors.white,
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: image,
                ),
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: Colors.black,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '$capturedText${sourceType == null ? '' : ' (${sourceType!})'}',
                  style: const TextStyle(
                    color: Colors.black54,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  subtitle,
                  style: const TextStyle(
                    color: Colors.black87,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (isExpired) ...[
                  const SizedBox(height: 8),
                  SizedBox(
                    height: 34,
                    child: FilledButton(
                      onPressed: onRefreshQr,
                      child: const Text('Lấy mã mới'),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget? _buildQrImage() {
    final data = dataUrl;
    if (data != null && data.isNotEmpty) {
      try {
        const marker = 'base64,';
        final index = data.indexOf(marker);
        final raw = index >= 0 ? data.substring(index + marker.length) : data;
        final bytes = base64Decode(raw);
        if (data.startsWith('data:image/svg+xml')) {
          return SvgPicture.memory(bytes, fit: BoxFit.contain);
        }
        return Image.memory(bytes, fit: BoxFit.contain, gaplessPlayback: true);
      } catch (_) {
        return null;
      }
    }

    final url = imageUrl;
    if (url != null && url.isNotEmpty) {
      return Image.network(url, fit: BoxFit.contain, gaplessPlayback: true);
    }

    return null;
  }
}

class _StepLine extends StatelessWidget {
  const _StepLine({
    required this.so,
    required this.noiDung,
  });

  final String so;
  final String noiDung;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 24,
          height: 24,
          decoration: BoxDecoration(
            color: AppTheme.primary.withValues(alpha: 0.16),
            borderRadius: BorderRadius.circular(999),
          ),
          alignment: Alignment.center,
          child: Text(
            so,
            style: const TextStyle(
              color: AppTheme.textPrimary,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            noiDung,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
      ],
    );
  }
}
