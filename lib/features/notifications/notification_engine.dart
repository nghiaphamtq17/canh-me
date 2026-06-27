import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:just_audio/just_audio.dart';
import 'package:vibration/vibration.dart';

import '../settings/models/app_settings.dart';
import 'models/trip_notification.dart';

class NotificationEngine {
  NotificationEngine({
    FlutterLocalNotificationsPlugin? localNotifications,
    FlutterTts? flutterTts,
    AudioPlayer? audioPlayer,
  })  : _localNotifications =
            localNotifications ?? FlutterLocalNotificationsPlugin(),
        _flutterTts = flutterTts ?? FlutterTts(),
        _audioPlayer = audioPlayer ?? AudioPlayer();

  final FlutterLocalNotificationsPlugin _localNotifications;
  final FlutterTts _flutterTts;
  final AudioPlayer _audioPlayer;
  bool _initialized = false;

  Future<void> ensureInitialized() async {
    if (_initialized) return;

    const androidSettings =
        AndroidInitializationSettings('@mipmap/ic_launcher');
    const darwinSettings = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
    );
    const settings = InitializationSettings(
      android: androidSettings,
      iOS: darwinSettings,
      macOS: darwinSettings,
    );
    await _localNotifications.initialize(settings);
    await _localNotifications
        .resolvePlatformSpecificImplementation<
            IOSFlutterLocalNotificationsPlugin>()
        ?.requestPermissions(alert: true, badge: true, sound: true);
    _initialized = true;
  }

  Future<void> processMatchedNotification(
    TripNotification item,
    AppSettings settings,
  ) async {
    await ensureInitialized();

    if (settings.playSound) {
      await _playSound();
    }

    await _vibrate();

    if (settings.readTripNotification) {
      await _speak(item, settings);
    }

    await _showLocalNotification(item);
  }

  Future<void> _playSound() async {
    try {
      await _audioPlayer.stop();
      await _audioPlayer.setAsset('assets/audio/notification.mp3');
      await _audioPlayer.play();
    } catch (_) {
      // Asset may not exist yet in this starter stage.
    }
  }

  Future<void> _vibrate() async {
    final hasVibrator = await Vibration.hasVibrator();
    if (!hasVibrator) return;
    await Vibration.vibrate(duration: 250);
  }

  Future<void> _speak(TripNotification item, AppSettings settings) async {
    await _flutterTts.setSpeechRate(settings.ttsSpeed.clamp(0.5, 2.0));
    await _flutterTts.setLanguage('vi-VN');
    await _flutterTts.speak(item.parsedRoute);
  }

  Future<void> _showLocalNotification(TripNotification item) async {
    const androidDetails = AndroidNotificationDetails(
      'trip_notifications',
      'Trip Notifications',
      channelDescription: 'Thông báo cuốc phù hợp bộ lọc',
      importance: Importance.max,
      priority: Priority.high,
    );

    const darwinDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
      interruptionLevel: InterruptionLevel.timeSensitive,
    );

    const details = NotificationDetails(
      android: androidDetails,
      iOS: darwinDetails,
      macOS: darwinDetails,
    );

    await _localNotifications.show(
      item.createdAt.millisecondsSinceEpoch ~/ 1000,
      item.conversationTitle,
      item.rawMessage,
      details,
    );
  }
}
