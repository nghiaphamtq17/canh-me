import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../messages/application/conversation_messages_controller.dart';
import '../messages/application/conversations_controller.dart';
import '../messages/models/conversation.dart';
import '../messages/models/conversation_message.dart';
import '../notifications/application/notifications_controller.dart';
import 'message_event_parser.dart';
import 'zalo_bridge_service.dart';

class ZaloSyncHandler {
  ZaloSyncHandler(this.ref) : _bridgeService = ZaloBridgeService();

  final WidgetRef ref;
  final ZaloBridgeService _bridgeService;

  Future<void> handleMessage(dynamic payload) async {
    final result = _bridgeService.handleRawMessage(payload);
    final event = result.parsedEvent;
    if (event == null) return;
    final matchedConversation = _findConversation(event);
    final conversationId = matchedConversation?.id ?? event.conversationId;
    final shouldNotify = matchedConversation?.isNotifying == true;

    final message = ConversationMessage(
      id: _messageId(event),
      conversationId: conversationId,
      conversationTitle: matchedConversation?.title ?? event.conversationTitle,
      text: event.rawMessage,
      createdAt: event.createdAt,
      isOutgoing: false,
    );
    await ref.read(conversationMessagesControllerProvider.notifier).upsert(
          message,
        );
    await ref.read(conversationsControllerProvider.notifier).upsert(
          Conversation(
            id: conversationId,
            title: matchedConversation?.title ?? event.conversationTitle,
            avatarUrl: matchedConversation?.avatarUrl ?? '',
            lastMessage: event.rawMessage,
            lastMessageAt: event.createdAt,
            unreadCount: 1,
            isNotifying: false,
          ),
        );
    if (shouldNotify) {
      await ref.read(notificationsControllerProvider.notifier).addNotification(
            event
                .copyWith(
                  conversationId: conversationId,
                  conversationTitle:
                      matchedConversation?.title ?? event.conversationTitle,
                )
                .toTripNotification(_messageId(event)),
          );
    }
  }

  Future<void> handleDataSync(dynamic payload) async {
    final map = _normalizeMap(payload);
    final rawConversations = _asList(map['conversations']);
    final rawMessages = _asList(map['messages']);
    if (rawConversations.isNotEmpty || rawMessages.isNotEmpty) {
      debugPrint(
        'Zalo data sync: conversations=${rawConversations.length}, messages=${rawMessages.length}, source=${map['sourceUrl'] ?? map['source'] ?? ''}',
      );
    }

    for (final item in rawConversations) {
      final conversation = _parseConversation(item);
      if (conversation != null) {
        debugPrint(
          'Zalo conversation sync: ${conversation.id} · ${conversation.title}',
        );
        await ref.read(conversationsControllerProvider.notifier).upsert(
              conversation,
            );
      }
    }

    for (final item in rawMessages) {
      await handleMessage(item);
    }
  }

  Conversation? _parseConversation(dynamic raw) {
    final map = _normalizeMap(raw);
    final title = _firstText(map, const [
      'title',
      'conversationTitle',
      'threadName',
      'groupName',
      'displayName',
      'dName',
      'name',
    ]);
    if (title.isEmpty) return null;

    final id = _firstText(map, const [
      'id',
      'conversationId',
      'threadId',
      'groupId',
      'grid',
      'uid',
      'userId',
    ]);
    final lastMessage = _firstText(map, const [
      'lastMessage',
      'lastMsg',
      'preview',
      'snippet',
      'message',
      'msg',
      'text',
      'content',
      'body',
      'desc',
    ]);

    return Conversation(
      id: id.isEmpty ? _slugify(title) : id,
      title: title,
      avatarUrl: _firstText(map, const [
        'avatarUrl',
        'avatar',
        'groupAvatar',
        'avt',
        'photo',
        'picture',
        'thumbnail',
        'thumb',
        'url',
      ]),
      lastMessage: lastMessage,
      lastMessageAt: _parseTimestamp(map['lastMessageAt'] ?? map['timestamp']),
      unreadCount: _parseInt(
        map['unreadCount'] ?? map['unread'] ?? map['nUnread'],
      ),
      isNotifying: false,
    );
  }

  Conversation? _findConversation(ParsedMessageEvent event) {
    final conversations = ref.read(conversationsControllerProvider);
    final eventTitle = _normalizeTitle(event.conversationTitle);
    for (final conversation in conversations) {
      if (conversation.id == event.conversationId) return conversation;
      if (_normalizeTitle(conversation.title) == eventTitle) {
        return conversation;
      }
    }
    return null;
  }

  String _normalizeTitle(String input) {
    return input.toLowerCase().replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  Map<String, dynamic> _normalizeMap(dynamic payload) {
    if (payload is Map) {
      return payload.map((key, value) => MapEntry(key.toString(), value));
    }
    if (payload is String && payload.trim().isNotEmpty) {
      final decoded = jsonDecode(payload);
      if (decoded is Map) {
        return decoded.map((key, value) => MapEntry(key.toString(), value));
      }
    }
    return <String, dynamic>{};
  }

  List<dynamic> _asList(dynamic value) {
    if (value is List) return value;
    return const <dynamic>[];
  }

  String _firstText(Map<String, dynamic> map, List<String> keys) {
    for (final key in keys) {
      final value = map[key];
      if (value == null) continue;
      final text = value.toString().trim();
      if (text.isNotEmpty && text.toLowerCase() != 'null') return text;
    }
    return '';
  }

  DateTime _parseTimestamp(dynamic value) {
    if (value is int) {
      final millis = value < 10000000000 ? value * 1000 : value;
      return DateTime.fromMillisecondsSinceEpoch(millis);
    }
    if (value is num) {
      final intValue = value.toInt();
      final millis = intValue < 10000000000 ? intValue * 1000 : intValue;
      return DateTime.fromMillisecondsSinceEpoch(millis);
    }
    return DateTime.now();
  }

  int _parseInt(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value?.toString() ?? '') ?? 0;
  }

  String _messageId(ParsedMessageEvent event) {
    final sample = event.rawMessage
        .replaceAll(RegExp(r'\s+'), '-')
        .replaceAll(RegExp(r'[^a-zA-Z0-9-]+'), '')
        .toLowerCase();
    return '${event.conversationId}-${event.createdAt.millisecondsSinceEpoch}-$sample';
  }

  String _slugify(String input) {
    return input
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
  }
}
