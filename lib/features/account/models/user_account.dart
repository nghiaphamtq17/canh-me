class UserAccount {
  const UserAccount({
    required this.id,
    required this.name,
    required this.phone,
    required this.avatarUrl,
    required this.planName,
    required this.expiredAt,
  });

  final String id;
  final String name;
  final String phone;
  final String avatarUrl;
  final String planName;
  final DateTime expiredAt;
}
