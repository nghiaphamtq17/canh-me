import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../models/trip_notification.dart';

final notificationsControllerProvider =
    NotifierProvider<NotificationsController, List<TripNotification>>(
  NotificationsController.new,
);

class NotificationsController extends Notifier<List<TripNotification>> {
  late final AppDatabase _database;

  @override
  List<TripNotification> build() {
    _database = ref.read(appDatabaseProvider);
    return _docDanhSach();
  }

  Future<void> addNotification(TripNotification item) async {
    final nextState = [item, ...state];
    state = nextState;
    await _luuDanhSach(nextState);
  }

  Future<void> markAsRead(String id) async {
    final nextState = state
        .map(
          (item) => item.id == id ? item.copyWith(isRead: true) : item,
        )
        .toList();
    state = nextState;
    await _luuDanhSach(nextState);
  }

  Future<void> clearAll() async {
    state = const [];
    await _luuDanhSach(state);
  }

  List<TripNotification> _docDanhSach() {
    final raw = _database.notifications.get(
      _database.userKey('items'),
      defaultValue: <dynamic>[],
    ) as List<dynamic>;
    return raw
        .whereType<Map>()
        .map((item) => TripNotification.fromMap(item))
        .toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  }

  Future<void> _luuDanhSach(List<TripNotification> items) async {
    await _database.notifications.put(
      _database.userKey('items'),
      items.map((item) => item.toMap()).toList(),
    );
  }
}
