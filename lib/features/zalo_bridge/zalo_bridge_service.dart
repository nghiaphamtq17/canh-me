import 'dart:convert';

import 'message_event_parser.dart';

class BridgeMessageResult {
  const BridgeMessageResult({
    required this.rawPayload,
    required this.parsedEvent,
  });

  final Map<String, dynamic> rawPayload;
  final ParsedMessageEvent? parsedEvent;
}

class ZaloBridgeService {
  ZaloBridgeService({
    MessageEventParser? parser,
  }) : _parser = parser ?? const MessageEventParser();

  final MessageEventParser _parser;

  BridgeMessageResult handleRawMessage(dynamic payload) {
    return handleJavaScriptMessage(payload);
  }

  BridgeMessageResult handleJavaScriptMessage(dynamic payload) {
    final map = _normalizePayload(payload);
    return BridgeMessageResult(
      rawPayload: map,
      parsedEvent: _parser.parse(map),
    );
  }

  Map<String, dynamic> _normalizePayload(dynamic payload) {
    if (payload is Map) {
      return payload.map((key, value) => MapEntry(key.toString(), value));
    }

    if (payload is String) {
      final decoded = jsonDecode(payload);
      if (decoded is Map) {
        return decoded.map((key, value) => MapEntry(key.toString(), value));
      }
    }

    return {
      'messageText': payload?.toString() ?? '',
      'conversationTitle': 'Zalo Web',
      'timestamp': DateTime.now().millisecondsSinceEpoch,
    };
  }
}
