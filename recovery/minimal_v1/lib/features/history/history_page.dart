import 'package:flutter/material.dart';

class HistoryPage extends StatelessWidget {
  const HistoryPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Lịch sử nhận',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          _HistoryItem(
            title: 'Cầu Giấy → Nội Bài',
            source: 'Hội xe ghép Hà Nội',
            time: 'Hôm nay, 17:43',
            success: true,
          ),
          _HistoryItem(
            title: 'Hà Đông → Hải Phòng',
            source: 'Xe tiện chuyến miền Bắc',
            time: 'Hôm nay, 16:10',
            success: true,
          ),
          _HistoryItem(
            title: 'Thanh Xuân → Bắc Ninh',
            source: 'Đội xe miền Bắc',
            time: 'Hôm qua, 21:04',
            success: false,
          ),
        ],
      ),
    );
  }
}

class _HistoryItem extends StatelessWidget {
  const _HistoryItem({
    required this.title,
    required this.source,
    required this.time,
    required this.success,
  });
  final String title;
  final String source;
  final String time;
  final bool success;

  @override
  Widget build(BuildContext context) => Card(
    margin: const EdgeInsets.only(bottom: 12),
    child: ListTile(
      contentPadding: const EdgeInsets.all(14),
      leading: CircleAvatar(
        backgroundColor: success
            ? const Color(0xFFE8F7EF)
            : const Color(0xFFFFEEEE),
        child: Icon(
          success ? Icons.check : Icons.close,
          color: success ? Colors.green : Colors.red,
        ),
      ),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text('$source\n$time'),
      isThreeLine: true,
    ),
  );
}
