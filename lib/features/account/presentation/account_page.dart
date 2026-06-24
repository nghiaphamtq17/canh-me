import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/adaptive_layout.dart';
import '../../../app/theme.dart';
import '../../messages/application/conversations_controller.dart';
import '../../messages/application/conversation_messages_controller.dart';
import '../../notifications/application/notifications_controller.dart';
import '../../auth/application/auth_controller.dart';
import '../application/account_controller.dart';
import '../models/user_account.dart';

class AccountPage extends ConsumerWidget {
  const AccountPage({super.key});

  static final UserAccount _taiKhoanMau = UserAccount(
    id: 'u1',
    name: 'Nguyễn Văn An',
    phone: '0901 234 567',
    avatarUrl: '',
    planName: 'Pro năm',
    expiredAt: DateTime(2027, 6, 30),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(accountControllerProvider);
    final taiKhoan = UserAccount(
      id: session.userId ?? _taiKhoanMau.id,
      name: session.displayName ?? _taiKhoanMau.name,
      phone: session.phone ?? _taiKhoanMau.phone,
      avatarUrl: session.zaloAvatarUrl ?? '',
      planName: session.planName ?? _taiKhoanMau.planName,
      expiredAt: session.expiredAt ?? _taiKhoanMau.expiredAt,
    );
    final isWide = AppAdaptiveLayout.isWide(context);

    Future<void> resetLienKetTaiKhoan() async {
      await ref
          .read(accountControllerProvider.notifier)
          .updateZaloConnection(connected: false);
      await ref.read(notificationsControllerProvider.notifier).clearAll();
      await ref.read(conversationsControllerProvider.notifier).clearAll();
      await ref
          .read(conversationMessagesControllerProvider.notifier)
          .clearAll();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Đã reset liên kết tài khoản'),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Tài khoản')),
      body: AppScrollableContent(
        child: isWide
            ? Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    flex: 5,
                    child: _ThongTinNguoiDung(
                      taiKhoan: taiKhoan,
                      daLienKet: session.isZaloConnected,
                    ),
                  ),
                  const SizedBox(width: 20),
                  Expanded(
                    flex: 7,
                    child: Column(
                      children: [
                        _ThongTinThanhVien(taiKhoan: taiKhoan),
                        const SizedBox(height: 16),
                        _HoSoLocalCard(localUserKey: session.localUserKey),
                        const SizedBox(height: 16),
                        const _DanhSachChucNang(),
                        const SizedBox(height: 16),
                        if (session.isZaloConnected) ...[
                          OutlinedButton.icon(
                            onPressed: resetLienKetTaiKhoan,
                            icon: const Icon(Icons.link_off_rounded),
                            label: const Text('Reset liên kết tài khoản'),
                          ),
                          const SizedBox(height: 12),
                        ],
                        FilledButton(
                          onPressed: () {
                            ref.read(authControllerProvider).logout();
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Đã đăng xuất')),
                            );
                          },
                          child: const Text('Đăng xuất'),
                        ),
                      ],
                    ),
                  ),
                ],
              )
            : Column(
                children: [
                  _ThongTinNguoiDung(
                    taiKhoan: taiKhoan,
                    daLienKet: session.isZaloConnected,
                  ),
                  const SizedBox(height: 16),
                  _ThongTinThanhVien(taiKhoan: taiKhoan),
                  const SizedBox(height: 16),
                  _HoSoLocalCard(localUserKey: session.localUserKey),
                  const SizedBox(height: 16),
                  const _DanhSachChucNang(),
                  const SizedBox(height: 16),
                  if (session.isZaloConnected) ...[
                    OutlinedButton.icon(
                      onPressed: resetLienKetTaiKhoan,
                      icon: const Icon(Icons.link_off_rounded),
                      label: const Text('Reset liên kết tài khoản'),
                    ),
                    const SizedBox(height: 12),
                  ],
                  FilledButton(
                    onPressed: () {
                      ref.read(authControllerProvider).logout();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Đã đăng xuất')),
                      );
                    },
                    child: const Text('Đăng xuất'),
                  ),
                ],
              ),
      ),
    );
  }
}

class _HoSoLocalCard extends ConsumerWidget {
  const _HoSoLocalCard({
    required this.localUserKey,
  });

  final String localUserKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Hồ sơ dữ liệu local',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              'Mọi tin nhắn, hội thoại, thông báo và cài đặt đang lưu riêng cho hồ sơ này.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 14),
            _DongThongTin(nhan: 'Mã hồ sơ', giaTri: localUserKey),
            const SizedBox(height: 16),
            OutlinedButton.icon(
              onPressed: () => _doiHoSoLocal(context, ref, localUserKey),
              icon: const Icon(Icons.switch_account_rounded),
              label: const Text('Đổi hồ sơ local'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _doiHoSoLocal(
    BuildContext context,
    WidgetRef ref,
    String currentKey,
  ) async {
    final controller = TextEditingController(text: currentKey);

    try {
      final nextKey = await showDialog<String>(
        context: context,
        builder: (context) {
          return AlertDialog(
            title: const Text('Đổi hồ sơ local'),
            content: TextField(
              controller: controller,
              autofocus: true,
              decoration: const InputDecoration(
                labelText: 'Mã hồ sơ',
                hintText: 'Ví dụ: 0901234567 hoặc zalo-user-id',
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Hủy'),
              ),
              FilledButton(
                onPressed: () =>
                    Navigator.of(context).pop(controller.text.trim()),
                child: const Text('Lưu'),
              ),
            ],
          );
        },
      );

      if (nextKey == null || nextKey.isEmpty || nextKey == currentKey) return;

      await ref.read(accountControllerProvider.notifier).switchLocalUser(
            nextKey,
          );
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Đã chuyển sang hồ sơ $nextKey')),
      );
    } finally {
      controller.dispose();
    }
  }
}

class _ThongTinNguoiDung extends StatelessWidget {
  const _ThongTinNguoiDung({
    required this.taiKhoan,
    required this.daLienKet,
  });

  final UserAccount taiKhoan;
  final bool daLienKet;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            _AvatarNguoiDung(ten: taiKhoan.name),
            const SizedBox(height: 16),
            Text(
              taiKhoan.name,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 6),
            Text(
              'SĐT: ${taiKhoan.phone}',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: daLienKet
                    ? AppTheme.primary.withValues(alpha: 0.14)
                    : AppTheme.warning.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                daLienKet ? 'Đã liên kết tài khoản' : 'Chưa liên kết tài khoản',
                style: TextStyle(
                  color: daLienKet ? AppTheme.textPrimary : AppTheme.warning,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ThongTinThanhVien extends StatelessWidget {
  const _ThongTinThanhVien({
    required this.taiKhoan,
  });

  final UserAccount taiKhoan;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Thông tin thành viên',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 16),
            _DongThongTin(nhan: 'Hiện tại', giaTri: taiKhoan.planName),
            const SizedBox(height: 12),
            _DongThongTin(
              nhan: 'Ngày hết hạn',
              giaTri: _dinhDangNgay(taiKhoan.expiredAt),
            ),
          ],
        ),
      ),
    );
  }

  String _dinhDangNgay(DateTime value) {
    final ngay = value.day.toString().padLeft(2, '0');
    final thang = value.month.toString().padLeft(2, '0');
    final nam = value.year.toString();
    return '$ngay/$thang/$nam';
  }
}

class _DanhSachChucNang extends StatelessWidget {
  const _DanhSachChucNang();

  @override
  Widget build(BuildContext context) {
    return const Card(
      child: Column(
        children: [
          _MucChucNang(
            bieuTuong: Icons.lock_reset_rounded,
            tieuDe: 'Đổi mật khẩu',
          ),
          _VienChia(),
          _MucChucNang(
            bieuTuong: Icons.home_outlined,
            tieuDe: 'Trang chủ',
          ),
          _VienChia(),
          _MucChucNang(
            bieuTuong: Icons.menu_book_outlined,
            tieuDe: 'Hướng dẫn sử dụng',
          ),
          _VienChia(),
          _MucChucNang(
            bieuTuong: Icons.support_agent_outlined,
            tieuDe: 'Hỗ trợ',
          ),
        ],
      ),
    );
  }
}

class _MucChucNang extends StatelessWidget {
  const _MucChucNang({
    required this.bieuTuong,
    required this.tieuDe,
  });

  final IconData bieuTuong;
  final String tieuDe;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      leading: Container(
        width: 42,
        height: 42,
        decoration: BoxDecoration(
          color: AppTheme.primary.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Icon(
          bieuTuong,
          color: AppTheme.primary,
        ),
      ),
      title: Text(
        tieuDe,
        style: Theme.of(context).textTheme.titleMedium,
      ),
      trailing: const Icon(
        Icons.chevron_right_rounded,
        color: AppTheme.textSecondary,
      ),
      onTap: () {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
              content:
                  Text('Chức năng "$tieuDe" sẽ được nối ở bước tiếp theo')),
        );
      },
    );
  }
}

class _VienChia extends StatelessWidget {
  const _VienChia();

  @override
  Widget build(BuildContext context) {
    return Divider(
      height: 1,
      color: Colors.white.withValues(alpha: 0.06),
      indent: 16,
      endIndent: 16,
    );
  }
}

class _DongThongTin extends StatelessWidget {
  const _DongThongTin({
    required this.nhan,
    required this.giaTri,
  });

  final String nhan;
  final String giaTri;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            nhan,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
        Text(
          giaTri,
          style: const TextStyle(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _AvatarNguoiDung extends StatelessWidget {
  const _AvatarNguoiDung({
    required this.ten,
  });

  final String ten;

  @override
  Widget build(BuildContext context) {
    final kyTu = ten.trim().isNotEmpty ? ten.trim()[0].toUpperCase() : 'U';

    return Container(
      width: 82,
      height: 82,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            AppTheme.primary.withValues(alpha: 0.95),
            const Color(0xFF42A5F5),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(28),
      ),
      alignment: Alignment.center,
      child: Text(
        kyTu,
        style: const TextStyle(
          color: AppTheme.textPrimary,
          fontSize: 34,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
