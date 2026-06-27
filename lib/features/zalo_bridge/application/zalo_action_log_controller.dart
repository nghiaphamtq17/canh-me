import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/bootstrap.dart';
import '../../../core/services/local_storage_service.dart';
import '../models/zalo_action_log.dart';

final zaloActionLogControllerProvider =
    NotifierProvider<ZaloActionLogController, List<ZaloActionLog>>(
  ZaloActionLogController.new,
);

class ZaloActionLogController extends Notifier<List<ZaloActionLog>> {
  static const int _maxItems = 200;

  late final LocalStorageService _storage;

  @override
  List<ZaloActionLog> build() {
    _storage = ref.read(localStorageServiceProvider);
    return _readItems();
  }

  Future<void> add({
    required String conversationTitle,
    required String action,
    required String message,
    required bool success,
  }) async {
    final item = ZaloActionLog(
      id: 'zalo-action-${DateTime.now().microsecondsSinceEpoch}',
      conversationTitle: conversationTitle,
      action: action,
      message: message,
      createdAt: DateTime.now(),
      success: success,
    );
    final nextState = [item, ...state].take(_maxItems).toList();
    state = nextState;
    await _writeItems(nextState);
  }

  Future<void> clearAll() async {
    state = const [];
    await _writeItems(state);
  }

  List<ZaloActionLog> _readItems() {
    return _storage
        .getZaloActionLogs()
        .map(ZaloActionLog.fromMap)
        .where((item) => item.id.isNotEmpty)
        .toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  }

  Future<void> _writeItems(List<ZaloActionLog> items) =>
      _storage.setZaloActionLogs(items.map((item) => item.toMap()).toList());
}
