import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

final zaloWebCommandBusProvider = Provider<ZaloWebCommandBus>(
  (ref) => ZaloWebCommandBus(),
);

typedef ZaloWebCommandExecutor = Future<ZaloWebCommandResult> Function(
  ZaloWebCommand command,
);

class ZaloWebCommandBus {
  ZaloWebCommandExecutor? _executor;

  void attach(ZaloWebCommandExecutor executor) {
    _executor = executor;
  }

  void detach(ZaloWebCommandExecutor executor) {
    if (identical(_executor, executor)) {
      _executor = null;
    }
  }

  bool get isReady => _executor != null;

  Future<ZaloWebCommandResult> openConversation(String title) {
    return _execute(
      ZaloWebCommand(
        type: ZaloWebCommandType.openConversation,
        conversationTitle: title,
      ),
    );
  }

  Future<ZaloWebCommandResult> sendText({
    required String conversationTitle,
    required String text,
  }) {
    return _execute(
      ZaloWebCommand(
        type: ZaloWebCommandType.sendText,
        conversationTitle: conversationTitle,
        text: text,
      ),
    );
  }

  Future<ZaloWebCommandResult> acceptVisibleRequest({
    required String conversationTitle,
  }) {
    return _execute(
      ZaloWebCommand(
        type: ZaloWebCommandType.acceptVisibleRequest,
        conversationTitle: conversationTitle,
      ),
    );
  }

  Future<ZaloWebCommandResult> _execute(ZaloWebCommand command) async {
    final executor = _executor;
    if (executor == null) {
      return const ZaloWebCommandResult(
        success: false,
        message: 'Zalo Web chưa sẵn sàng. Hãy mở tab Zalo Web và đăng nhập QR.',
      );
    }

    try {
      return await executor(command).timeout(const Duration(seconds: 12));
    } on TimeoutException {
      return const ZaloWebCommandResult(
        success: false,
        message: 'Zalo Web phản hồi quá lâu. Hãy mở lại tab Zalo Web.',
      );
    } catch (error) {
      return ZaloWebCommandResult(
        success: false,
        message: 'Không thực thi được lệnh Zalo Web: $error',
      );
    }
  }
}

enum ZaloWebCommandType {
  openConversation,
  sendText,
  acceptVisibleRequest,
}

class ZaloWebCommand {
  const ZaloWebCommand({
    required this.type,
    required this.conversationTitle,
    this.text,
  });

  final ZaloWebCommandType type;
  final String conversationTitle;
  final String? text;
}

class ZaloWebCommandResult {
  const ZaloWebCommandResult({
    required this.success,
    required this.message,
    this.conversationTitle,
  });

  final bool success;
  final String message;
  final String? conversationTitle;
}
