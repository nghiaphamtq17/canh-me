class ConversationMessage {
  const ConversationMessage({
    required this.id,
    required this.conversationId,
    required this.conversationTitle,
    required this.text,
    required this.createdAt,
    required this.isOutgoing,
  });

  final String id;
  final String conversationId;
  final String conversationTitle;
  final String text;
  final DateTime createdAt;
  final bool isOutgoing;

  ConversationMessage copyWith({
    String? id,
    String? conversationId,
    String? conversationTitle,
    String? text,
    DateTime? createdAt,
    bool? isOutgoing,
  }) {
    return ConversationMessage(
      id: id ?? this.id,
      conversationId: conversationId ?? this.conversationId,
      conversationTitle: conversationTitle ?? this.conversationTitle,
      text: text ?? this.text,
      createdAt: createdAt ?? this.createdAt,
      isOutgoing: isOutgoing ?? this.isOutgoing,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'conversationId': conversationId,
      'conversationTitle': conversationTitle,
      'text': text,
      'createdAt': createdAt.toIso8601String(),
      'isOutgoing': isOutgoing,
    };
  }

  factory ConversationMessage.fromMap(Map<dynamic, dynamic> map) {
    return ConversationMessage(
      id: map['id']?.toString() ?? '',
      conversationId: map['conversationId']?.toString() ?? '',
      conversationTitle: map['conversationTitle']?.toString() ?? '',
      text: map['text']?.toString() ?? '',
      createdAt: DateTime.tryParse(map['createdAt']?.toString() ?? '') ??
          DateTime.now(),
      isOutgoing: map['isOutgoing'] as bool? ?? false,
    );
  }
}
