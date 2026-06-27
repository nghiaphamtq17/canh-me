import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../notifications/application/notifications_controller.dart';
import '../../notifications/models/trip_notification.dart';
import '../models/conversation.dart';
import '../models/conversation_message.dart';
import 'conversation_messages_controller.dart';
import 'conversations_controller.dart';

final messageConversationsProvider = Provider<List<Conversation>>((ref) {
  final messages = ref.watch(conversationMessagesControllerProvider);
  return _buildConversationsFromMessages(messages);
});

final conversationsProvider = Provider<List<Conversation>>((ref) {
  final messageConversations = ref.watch(messageConversationsProvider);
  final syncedConversations = ref.watch(conversationsControllerProvider);
  final notifications = ref.watch(notificationsControllerProvider);

  return _mergeConversations(
    primaryConversations: messageConversations,
    syncedConversations: syncedConversations,
    notificationConversations:
        _buildConversationsFromNotifications(notifications),
  );
});

List<Conversation> _buildConversationsFromMessages(
  List<ConversationMessage> messages,
) {
  final grouped = <String, List<ConversationMessage>>{};

  for (final item in messages) {
    grouped
        .putIfAbsent(item.conversationId, () => <ConversationMessage>[])
        .add(item);
  }

  final conversations = grouped.entries.map((entry) {
    final items = [...entry.value]
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    final latest = items.first;
    final unreadCount = items.where((item) => !item.isOutgoing).length;

    return Conversation(
      id: latest.conversationId,
      title: latest.conversationTitle,
      avatarUrl: '',
      lastMessage: latest.text,
      lastMessageAt: latest.createdAt,
      unreadCount: unreadCount,
      isNotifying: unreadCount > 0,
    );
  }).toList()
    ..sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));

  return conversations;
}

List<Conversation> _buildConversationsFromNotifications(
  List<TripNotification> notifications,
) {
  final grouped = <String, List<TripNotification>>{};

  for (final item in notifications) {
    grouped
        .putIfAbsent(item.conversationId, () => <TripNotification>[])
        .add(item);
  }

  final conversations = grouped.entries.map((entry) {
    final items = [...entry.value]
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    final latest = items.first;
    final unreadCount = items.where((item) => !item.isRead).length;

    return Conversation(
      id: latest.conversationId,
      title: latest.conversationTitle,
      avatarUrl: '',
      lastMessage: latest.rawMessage,
      lastMessageAt: latest.createdAt,
      unreadCount: unreadCount,
      isNotifying: unreadCount > 0,
    );
  }).toList()
    ..sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));

  return conversations;
}

List<Conversation> _mergeConversations({
  required List<Conversation> primaryConversations,
  required List<Conversation> syncedConversations,
  required List<Conversation> notificationConversations,
}) {
  final merged = <String, Conversation>{
    for (final item in primaryConversations) item.id: item,
  };

  for (final item in syncedConversations) {
    final existing = merged[item.id];
    if (existing != null) {
      merged[item.id] = existing.copyWith(
        title: existing.title.isNotEmpty ? existing.title : item.title,
        avatarUrl:
            existing.avatarUrl.isNotEmpty ? existing.avatarUrl : item.avatarUrl,
        unreadCount:
            existing.unreadCount > 0 ? existing.unreadCount : item.unreadCount,
        isNotifying: existing.isNotifying || item.isNotifying,
      );
      continue;
    }

    if (!_isFallbackConversation(item)) continue;
    merged[item.id] = item;
  }

  for (final item in notificationConversations) {
    final existing = merged[item.id];
    if (existing == null) {
      merged[item.id] = item;
      continue;
    }

    merged[item.id] = existing.copyWith(
      title: existing.title.isNotEmpty ? existing.title : item.title,
      lastMessage: existing.lastMessage.isNotEmpty
          ? existing.lastMessage
          : item.lastMessage,
      lastMessageAt: existing.lastMessageAt.isAfter(item.lastMessageAt)
          ? existing.lastMessageAt
          : item.lastMessageAt,
      unreadCount: existing.unreadCount > item.unreadCount
          ? existing.unreadCount
          : item.unreadCount,
      isNotifying: existing.isNotifying || item.isNotifying,
    );
  }

  return merged.values.toList()
    ..sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));
}

bool _isFallbackConversation(Conversation item) {
  final title = _normalize(item.title);
  final lastMessage = _normalize(item.lastMessage);
  if (title.isEmpty) return false;

  const blockedTitles = [
    'zalo',
    'zalo web',
    'zalo -',
    'đăng nhập tài khoản zalo',
    'dang nhap tai khoan zalo',
  ];
  const blockedFragments = [
    'đang đăng nhập',
    'dang dang nhap',
    'đăng nhập',
    'dang nhap',
    'kết nối với ứng dụng zalo web',
    'ket noi voi ung dung zalo web',
    'tin nhắn đang đồng bộ',
    'tin nhan dang dong bo',
    'chưa có tin nhắn',
    'chua co tin nhan',
    'đồng bộ',
    'dong bo',
  ];

  if (blockedTitles.contains(title)) return false;
  if (title.startsWith('zalo -')) return false;
  if (lastMessage.isEmpty) return true;
  return !blockedFragments.any(lastMessage.contains);
}

String _normalize(String value) {
  return value
      .toLowerCase()
      .replaceAll(RegExp(r'[^\w\s-]', unicode: true), ' ')
      .replaceAll(RegExp(r'\s+'), ' ')
      .trim();
}
