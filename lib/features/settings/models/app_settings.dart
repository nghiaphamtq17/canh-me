class AppSettings {
  const AppSettings({
    required this.playSound,
    required this.filterDuplicate,
    required this.showImage,
    required this.showPhoneMessage,
    required this.enableNotificationFilter,
    required this.readTripNotification,
    required this.autoAcceptMatchedTrip,
    required this.ttsSpeed,
    required this.notificationFontSize,
    required this.includeKeywords,
    required this.excludeKeywords,
    required this.workspaceUrl,
    required this.darkMode,
  });

  final bool playSound;
  final bool filterDuplicate;
  final bool showImage;
  final bool showPhoneMessage;
  final bool enableNotificationFilter;
  final bool readTripNotification;
  final bool autoAcceptMatchedTrip;
  final double ttsSpeed;
  final double notificationFontSize;
  final List<String> includeKeywords;
  final List<String> excludeKeywords;
  final String workspaceUrl;
  final bool darkMode;

  factory AppSettings.macDinh() {
    return const AppSettings(
      playSound: true,
      filterDuplicate: true,
      showImage: true,
      showPhoneMessage: true,
      enableNotificationFilter: true,
      readTripNotification: true,
      autoAcceptMatchedTrip: false,
      ttsSpeed: 1.0,
      notificationFontSize: 16,
      includeKeywords: ['sân bay', 'đi ngay', 'quận 1'],
      excludeKeywords: ['spam', 'test'],
      workspaceUrl: 'https://chat.zalo.me',
      darkMode: true,
    );
  }

  AppSettings copyWith({
    bool? playSound,
    bool? filterDuplicate,
    bool? showImage,
    bool? showPhoneMessage,
    bool? enableNotificationFilter,
    bool? readTripNotification,
    bool? autoAcceptMatchedTrip,
    double? ttsSpeed,
    double? notificationFontSize,
    List<String>? includeKeywords,
    List<String>? excludeKeywords,
    String? workspaceUrl,
    bool? darkMode,
  }) {
    return AppSettings(
      playSound: playSound ?? this.playSound,
      filterDuplicate: filterDuplicate ?? this.filterDuplicate,
      showImage: showImage ?? this.showImage,
      showPhoneMessage: showPhoneMessage ?? this.showPhoneMessage,
      enableNotificationFilter:
          enableNotificationFilter ?? this.enableNotificationFilter,
      readTripNotification: readTripNotification ?? this.readTripNotification,
      autoAcceptMatchedTrip:
          autoAcceptMatchedTrip ?? this.autoAcceptMatchedTrip,
      ttsSpeed: ttsSpeed ?? this.ttsSpeed,
      notificationFontSize: notificationFontSize ?? this.notificationFontSize,
      includeKeywords: includeKeywords ?? this.includeKeywords,
      excludeKeywords: excludeKeywords ?? this.excludeKeywords,
      workspaceUrl: workspaceUrl ?? this.workspaceUrl,
      darkMode: darkMode ?? this.darkMode,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'playSound': playSound,
      'filterDuplicate': filterDuplicate,
      'showImage': showImage,
      'showPhoneMessage': showPhoneMessage,
      'enableNotificationFilter': enableNotificationFilter,
      'readTripNotification': readTripNotification,
      'autoAcceptMatchedTrip': autoAcceptMatchedTrip,
      'ttsSpeed': ttsSpeed,
      'notificationFontSize': notificationFontSize,
      'includeKeywords': includeKeywords,
      'excludeKeywords': excludeKeywords,
      'workspaceUrl': workspaceUrl,
      'darkMode': darkMode,
    };
  }

  factory AppSettings.fromMap(Map<dynamic, dynamic> map) {
    final macDinh = AppSettings.macDinh();

    List<String> toStringList(dynamic value, List<String> fallback) {
      if (value is List) {
        return value.map((item) => item.toString()).toList();
      }
      return fallback;
    }

    return AppSettings(
      playSound: map['playSound'] as bool? ?? macDinh.playSound,
      filterDuplicate:
          map['filterDuplicate'] as bool? ?? macDinh.filterDuplicate,
      showImage: map['showImage'] as bool? ?? macDinh.showImage,
      showPhoneMessage:
          map['showPhoneMessage'] as bool? ?? macDinh.showPhoneMessage,
      enableNotificationFilter: map['enableNotificationFilter'] as bool? ??
          macDinh.enableNotificationFilter,
      readTripNotification:
          map['readTripNotification'] as bool? ?? macDinh.readTripNotification,
      autoAcceptMatchedTrip: map['autoAcceptMatchedTrip'] as bool? ??
          macDinh.autoAcceptMatchedTrip,
      ttsSpeed: (map['ttsSpeed'] as num?)?.toDouble() ?? macDinh.ttsSpeed,
      notificationFontSize: (map['notificationFontSize'] as num?)?.toDouble() ??
          macDinh.notificationFontSize,
      includeKeywords:
          toStringList(map['includeKeywords'], macDinh.includeKeywords),
      excludeKeywords:
          toStringList(map['excludeKeywords'], macDinh.excludeKeywords),
      workspaceUrl: map['workspaceUrl'] as String? ?? macDinh.workspaceUrl,
      darkMode: map['darkMode'] as bool? ?? macDinh.darkMode,
    );
  }
}
