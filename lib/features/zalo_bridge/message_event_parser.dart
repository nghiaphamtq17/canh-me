import '../notifications/models/trip_notification.dart';
import 'models/parsed_trip.dart';
import 'trip_parser.dart';

class ParsedMessageEvent {
  const ParsedMessageEvent({
    required this.conversationId,
    required this.conversationTitle,
    required this.rawMessage,
    required this.parsedRoute,
    required this.phone,
    required this.price,
    required this.createdAt,
  });

  final String conversationId;
  final String conversationTitle;
  final String rawMessage;
  final String parsedRoute;
  final String? phone;
  final String? price;
  final DateTime createdAt;

  ParsedMessageEvent copyWith({
    String? conversationId,
    String? conversationTitle,
    String? rawMessage,
    String? parsedRoute,
    String? phone,
    String? price,
    DateTime? createdAt,
  }) {
    return ParsedMessageEvent(
      conversationId: conversationId ?? this.conversationId,
      conversationTitle: conversationTitle ?? this.conversationTitle,
      rawMessage: rawMessage ?? this.rawMessage,
      parsedRoute: parsedRoute ?? this.parsedRoute,
      phone: phone ?? this.phone,
      price: price ?? this.price,
      createdAt: createdAt ?? this.createdAt,
    );
  }

  TripNotification toTripNotification(String id) {
    return TripNotification(
      id: id,
      conversationId: conversationId,
      conversationTitle: conversationTitle,
      rawMessage: rawMessage,
      parsedRoute: parsedRoute,
      phone: phone,
      price: price,
      createdAt: createdAt,
      isRead: false,
    );
  }
}

class MessageEventParser {
  const MessageEventParser({
    TripParser? tripParser,
  }) : _tripParser = tripParser ?? const TripParser();

  final TripParser _tripParser;

  ParsedMessageEvent? parse(Map<String, dynamic> raw) {
    final message = (raw['messageText'] ?? '').toString().trim();
    if (message.isEmpty) {
      return null;
    }

    final conversationTitle =
        (raw['conversationTitle'] ?? 'Hội thoại Zalo').toString().trim();
    final createdAt = _parseTimestamp(raw['timestamp']);
    final parsedTrip = _tripParser.parse(message);

    return ParsedMessageEvent(
      conversationId: _slugify(conversationTitle),
      conversationTitle: conversationTitle,
      rawMessage: message,
      parsedRoute: _buildRoute(parsedTrip),
      phone: parsedTrip.phone,
      price: parsedTrip.price,
      createdAt: createdAt,
    );
  }

  DateTime _parseTimestamp(dynamic value) {
    if (value is int) {
      return DateTime.fromMillisecondsSinceEpoch(value);
    }

    if (value is num) {
      return DateTime.fromMillisecondsSinceEpoch(value.toInt());
    }

    return DateTime.now();
  }

  String _buildRoute(ParsedTrip parsedTrip) {
    if (parsedTrip.from != null && parsedTrip.to != null) {
      return '${parsedTrip.from} -> ${parsedTrip.to}';
    }

    if (parsedTrip.from != null) {
      return 'Từ ${parsedTrip.from}';
    }

    if (parsedTrip.to != null) {
      return 'Đến ${parsedTrip.to}';
    }

    return 'Chưa tách được tuyến đường';
  }

  String _slugify(String input) {
    return input
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
  }
}
