import 'package:flutter/material.dart';

import '../../../app/theme.dart';

class ZaloBridgeCard extends StatelessWidget {
  const ZaloBridgeCard({
    super.key,
    required this.onOpenZaloWeb,
  });

  final VoidCallback onOpenZaloWeb;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Cầu nối Zalo Web',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              'Người dùng tự đăng nhập bằng QR. Ứng dụng chỉ xử lý nội dung tin nhắn hiển thị trong WebView của chính người dùng.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppTheme.primary.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Text(
                'Không gửi cookie hoặc token ra server. Không tự động chiếm quyền tài khoản.',
                style: TextStyle(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: onOpenZaloWeb,
              child: const Text('Mở Zalo Web'),
            ),
          ],
        ),
      ),
    );
  }
}
