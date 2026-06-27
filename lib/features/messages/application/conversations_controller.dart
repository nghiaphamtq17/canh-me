import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../models/conversation.dart';

final conversationsControllerProvider =
    NotifierProvider<ConversationsController, List<Conversation>>(
  ConversationsController.new,
);

class ConversationsController extends Notifier<List<Conversation>> {
  static const List<String> _noiseFragments = [
    'dong bo ngay',
    'dong bo tin nhan',
    'phan loai',
    'chua co tin nhan',
    'danh sach tin nhan',
    'dang thong bao',
    'chua doc:',
    'cap nhat luc',
    'my documents',
    'lien ket tai khoan',
  ];

  late final AppDatabase _database;

  @override
  List<Conversation> build() {
    _database = ref.read(appDatabaseProvider);
    return _readItems();
  }

  Future<void> replaceAll(List<Conversation> conversations) async {
    final nextState = conversations.where(_isMeaningfulConversation).toList()
      ..sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));
    state = nextState;
    await _writeItems(nextState);
  }

  Future<void> replaceZaloGroups(List<Conversation> conversations) async {
    final currentById = {
      for (final item in state) item.id: item,
    };
    final nextState =
        conversations.where(_isMeaningfulConversation).map((conversation) {
      final current = currentById[conversation.id];
      if (current == null) return conversation;
      return conversation.copyWith(
        lastMessage: conversation.lastMessage.isNotEmpty
            ? conversation.lastMessage
            : current.lastMessage,
        lastMessageAt: current.lastMessageAt.isAfter(conversation.lastMessageAt)
            ? current.lastMessageAt
            : conversation.lastMessageAt,
        unreadCount: current.unreadCount > conversation.unreadCount
            ? current.unreadCount
            : conversation.unreadCount,
        isNotifying: current.isNotifying,
      );
    }).toList()
          ..sort((a, b) {
            if (a.isNotifying != b.isNotifying) {
              return a.isNotifying ? -1 : 1;
            }
            return a.title.toLowerCase().compareTo(b.title.toLowerCase());
          });
    state = nextState;
    await _writeItems(nextState);
  }

  Future<void> upsert(Conversation conversation) async {
    if (!_isMeaningfulConversation(conversation)) return;
    final items = [...state];
    final index = items.indexWhere((item) => item.id == conversation.id);

    if (index >= 0) {
      final current = items[index];
      items[index] = current.copyWith(
        title:
            conversation.title.isNotEmpty ? conversation.title : current.title,
        avatarUrl: conversation.avatarUrl.isNotEmpty
            ? conversation.avatarUrl
            : current.avatarUrl,
        lastMessage: conversation.lastMessage.isNotEmpty
            ? conversation.lastMessage
            : current.lastMessage,
        lastMessageAt: conversation.lastMessageAt.isAfter(current.lastMessageAt)
            ? conversation.lastMessageAt
            : current.lastMessageAt,
        unreadCount: conversation.unreadCount > current.unreadCount
            ? conversation.unreadCount
            : current.unreadCount,
        isNotifying: current.isNotifying || conversation.isNotifying,
      );
    } else {
      items.add(conversation);
    }

    items.sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));
    state = items;
    await _writeItems(items);
  }

  Future<void> setNotifying(String conversationId, bool value) async {
    final items = [...state];
    final index = items.indexWhere((item) => item.id == conversationId);
    if (index < 0) return;

    items[index] = items[index].copyWith(isNotifying: value);
    state = items;
    await _writeItems(items);
  }

  Future<void> clearAll() async {
    state = const [];
    await _writeItems(state);
  }

  List<Conversation> _readItems() {
    final raw = _database.conversations.get(
      _database.userKey('items'),
      defaultValue: <dynamic>[],
    ) as List<dynamic>;
    return raw
        .whereType<Map>()
        .map((item) => Conversation.fromMap(item))
        .where(_isMeaningfulConversation)
        .toList()
      ..sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));
  }

  Future<void> _writeItems(List<Conversation> items) async {
    await _database.conversations.put(
      _database.userKey('items'),
      items
          .where(_isMeaningfulConversation)
          .map((item) => item.toMap())
          .toList(),
    );
  }

  bool _isMeaningfulConversation(Conversation item) {
    final title = _normalize(item.title);
    final lastMessage = _normalize(item.lastMessage);
    if (title.isEmpty) return false;
    if (title == 'zalo web') return false;
    if (lastMessage.isNotEmpty && lastMessage == title) return false;
    return !_noiseFragments.any(lastMessage.contains);
  }

  String _normalize(String value) {
    return value.toLowerCase().replaceAll(RegExp(r'\s+'), ' ').trim();
  }
}
