class TripNotification {
  const TripNotification({
    required this.id,
    required this.conversationId,
    required this.conversationTitle,
    required this.rawMessage,
    required this.parsedRoute,
    required this.phone,
    required this.price,
    required this.createdAt,
    required this.isRead,
  });

  final String id;
  final String conversationId;
  final String conversationTitle;
  final String rawMessage;
  final String parsedRoute;
  final String? phone;
  final String? price;
  final DateTime createdAt;
  final bool isRead;

  TripNotification copyWith({
    String? id,
    String? conversationId,
    String? conversationTitle,
    String? rawMessage,
    String? parsedRoute,
    String? phone,
    String? price,
    DateTime? createdAt,
    bool? isRead,
  }) {
    return TripNotification(
      id: id ?? this.id,
      conversationId: conversationId ?? this.conversationId,
      conversationTitle: conversationTitle ?? this.conversationTitle,
      rawMessage: rawMessage ?? this.rawMessage,
      parsedRoute: parsedRoute ?? this.parsedRoute,
      phone: phone ?? this.phone,
      price: price ?? this.price,
      createdAt: createdAt ?? this.createdAt,
      isRead: isRead ?? this.isRead,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'conversationId': conversationId,
      'conversationTitle': conversationTitle,
      'rawMessage': rawMessage,
      'parsedRoute': parsedRoute,
      'phone': phone,
      'price': price,
      'createdAt': createdAt.toIso8601String(),
      'isRead': isRead,
    };
  }

  factory TripNotification.fromMap(Map<dynamic, dynamic> map) {
    return TripNotification(
      id: map['id'].toString(),
      conversationId: map['conversationId'].toString(),
      conversationTitle: map['conversationTitle'].toString(),
      rawMessage: map['rawMessage'].toString(),
      parsedRoute: map['parsedRoute'].toString(),
      phone: map['phone']?.toString(),
      price: map['price']?.toString(),
      createdAt: DateTime.tryParse(map['createdAt']?.toString() ?? '') ??
          DateTime.now(),
      isRead: map['isRead'] as bool? ?? false,
    );
  }
}
