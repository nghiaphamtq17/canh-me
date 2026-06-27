import 'models/parsed_trip.dart';

class TripParser {
  const TripParser();

  static const List<String> _diaDiemPhoBien = [
    'Hà Nội',
    'Hải Phòng',
    'Nội Bài',
    'sân bay',
    'Sài Gòn',
    'TPHCM',
    'Bến Thành',
    'Tân Bình',
    'Phú Nhuận',
    'Quận 1',
    'Quận 7',
  ];

  ParsedTrip parse(String rawText) {
    final normalized = rawText.replaceAll('\n', ' ').trim();

    return ParsedTrip(
      rawText: rawText,
      from: _extractFrom(normalized),
      to: _extractTo(normalized),
      price: _extractPrice(normalized),
      phone: _extractPhone(normalized),
      carType: _extractCarType(normalized),
      time: _extractTime(normalized),
    );
  }

  String? _extractPhone(String text) {
    final match = RegExp(r'(0\d{9,10})').firstMatch(text);
    return match?.group(1);
  }

  String? _extractPrice(String text) {
    final match = RegExp(
      r'((?:\d+(?:[.,]\d+)?)\s?(?:k|K|tr|TR|đ|VND|vnđ))',
    ).firstMatch(text);
    return match?.group(1);
  }

  String? _extractCarType(String text) {
    final match =
        RegExp(r'\b(4c|5c|7c|16c)\b', caseSensitive: false).firstMatch(text);
    return match?.group(1);
  }

  DateTime? _extractTime(String text) {
    final match = RegExp(r'\b(\d{1,2})[:h](\d{2})\b', caseSensitive: false)
        .firstMatch(text);
    if (match == null) {
      return null;
    }

    final hour = int.tryParse(match.group(1) ?? '');
    final minute = int.tryParse(match.group(2) ?? '');
    if (hour == null || minute == null) {
      return null;
    }

    final now = DateTime.now();
    return DateTime(now.year, now.month, now.day, hour, minute);
  }

  String? _extractFrom(String text) {
    final routePattern = RegExp(
      r'(?:từ|tu)\s+(.+?)\s+(?:đi|den|đến|toi|tới)\s+(.+?)(?:,|\.|;|$)',
      caseSensitive: false,
    );
    final match = routePattern.firstMatch(text);
    if (match != null) {
      return _chuanHoaDiaDiem(match.group(1)?.trim());
    }

    for (final place in _diaDiemPhoBien) {
      if (text.toLowerCase().contains(place.toLowerCase())) {
        return place;
      }
    }

    return null;
  }

  String? _extractTo(String text) {
    final routePattern = RegExp(
      r'(?:từ|tu)\s+(.+?)\s+(?:đi|den|đến|toi|tới)\s+(.+?)(?:,|\.|;|$)',
      caseSensitive: false,
    );
    final match = routePattern.firstMatch(text);
    if (match != null) {
      return _chuanHoaDiaDiem(match.group(2)?.trim());
    }

    for (final place in _diaDiemPhoBien.reversed) {
      if (text.toLowerCase().contains(place.toLowerCase())) {
        return place;
      }
    }

    return null;
  }

  String? _chuanHoaDiaDiem(String? value) {
    if (value == null || value.isEmpty) {
      return null;
    }

    final cleaned = value
        .replaceAll(RegExp(r'\s+'), ' ')
        .replaceAll(RegExp(r'^(o|ở)\s+', caseSensitive: false), '')
        .trim();

    return cleaned.isEmpty ? null : cleaned;
  }
}
