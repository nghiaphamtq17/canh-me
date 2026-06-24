import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../models/conversation_message.dart';

final conversationMessagesControllerProvider =
    NotifierProvider<ConversationMessagesController, List<ConversationMessage>>(
  ConversationMessagesController.new,
);

final conversationMessagesProvider =
    Provider.family<List<ConversationMessage>, String>((ref, conversationId) {
  final messages = ref.watch(conversationMessagesControllerProvider);
  return messages
      .where((item) => item.conversationId == conversationId)
      .toList()
    ..sort((a, b) => a.createdAt.compareTo(b.createdAt));
});

class ConversationMessagesController
    extends Notifier<List<ConversationMessage>> {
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
    'nhan de dong bo ngay',
    'zalo web cua ban hien chua co day du',
    'lien ket tai khoan',
  ];

  late final AppDatabase _database;

  @override
  List<ConversationMessage> build() {
    _database = ref.read(appDatabaseProvider);
    return _readItems();
  }

  Future<void> upsert(ConversationMessage message) async {
    if (!_isMeaningfulMessage(message)) return;
    final items = [...state];
    final index = items.indexWhere((item) => item.id == message.id);

    if (index >= 0) {
      items[index] = items[index].copyWith(
        conversationTitle: message.conversationTitle,
        text: message.text,
        createdAt: message.createdAt,
        isOutgoing: message.isOutgoing,
      );
    } else {
      final duplicateIndex = items.indexWhere(
        (item) =>
            item.conversationId == message.conversationId &&
            item.text == message.text &&
            item.createdAt.difference(message.createdAt).inSeconds.abs() <= 5,
      );
      if (duplicateIndex < 0) {
        items.add(message);
      }
    }

    items.sort((a, b) => a.createdAt.compareTo(b.createdAt));
    state = items;
    await _writeItems(items);
  }

  Future<void> replaceForConversation(
    String conversationId,
    List<ConversationMessage> nextMessages,
  ) async {
    final sanitized = nextMessages.where(_isMeaningfulMessage).toList();
    final keep = state.where((item) => item.conversationId != conversationId);
    final merged = [
      ...keep,
      ...sanitized,
    ]..sort((a, b) => a.createdAt.compareTo(b.createdAt));
    state = merged;
    await _writeItems(merged);
  }

  Future<void> clearAll() async {
    state = const [];
    await _writeItems(state);
  }

  List<ConversationMessage> _readItems() {
    final raw = _database.messages.get(
      _database.userKey('items'),
      defaultValue: <dynamic>[],
    ) as List<dynamic>;
    return raw
        .whereType<Map>()
        .map((item) => ConversationMessage.fromMap(item))
        .where(_isMeaningfulMessage)
        .toList()
      ..sort((a, b) => a.createdAt.compareTo(b.createdAt));
  }

  Future<void> _writeItems(List<ConversationMessage> items) async {
    await _database.messages.put(
      _database.userKey('items'),
      items.where(_isMeaningfulMessage).map((item) => item.toMap()).toList(),
    );
  }

  bool _isMeaningfulMessage(ConversationMessage item) {
    final title = _normalize(item.conversationTitle);
    final text = _normalize(item.text);
    if (title.isEmpty || text.isEmpty) return false;
    if (text == title) return false;
    if (text.length < 2 || text.length > 1200) return false;
    if (title == 'zalo web') return false;
    return !_noiseFragments.any(text.contains);
  }

  String _normalize(String value) {
    return value.toLowerCase().replaceAll(RegExp(r'\s+'), ' ').trim();
  }
}
