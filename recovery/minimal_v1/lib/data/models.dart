class AppUser {
  const AppUser({required this.id, required this.phone, required this.name});

  final String id;
  final String phone;
  final String name;

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
    id: '${json['id'] ?? json['uid'] ?? ''}',
    phone: '${json['phone'] ?? json['phone_number'] ?? ''}',
    name: '${json['name'] ?? json['display_name'] ?? 'Người dùng'}',
  );
}

class AuthSession {
  const AuthSession({
    required this.accessToken,
    required this.refreshToken,
    required this.user,
  });

  final String accessToken;
  final String refreshToken;
  final AppUser user;
}

class TripNotice {
  const TripNotice({
    required this.title,
    required this.subtitle,
    required this.time,
    this.isMatched = false,
  });

  final String title;
  final String subtitle;
  final String time;
  final bool isMatched;
}

class Conversation {
  const Conversation({
    required this.name,
    required this.preview,
    required this.time,
    this.unread = 0,
  });

  final String name;
  final String preview;
  final String time;
  final int unread;
}
