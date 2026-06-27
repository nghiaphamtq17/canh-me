class Conversation {
  const Conversation({
    required this.id,
    required this.title,
    required this.avatarUrl,
    required this.lastMessage,
    required this.lastMessageAt,
    required this.unreadCount,
    required this.isNotifying,
  });

  final String id;
  final String title;
  final String avatarUrl;
  final String lastMessage;
  final DateTime lastMessageAt;
  final int unreadCount;
  final bool isNotifying;

  Conversation copyWith({
    String? id,
    String? title,
    String? avatarUrl,
    String? lastMessage,
    DateTime? lastMessageAt,
    int? unreadCount,
    bool? isNotifying,
  }) {
    return Conversation(
      id: id ?? this.id,
      title: title ?? this.title,
      avatarUrl: avatarUrl ?? this.avatarUrl,
      lastMessage: lastMessage ?? this.lastMessage,
      lastMessageAt: lastMessageAt ?? this.lastMessageAt,
      unreadCount: unreadCount ?? this.unreadCount,
      isNotifying: isNotifying ?? this.isNotifying,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'title': title,
      'avatarUrl': avatarUrl,
      'lastMessage': lastMessage,
      'lastMessageAt': lastMessageAt.toIso8601String(),
      'unreadCount': unreadCount,
      'isNotifying': isNotifying,
    };
  }

  factory Conversation.fromMap(Map<dynamic, dynamic> map) {
    return Conversation(
      id: map['id']?.toString() ?? '',
      title: map['title']?.toString() ?? '',
      avatarUrl: map['avatarUrl']?.toString() ?? '',
      lastMessage: map['lastMessage']?.toString() ?? '',
      lastMessageAt:
          DateTime.tryParse(map['lastMessageAt']?.toString() ?? '') ??
              DateTime.now(),
      unreadCount: map['unreadCount'] as int? ?? 0,
      isNotifying: map['isNotifying'] as bool? ?? false,
    );
  }
}
