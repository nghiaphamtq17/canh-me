import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';

class AndroidNotificationListenerPayload {
  const AndroidNotificationListenerPayload({
    required this.packageName,
    required this.title,
    required this.text,
    required this.conversationTitle,
    required this.subText,
    required this.summaryText,
    required this.postTime,
  });

  final String packageName;
  final String title;
  final String text;
  final String? conversationTitle;
  final String? subText;
  final String? summaryText;
  final DateTime postTime;

  factory AndroidNotificationListenerPayload.fromMap(
      Map<dynamic, dynamic> map) {
    final postTime = map['postTime'];
    return AndroidNotificationListenerPayload(
      packageName: map['packageName']?.toString() ?? '',
      title: map['title']?.toString() ?? '',
      text: map['text']?.toString() ?? '',
      conversationTitle: map['conversationTitle']?.toString(),
      subText: map['subText']?.toString(),
      summaryText: map['summaryText']?.toString(),
      postTime: postTime is int
          ? DateTime.fromMillisecondsSinceEpoch(postTime)
          : DateTime.now(),
    );
  }
}

class AndroidNotificationListenerService {
  static const MethodChannel _methodChannel =
      MethodChannel('zauto/notification_listener');
  static const EventChannel _eventChannel =
      EventChannel('zauto/notification_stream');

  Stream<AndroidNotificationListenerPayload> streamNotifications() {
    if (!Platform.isAndroid) {
      return const Stream<AndroidNotificationListenerPayload>.empty();
    }

    return _eventChannel.receiveBroadcastStream().map((event) {
      final map = event as Map<dynamic, dynamic>;
      return AndroidNotificationListenerPayload.fromMap(map);
    });
  }

  Future<bool> isPermissionGranted() async {
    if (!Platform.isAndroid) return false;
    final granted =
        await _methodChannel.invokeMethod<bool>('isPermissionGranted');
    return granted ?? false;
  }

  Future<void> openSettings() async {
    if (!Platform.isAndroid) return;
    await _methodChannel.invokeMethod<void>('openSettings');
  }
}
