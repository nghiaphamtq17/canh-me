import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';

final appDatabaseProvider = Provider<AppDatabase>(
  (ref) =>
      throw UnimplementedError('AppDatabase must be initialized in bootstrap'),
);

class AppDatabase {
  static const settingsBox = 'settings';
  static const sessionBox = 'session';
  static const notificationsBox = 'notifications';
  static const conversationsBox = 'conversations';
  static const messagesBox = 'messages';
  static const zaloActionLogsBox = 'zalo_action_logs';
  static const defaultUserKey = 'local-device';
  static const activeUserKeyKey = 'activeUserKey';

  late final Box<dynamic> settings;
  late final Box<dynamic> session;
  late final Box<dynamic> notifications;
  late final Box<dynamic> conversations;
  late final Box<dynamic> messages;
  late final Box<dynamic> zaloActionLogs;
  late String activeUserKey;

  Future<void> init() async {
    await Hive.initFlutter();
    settings = await Hive.openBox<dynamic>(settingsBox);
    session = await Hive.openBox<dynamic>(sessionBox);
    notifications = await Hive.openBox<dynamic>(notificationsBox);
    conversations = await Hive.openBox<dynamic>(conversationsBox);
    messages = await Hive.openBox<dynamic>(messagesBox);
    zaloActionLogs = await Hive.openBox<dynamic>(zaloActionLogsBox);
    activeUserKey = _sanitizeUserKey(
      session.get(activeUserKeyKey, defaultValue: defaultUserKey) as String,
    );
    await session.put(activeUserKeyKey, activeUserKey);
  }

  Future<void> setActiveUserKey(String value) async {
    activeUserKey = _sanitizeUserKey(value);
    await session.put(activeUserKeyKey, activeUserKey);
  }

  String userKey(String key) => 'users/$activeUserKey/$key';

  String _sanitizeUserKey(String value) {
    final normalized = value
        .trim()
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9._-]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    return normalized.isEmpty ? defaultUserKey : normalized;
  }
}
