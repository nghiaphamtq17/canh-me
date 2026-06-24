import 'package:flutter/material.dart';

import '../../core/app_controller.dart';
import '../../core/theme.dart';
import '../../data/models.dart';
import '../zalo/zalo_connect_page.dart';

class HomePage extends StatelessWidget {
  const HomePage({super.key, required this.controller});

  final AppController controller;

  static const notices = [
    TripNotice(
      title: 'Cầu Giấy → Nội Bài',
      subtitle: 'Khách cần xe 7 chỗ lúc 18:30, thanh toán tiền mặt',
      time: '1 phút',
      isMatched: true,
    ),
    TripNotice(
      title: 'Hà Đông → Hải Phòng',
      subtitle: 'Đi ngay, 2 người, ít hành lý',
      time: '4 phút',
      isMatched: true,
    ),
    TripNotice(
      title: 'Ghép xe Bắc Ninh',
      subtitle: 'Đã nhận đủ khách',
      time: '8 phút',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) => Scaffold(
        appBar: AppBar(
          title: const Text(
            'Canh me',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
          actions: [
            IconButton(
              onPressed: () {},
              icon: const Icon(Icons.notifications_none),
            ),
            const SizedBox(width: 8),
          ],
        ),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _StatusCard(controller: controller),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _Metric(
                    label: 'Đã quét',
                    value: controller.watchEnabled ? '128' : '0',
                  ),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: _Metric(label: 'Trùng từ khóa', value: '12'),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: _Metric(label: 'Đã nhận', value: '3'),
                ),
              ],
            ),
            const SizedBox(height: 22),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Thông báo mới',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                TextButton(onPressed: () {}, child: const Text('Xem tất cả')),
              ],
            ),
            ...notices.map((notice) => _NoticeTile(notice: notice)),
          ],
        ),
      ),
    );
  }
}

class _StatusCard extends StatelessWidget {
  const _StatusCard({required this.controller});

  final AppController controller;

  @override
  Widget build(BuildContext context) {
    final connected = controller.zaloConnected;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          colors: [Color(0xFF1473E6), Color(0xFF28A6FF)],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: .18),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  connected ? Icons.link : Icons.link_off,
                  color: Colors.white,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      connected ? 'Zalo đã kết nối' : 'Chưa kết nối Zalo',
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 17,
                      ),
                    ),
                    Text(
                      connected
                          ? 'Dữ liệu đang được đồng bộ'
                          : 'Kết nối để nhận thông báo chuyến',
                      style: const TextStyle(color: Colors.white70),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          if (!connected)
            FilledButton.tonal(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => ZaloConnectPage(controller: controller),
                ),
              ),
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: brandBlue,
              ),
              child: const Text('Kết nối Zalo'),
            )
          else
            SwitchListTile(
              value: controller.watchEnabled,
              onChanged: controller.setWatchEnabled,
              contentPadding: EdgeInsets.zero,
              title: const Text(
                'Bật canh thông báo',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w600,
                ),
              ),
              subtitle: const Text(
                'Lọc tin nhắn theo từ khóa',
                style: TextStyle(color: Colors.white70),
              ),
            ),
        ],
      ),
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 8),
      child: Column(
        children: [
          Text(
            value,
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.black54, fontSize: 11),
          ),
        ],
      ),
    ),
  );
}

class _NoticeTile extends StatelessWidget {
  const _NoticeTile({required this.notice});
  final TripNotice notice;

  @override
  Widget build(BuildContext context) => Card(
    margin: const EdgeInsets.only(bottom: 10),
    child: ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      leading: CircleAvatar(
        backgroundColor: notice.isMatched
            ? const Color(0xFFE8F7EF)
            : const Color(0xFFF0F2F6),
        child: Icon(
          Icons.directions_car,
          color: notice.isMatched ? Colors.green : Colors.black45,
        ),
      ),
      title: Text(
        notice.title,
        style: const TextStyle(fontWeight: FontWeight.w600),
      ),
      subtitle: Text(
        notice.subtitle,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
      ),
      trailing: Text(
        notice.time,
        style: const TextStyle(fontSize: 11, color: Colors.black45),
      ),
    ),
  );
}
