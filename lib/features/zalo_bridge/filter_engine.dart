import 'dart:convert';

import 'package:crypto/crypto.dart';

import '../settings/models/app_settings.dart';

class FilterEngine {
  FilterEngine({
    Duration? duplicateWindow,
  }) : _duplicateWindow = duplicateWindow ?? const Duration(minutes: 10);

  final Duration _duplicateWindow;
  final Map<String, DateTime> _messageHashes = {};

  bool shouldNotify(String text, AppSettings settings) {
    final lower = text.toLowerCase();

    if (settings.excludeKeywords.any((k) => lower.contains(k.toLowerCase()))) {
      return false;
    }

    if (settings.includeKeywords.isEmpty) {
      return true;
    }

    return settings.includeKeywords.any((k) => lower.contains(k.toLowerCase()));
  }

  String hashMessage(String text) {
    return sha1.convert(utf8.encode(text.trim().toLowerCase())).toString();
  }

  bool isDuplicate(String text, {DateTime? now}) {
    final currentTime = now ?? DateTime.now();
    _cleanup(currentTime);

    final hash = hashMessage(text);
    final existing = _messageHashes[hash];
    if (existing == null) {
      _messageHashes[hash] = currentTime;
      return false;
    }

    if (currentTime.difference(existing) <= _duplicateWindow) {
      return true;
    }

    _messageHashes[hash] = currentTime;
    return false;
  }

  bool shouldCreateNotification(
    String text,
    AppSettings settings, {
    DateTime? now,
  }) {
    if (settings.enableNotificationFilter && !shouldNotify(text, settings)) {
      return false;
    }

    if (settings.filterDuplicate && isDuplicate(text, now: now)) {
      return false;
    }

    return true;
  }

  void _cleanup(DateTime now) {
    final expired = _messageHashes.entries
        .where((entry) => now.difference(entry.value) > _duplicateWindow)
        .map((entry) => entry.key)
        .toList();

    for (final key in expired) {
      _messageHashes.remove(key);
    }
  }
}
