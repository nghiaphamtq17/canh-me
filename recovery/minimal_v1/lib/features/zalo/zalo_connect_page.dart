import 'package:flutter/material.dart';

import '../../core/app_controller.dart';

class ZaloConnectPage extends StatelessWidget {
  const ZaloConnectPage({super.key, required this.controller});

  final AppController controller;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Kết nối Zalo')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Icon(
            Icons.qr_code_2_rounded,
            size: 116,
            color: Color(0xFF1677FF),
          ),
          const SizedBox(height: 16),
          Text(
            'Luồng QR của ứng dụng cũ',
            textAlign: TextAlign.center,
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          const Text(
            'APK cũ mở chat.zalo.me trong WebView, quan sát mã QR rồi giữ cookie phiên để gọi các API web của Zalo. Cách này phụ thuộc giao diện web, không phải tích hợp OAuth chính thức và có thể ngừng hoạt động bất kỳ lúc nào.',
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 20),
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.shield_outlined),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Bản iOS mới chỉ bật kết nối thật khi có Zalo App ID, redirect URL và phương thức API được bạn xác nhận. Không lưu hoặc trích xuất cookie Zalo trong bản thử.',
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
          FilledButton(
            onPressed: controller.demoMode
                ? () {
                    controller.setZaloConnected(true);
                    Navigator.of(context).pop();
                  }
                : null,
            child: Text(
              controller.demoMode
                  ? 'Mô phỏng kết nối để kiểm thử UI'
                  : 'Chưa cấu hình Zalo OAuth',
            ),
          ),
        ],
      ),
    );
  }
}
