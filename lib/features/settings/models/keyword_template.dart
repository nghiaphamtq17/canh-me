class KeywordTemplate {
  const KeywordTemplate({
    required this.id,
    required this.name,
    required this.includeKeywords,
    required this.excludeKeywords,
    required this.createdAt,
  });

  final String id;
  final String name;
  final List<String> includeKeywords;
  final List<String> excludeKeywords;
  final DateTime createdAt;

  Map<String, dynamic> toMap() => {
        'id': id,
        'name': name,
        'includeKeywords': includeKeywords,
        'excludeKeywords': excludeKeywords,
        'createdAt': createdAt.toIso8601String(),
      };

  factory KeywordTemplate.fromMap(Map<String, dynamic> map) => KeywordTemplate(
        id: map['id']?.toString() ?? '',
        name: map['name']?.toString() ?? 'Mẫu từ khóa',
        includeKeywords: _strings(map['includeKeywords']),
        excludeKeywords: _strings(map['excludeKeywords']),
        createdAt: DateTime.tryParse(map['createdAt']?.toString() ?? '') ??
            DateTime.now(),
      );

  static List<String> _strings(dynamic value) =>
      value is List ? value.map((item) => item.toString()).toList() : const [];
}
