import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/bootstrap.dart';
import '../../messages/application/conversation_messages_controller.dart';
import '../../messages/application/conversations_controller.dart';
import '../../messages/models/conversation.dart';
import '../../messages/models/conversation_message.dart';
import '../../settings/application/app_settings_controller.dart';
import '../../settings/models/app_settings.dart';
import '../../zalo_bridge/application/zalo_action_log_controller.dart';
import '../../zalo_bridge/filter_engine.dart';
import '../../zalo_bridge/trip_parser.dart';
import '../../zalo_bridge/zalo_web_command_bus.dart';
import '../models/trip_notification.dart';
import '../notification_engine.dart';
import 'notifications_controller.dart';

class AndroidNotificationSyncScope extends ConsumerStatefulWidget {
  const AndroidNotificationSyncScope({
    super.key,
    required this.child,
  });

  final Widget child;

  @override
  ConsumerState<AndroidNotificationSyncScope> createState() =>
      _AndroidNotificationSyncScopeState();
}

class _AndroidNotificationSyncScopeState
    extends ConsumerState<AndroidNotificationSyncScope> {
  final FilterEngine _filterEngine = FilterEngine();
  final TripParser _tripParser = const TripParser();
  final NotificationEngine _notificationEngine = NotificationEngine();
  StreamSubscription<dynamic>? _subscription;

  @override
  void initState() {
    super.initState();
    if (!Platform.isAndroid) return;
    unawaited(_startListening());
  }

  @override
  void dispose() {
    _subscription?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return widget.child;
  }

  Future<void> _startListening() async {
    final service = ref.read(androidNotificationListenerServiceProvider);
    _subscription?.cancel();
    _subscription = service.streamNotifications().listen(_handlePayload);
  }

  Future<void> _handlePayload(dynamic event) async {
    if (!mounted) return;
    final payload = event as dynamic;
    final packageName = payload.packageName.toString();
    if (!packageName.startsWith('com.zing.zalo')) return;

    final title = _resolveConversationTitle(payload);
    final text = _normalizeText(payload.text.toString());
    if (!_isMeaningfulNotification(title, text)) return;

    final createdAt = payload.postTime as DateTime;
    final conversationId = _slugify(title);

    await ref.read(conversationMessagesControllerProvider.notifier).upsert(
          ConversationMessage(
            id: _buildMessageId(conversationId, text, createdAt),
            conversationId: conversationId,
            conversationTitle: title,
            text: text,
            createdAt: createdAt,
            isOutgoing: false,
          ),
        );

    await ref.read(conversationsControllerProvider.notifier).upsert(
          Conversation(
            id: conversationId,
            title: title,
            avatarUrl: '',
            lastMessage: text,
            lastMessageAt: createdAt,
            unreadCount: 1,
            isNotifying: true,
          ),
        );

    final settings = ref.read(appSettingsControllerProvider);
    if (!_filterEngine.shouldCreateNotification(text, settings,
        now: createdAt)) {
      return;
    }

    final parsedTrip = _tripParser.parse(text);
    final parsedRoute = parsedTrip.from != null && parsedTrip.to != null
        ? '${parsedTrip.from} -> ${parsedTrip.to}'
        : parsedTrip.from != null
            ? 'Từ ${parsedTrip.from}'
            : parsedTrip.to != null
                ? 'Đến ${parsedTrip.to}'
                : 'Chưa tách được tuyến đường';

    final notification = TripNotification(
      id: 'android-${createdAt.microsecondsSinceEpoch}-$conversationId',
      conversationId: conversationId,
      conversationTitle: title,
      rawMessage: text,
      parsedRoute: parsedRoute,
      phone: parsedTrip.phone,
      price: parsedTrip.price,
      createdAt: createdAt,
      isRead: false,
    );

    await ref.read(notificationsControllerProvider.notifier).addNotification(
          notification,
        );
    await _notificationEngine.processMatchedNotification(
        notification, settings);
    await _maybeAutoAccept(notification, settings);
  }

  Future<void> _maybeAutoAccept(
    TripNotification notification,
    AppSettings settings,
  ) async {
    if (!settings.autoAcceptMatchedTrip) return;

    final result = await ref
        .read(zaloWebCommandBusProvider)
        .acceptVisibleRequest(
            conversationTitle: notification.conversationTitle);

    await ref.read(zaloActionLogControllerProvider.notifier).add(
          conversationTitle: notification.conversationTitle,
          action: 'auto_accept_android_notification',
          message: result.message,
          success: result.success,
        );

    if (result.success) {
      await ref
          .read(notificationsControllerProvider.notifier)
          .markAsRead(notification.id);
    }
  }

  String _resolveConversationTitle(dynamic payload) {
    final conversationTitle = payload.conversationTitle?.toString().trim();
    final title = payload.title.toString().trim();
    final subText = payload.subText?.toString().trim();

    if (conversationTitle != null &&
        conversationTitle.isNotEmpty &&
        conversationTitle.toLowerCase() != 'zalo') {
      return conversationTitle;
    }
    if (subText != null &&
        subText.isNotEmpty &&
        subText.toLowerCase() != 'zalo') {
      return subText;
    }
    return title;
  }

  bool _isMeaningfulNotification(String title, String text) {
    if (title.trim().isEmpty || text.trim().isEmpty) return false;
    final normalizedTitle = title.toLowerCase();
    final normalizedText = text.toLowerCase();
    if (normalizedTitle == 'zalo') return false;
    if (normalizedText.contains('đã đăng nhập') ||
        normalizedText.contains('đăng nhập') ||
        normalizedText.contains('cuộc gọi') ||
        normalizedText.contains('tin nhắn thoại')) {
      return false;
    }
    return true;
  }

  String _normalizeText(String input) {
    return input.replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  String _slugify(String input) {
    return input
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
  }

  String _buildMessageId(
    String conversationId,
    String text,
    DateTime createdAt,
  ) {
    final normalized =
        text.replaceAll(RegExp(r'\s+'), ' ').trim().toLowerCase();
    final sample =
        normalized.length > 40 ? normalized.substring(0, 40) : normalized;
    return '$conversationId-${createdAt.millisecondsSinceEpoch}-$sample';
  }
}
