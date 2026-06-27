import 'package:flutter_test/flutter_test.dart';
import 'package:zauto_pro/features/settings/models/app_settings.dart';
import 'package:zauto_pro/features/zalo_bridge/models/zalo_action_log.dart';
import 'package:zauto_pro/features/zalo_bridge/zalo_web_command_bus.dart';

void main() {
  test('ZaloWebCommandBus báo lỗi rõ khi WebView chưa attach', () async {
    final bus = ZaloWebCommandBus();

    final result = await bus.openConversation('Khách A');

    expect(result.success, isFalse);
    expect(result.message, contains('Zalo Web chưa sẵn sàng'));
  });

  test('ZaloWebCommandBus chuyển lệnh gửi tin sang executor đang attach',
      () async {
    final bus = ZaloWebCommandBus();
    late ZaloWebCommand received;

    Future<ZaloWebCommandResult> executor(ZaloWebCommand command) async {
      received = command;
      return const ZaloWebCommandResult(
        success: true,
        message: 'ok',
        conversationTitle: 'Khách A',
      );
    }

    bus.attach(executor);

    final result = await bus.sendText(
      conversationTitle: 'Khách A',
      text: 'Mình nhận chuyến nhé',
    );

    expect(result.success, isTrue);
    expect(received.type, ZaloWebCommandType.sendText);
    expect(received.conversationTitle, 'Khách A');
    expect(received.text, 'Mình nhận chuyến nhé');
  });

  test('AppSettings lưu và đọc lại công tắc tự nhận', () {
    final settings = AppSettings.macDinh().copyWith(
      autoAcceptMatchedTrip: true,
    );

    final restored = AppSettings.fromMap(settings.toMap());

    expect(restored.autoAcceptMatchedTrip, isTrue);
  });

  test('ZaloActionLog round-trip dữ liệu lịch sử tự nhận', () {
    final createdAt = DateTime(2026, 6, 25, 9, 30);
    final item = ZaloActionLog(
      id: '1',
      conversationTitle: 'Khách A',
      action: 'auto_accept',
      message: 'Đã click nút nhận/đồng ý trong Zalo Web.',
      createdAt: createdAt,
      success: true,
    );

    final restored = ZaloActionLog.fromMap(item.toMap());

    expect(restored.id, '1');
    expect(restored.conversationTitle, 'Khách A');
    expect(restored.action, 'auto_accept');
    expect(restored.success, isTrue);
    expect(restored.createdAt, createdAt);
  });
}
