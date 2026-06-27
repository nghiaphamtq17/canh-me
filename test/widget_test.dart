import 'package:flutter_test/flutter_test.dart';
import 'package:zauto_pro/features/settings/models/app_settings.dart';
import 'package:zauto_pro/features/zalo_bridge/filter_engine.dart';
import 'package:zauto_pro/features/zalo_bridge/trip_parser.dart';

void main() {
  group('FilterEngine', () {
    test('nhận từ khóa đúng và loại từ khóa cấm', () {
      final engine = FilterEngine();
      final settings = AppSettings.macDinh().copyWith(
        includeKeywords: ['sân bay', 'nội bài'],
        excludeKeywords: ['đã nhận', 'spam'],
        filterDuplicate: false,
      );

      expect(
        engine.shouldCreateNotification(
            'Có cuốc đi sân bay lúc 18h30', settings),
        isTrue,
      );
      expect(
        engine.shouldCreateNotification('Cuốc sân bay đã nhận', settings),
        isFalse,
      );
      expect(
        engine.shouldCreateNotification(
            'Tin trò chuyện thông thường', settings),
        isFalse,
      );
    });

    test('chặn tin trùng trong cửa sổ thời gian', () {
      final engine = FilterEngine(duplicateWindow: const Duration(minutes: 10));
      final settings = AppSettings.macDinh().copyWith(
        includeKeywords: const [],
        filterDuplicate: true,
      );
      final now = DateTime(2026, 6, 25, 10);

      expect(
          engine.shouldCreateNotification('Nội dung mới', settings, now: now),
          isTrue);
      expect(
          engine.shouldCreateNotification('Nội dung mới', settings,
              now: now.add(const Duration(minutes: 1))),
          isFalse);
      expect(
          engine.shouldCreateNotification('Nội dung mới', settings,
              now: now.add(const Duration(minutes: 11))),
          isTrue);
    });
  });

  test('TripParser tách tuyến, giá, điện thoại, loại xe và giờ', () {
    final trip = const TripParser().parse(
      'Từ Cầu Giấy đi Nội Bài, 7c 350k lúc 18h30, gọi 0912345678',
    );

    expect(trip.from, 'Cầu Giấy');
    expect(trip.to, 'Nội Bài');
    expect(trip.price, '350k');
    expect(trip.phone, '0912345678');
    expect(trip.carType?.toLowerCase(), '7c');
    expect(trip.time?.hour, 18);
    expect(trip.time?.minute, 30);
  });
}
