import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/adaptive_layout.dart';
import '../../../app/theme.dart';
import '../../account/application/account_controller.dart';
import '../../notifications/application/notifications_controller.dart';

class DashboardPage extends ConsumerWidget {
  const DashboardPage({
    super.key,
    required this.onOpenZaloWeb,
  });

  final VoidCallback onOpenZaloWeb;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(accountControllerProvider);
    final notifications = ref.watch(notificationsControllerProvider);
    final isWide = AppAdaptiveLayout.isWide(context);
    final soTinDaDoc = notifications.where((item) => item.isRead).length;
    final soTinKhopBoLoc = notifications.length;
    final soTinDaBao = notifications.where((item) => !item.isRead).length;

    return Scaffold(
      appBar: AppBar(title: const Text('Canh me')),
      body: AppScrollableContent(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Canh me',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              session.isZaloConnected
                  ? 'Hệ thống đang theo dõi tin nhắn theo bộ lọc đã cấu hình.'
                  : 'Liên kết tài khoản để kích hoạt chế độ canh me tự động.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 20),
            if (!session.isZaloConnected)
              SizedBox(
                width: isWide ? 560 : double.infinity,
                child: _UnlinkedStateCard(
                  onLinkNow: onOpenZaloWeb,
                ),
              )
            else
              _DashboardWideSection(
                isWide: isWide,
                soTinDaDoc: soTinDaDoc,
                soTinKhopBoLoc: soTinKhopBoLoc,
                soTinDaBao: soTinDaBao,
              ),
          ],
        ),
      ),
    );
  }
}

class _DashboardWideSection extends StatelessWidget {
  const _DashboardWideSection({
    required this.isWide,
    required this.soTinDaDoc,
    required this.soTinKhopBoLoc,
    required this.soTinDaBao,
  });

  final bool isWide;
  final int soTinDaDoc;
  final int soTinKhopBoLoc;
  final int soTinDaBao;

  @override
  Widget build(BuildContext context) {
    if (!isWide) {
      return Column(
        children: [
          const _LinkedStateHero(),
          const SizedBox(height: 16),
          _MetricGrid(
            crossAxisCount: 2,
            soTinDaDoc: soTinDaDoc,
            soTinKhopBoLoc: soTinKhopBoLoc,
            soTinDaBao: soTinDaBao,
          ),
        ],
      );
    }
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Expanded(
          flex: 5,
          child: _LinkedStateHero(),
        ),
        const SizedBox(width: 20),
        Expanded(
          flex: 7,
          child: _MetricGrid(
            crossAxisCount: 3,
            soTinDaDoc: soTinDaDoc,
            soTinKhopBoLoc: soTinKhopBoLoc,
            soTinDaBao: soTinDaBao,
          ),
        ),
      ],
    );
  }
}

class _UnlinkedStateCard extends StatelessWidget {
  const _UnlinkedStateCard({
    required this.onLinkNow,
  });

  final VoidCallback onLinkNow;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: AppTheme.warning.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.link_off_rounded,
                color: AppTheme.warning,
              ),
            ),
            const SizedBox(height: 20),
            Text(
              'Liên kết tài khoản để tiếp tục',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              'Kết nối tài khoản để có thể nhận cuốc nhanh và hiệu quả nhất',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: onLinkNow,
              child: const Text('Liên kết ngay'),
            ),
          ],
        ),
      ),
    );
  }
}

class _LinkedStateHero extends StatelessWidget {
  const _LinkedStateHero();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: AppTheme.primary.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(999),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.radar_rounded,
                    size: 18,
                    color: AppTheme.primary,
                  ),
                  SizedBox(width: 8),
                  Text(
                    'Đang canh me',
                    style: TextStyle(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            Text(
              'Hệ thống đã liên kết thành công và đang xử lý tin nhắn mới theo bộ lọc.',
              style: Theme.of(context).textTheme.bodyLarge,
            ),
          ],
        ),
      ),
    );
  }
}

class _MetricGrid extends StatelessWidget {
  const _MetricGrid({
    required this.crossAxisCount,
    required this.soTinDaDoc,
    required this.soTinKhopBoLoc,
    required this.soTinDaBao,
  });

  final int crossAxisCount;
  final int soTinDaDoc;
  final int soTinKhopBoLoc;
  final int soTinDaBao;

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisCount: crossAxisCount,
      mainAxisSpacing: 16,
      crossAxisSpacing: 16,
      childAspectRatio: crossAxisCount >= 3 ? 1.2 : 1.15,
      children: [
        _MetricCard(
          label: 'Số tin đã đọc',
          value: '$soTinDaDoc',
          icon: Icons.mark_chat_read_rounded,
        ),
        _MetricCard(
          label: 'Số tin khớp bộ lọc',
          value: '$soTinKhopBoLoc',
          icon: Icons.filter_alt_rounded,
        ),
        _MetricCard(
          label: 'Số tin đã báo',
          value: '$soTinDaBao',
          icon: Icons.notifications_active_rounded,
        ),
        _MetricCard(
          label: 'Trạng thái',
          value: soTinKhopBoLoc > 0 ? 'Đang chạy' : 'Chưa có dữ liệu',
          icon: Icons.bolt_rounded,
        ),
      ],
    );
  }
}

class _MetricCard extends StatelessWidget {
  const _MetricCard({
    required this.label,
    required this.value,
    required this.icon,
  });

  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: AppTheme.primary.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(icon, color: AppTheme.primary),
            ),
            const SizedBox(height: 14),
            Expanded(
              child: Align(
                alignment: Alignment.bottomLeft,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      value,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style:
                          Theme.of(context).textTheme.headlineMedium?.copyWith(
                                fontSize: 24,
                              ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      label,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
