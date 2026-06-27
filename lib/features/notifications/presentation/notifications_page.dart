import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/adaptive_layout.dart';
import '../../../app/theme.dart';
import '../application/notifications_controller.dart';
import '../models/trip_notification.dart';

class NotificationsPage extends ConsumerStatefulWidget {
  const NotificationsPage({super.key});

  @override
  ConsumerState<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends ConsumerState<NotificationsPage> {
  String? _selectedNotificationId;

  @override
  Widget build(BuildContext context) {
    final isWide = AppAdaptiveLayout.isWide(context);
    final danhSach = [...ref.watch(notificationsControllerProvider)]
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    final selectedItem = _layThongBaoDangChon(danhSach);

    return Scaffold(
      appBar: AppBar(title: const Text('Thông báo')),
      body: danhSach.isEmpty
          ? const _TrangThaiRong()
          : Padding(
              padding: AppAdaptiveLayout.pagePadding(context),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1280),
                  child: isWide
                      ? Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              flex: 5,
                              child: _ThongBaoList(
                                items: danhSach,
                                selectedNotificationId: selectedItem?.id,
                                onTap: (item) =>
                                    _moThongBao(context, item, isWide: true),
                              ),
                            ),
                            const SizedBox(width: 20),
                            Expanded(
                              flex: 4,
                              child: _ChiTietThongBaoCard(item: selectedItem),
                            ),
                          ],
                        )
                      : _ThongBaoList(
                          items: danhSach,
                          selectedNotificationId: selectedItem?.id,
                          onTap: (item) =>
                              _moThongBao(context, item, isWide: false),
                        ),
                ),
              ),
            ),
    );
  }

  TripNotification? _layThongBaoDangChon(List<TripNotification> items) {
    if (items.isEmpty) {
      return null;
    }
    final selectedId = _selectedNotificationId;
    if (selectedId == null) {
      return items.first;
    }
    for (final item in items) {
      if (item.id == selectedId) {
        return item;
      }
    }
    return items.first;
  }

  Future<void> _moThongBao(
    BuildContext context,
    TripNotification item, {
    required bool isWide,
  }) async {
    final navigator = Navigator.of(context);
    await ref
        .read(notificationsControllerProvider.notifier)
        .markAsRead(item.id);
    setState(() {
      _selectedNotificationId = item.id;
    });

    if (!isWide && mounted) {
      await navigator.push(
        MaterialPageRoute(
          builder: (_) => _ChiTietThongBaoPage(item: item),
        ),
      );
    }
  }
}

class _TrangThaiRong extends StatelessWidget {
  const _TrangThaiRong();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                color: AppTheme.card,
                borderRadius: BorderRadius.circular(24),
              ),
              child: const Icon(
                Icons.notifications_off_outlined,
                color: AppTheme.textSecondary,
                size: 32,
              ),
            ),
            const SizedBox(height: 18),
            Text(
              'Không có thông báo nào',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              'Các thông báo bắt được sẽ xuất hiện tại đây để bạn theo dõi nhanh.',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }
}

class _ThongBaoList extends StatelessWidget {
  const _ThongBaoList({
    required this.items,
    required this.selectedNotificationId,
    required this.onTap,
  });

  final List<TripNotification> items;
  final String? selectedNotificationId;
  final ValueChanged<TripNotification> onTap;

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      itemCount: items.length,
      separatorBuilder: (context, index) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final item = items[index];
        return _ThongBaoTile(
          item: item,
          isSelected: item.id == selectedNotificationId,
          onTap: () => onTap(item),
        );
      },
    );
  }
}

class _ThongBaoTile extends StatelessWidget {
  const _ThongBaoTile({
    required this.item,
    required this.isSelected,
    required this.onTap,
  });

  final TripNotification item;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: isSelected
                ? AppTheme.primary.withValues(alpha: 0.45)
                : Colors.white.withValues(alpha: 0.04),
          ),
        ),
        child: Card(
          color: isSelected
              ? AppTheme.primary.withValues(alpha: 0.08)
              : AppTheme.card,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 46,
                  height: 46,
                  decoration: BoxDecoration(
                    color: item.isRead
                        ? Colors.white.withValues(alpha: 0.06)
                        : AppTheme.primary.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Icon(
                    item.isRead
                        ? Icons.mark_email_read_outlined
                        : Icons.notifications_active,
                    color:
                        item.isRead ? AppTheme.textSecondary : AppTheme.primary,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              item.conversationTitle,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            _gioPhut(item.createdAt),
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        item.parsedRoute,
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        item.rawMessage,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          if (item.price != null)
                            _ChipThongTin(noiDung: 'Giá ${item.price}'),
                          if (item.phone != null)
                            _ChipThongTin(noiDung: item.phone!),
                          _ChipThongTin(
                              noiDung: item.isRead ? 'Đã đọc' : 'Mới'),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _gioPhut(DateTime value) {
    final gio = value.hour.toString().padLeft(2, '0');
    final phut = value.minute.toString().padLeft(2, '0');
    return '$gio:$phut';
  }
}

class _ChipThongTin extends StatelessWidget {
  const _ChipThongTin({
    required this.noiDung,
  });

  final String noiDung;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        noiDung,
        style: const TextStyle(
          color: AppTheme.textSecondary,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _ChiTietThongBaoCard extends StatelessWidget {
  const _ChiTietThongBaoCard({
    required this.item,
  });

  final TripNotification? item;

  @override
  Widget build(BuildContext context) {
    if (item == null) {
      return const Card(
        child: Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Text(
              'Chọn một thông báo để xem nội dung chi tiết, giá và số điện thoại đã tách.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppTheme.textSecondary),
            ),
          ),
        ),
      );
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              item!.parsedRoute,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              item!.conversationTitle,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 18),
            _DongChiTiet(
                nhan: 'Thời gian', giaTri: _thoiGianDayDu(item!.createdAt)),
            const SizedBox(height: 12),
            _DongChiTiet(nhan: 'Giá', giaTri: item!.price ?? 'Chưa có'),
            const SizedBox(height: 12),
            _DongChiTiet(
              nhan: 'Số điện thoại',
              giaTri: item!.phone ?? 'Chưa có',
            ),
            const SizedBox(height: 12),
            _DongChiTiet(
              nhan: 'Trạng thái',
              giaTri: item!.isRead ? 'Đã đọc' : 'Chưa đọc',
            ),
            const SizedBox(height: 20),
            Text(
              'Tin nhắn gốc',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.04),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                item!.rawMessage,
                style: Theme.of(context).textTheme.bodyLarge,
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _thoiGianDayDu(DateTime value) {
    final ngay = value.day.toString().padLeft(2, '0');
    final thang = value.month.toString().padLeft(2, '0');
    final nam = value.year.toString();
    final gio = value.hour.toString().padLeft(2, '0');
    final phut = value.minute.toString().padLeft(2, '0');
    return '$gio:$phut - $ngay/$thang/$nam';
  }
}

class _ChiTietThongBaoPage extends StatelessWidget {
  const _ChiTietThongBaoPage({
    required this.item,
  });

  final TripNotification item;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Chi tiết thông báo')),
      body: AppScrollableContent(
        maxWidth: 760,
        child: _ChiTietThongBaoCard(item: item),
      ),
    );
  }
}

class _DongChiTiet extends StatelessWidget {
  const _DongChiTiet({
    required this.nhan,
    required this.giaTri,
  });

  final String nhan;
  final String giaTri;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 110,
          child: Text(
            nhan,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
        Expanded(
          child: Text(
            giaTri,
            style: Theme.of(context).textTheme.bodyLarge,
          ),
        ),
      ],
    );
  }
}
