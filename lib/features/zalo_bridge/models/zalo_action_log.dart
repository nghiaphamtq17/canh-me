class ZaloActionLog {
  const ZaloActionLog({
    required this.id,
    required this.conversationTitle,
    required this.action,
    required this.message,
    required this.createdAt,
    required this.success,
  });

  final String id;
  final String conversationTitle;
  final String action;
  final String message;
  final DateTime createdAt;
  final bool success;

  Map<String, dynamic> toMap() => {
        'id': id,
        'conversationTitle': conversationTitle,
        'action': action,
        'message': message,
        'createdAt': createdAt.toIso8601String(),
        'success': success,
      };

  factory ZaloActionLog.fromMap(Map<dynamic, dynamic> map) => ZaloActionLog(
        id: map['id']?.toString() ?? '',
        conversationTitle: map['conversationTitle']?.toString() ?? '',
        action: map['action']?.toString() ?? '',
        message: map['message']?.toString() ?? '',
        createdAt: DateTime.tryParse(map['createdAt']?.toString() ?? '') ??
            DateTime.now(),
        success: map['success'] as bool? ?? false,
      );
}
