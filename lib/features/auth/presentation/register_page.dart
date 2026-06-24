import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../application/auth_controller.dart';

class RegisterPage extends ConsumerStatefulWidget {
  const RegisterPage({super.key});

  @override
  ConsumerState<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends ConsumerState<RegisterPage> {
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _otp = TextEditingController();
  bool _waitingOtp = false;
  bool _loading = false;
  String? _message;

  @override
  void dispose() {
    _phone.dispose();
    _password.dispose();
    _confirm.dispose();
    _otp.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_waitingOtp &&
        (_password.text.length < 6 || _password.text != _confirm.text)) {
      setState(() => _message = 'Mật khẩu phải từ 6 ký tự và trùng khớp.');
      return;
    }
    setState(() {
      _loading = true;
      _message = null;
    });
    try {
      if (_waitingOtp) {
        await ref
            .read(authControllerProvider)
            .verifyOtp(_phone.text.trim(), _otp.text.trim());
        if (mounted) Navigator.of(context).pop();
      } else {
        await ref
            .read(authControllerProvider)
            .register(_phone.text.trim(), _password.text);
        if (mounted) setState(() => _waitingOtp = true);
      }
    } catch (error) {
      if (mounted) setState(() => _message = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(_waitingOtp ? 'Xác thực OTP' : 'Đăng ký')),
        body: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            TextField(
                controller: _phone,
                enabled: !_waitingOtp,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Số điện thoại')),
            const SizedBox(height: 14),
            if (_waitingOtp)
              TextField(
                  controller: _otp,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Mã OTP'))
            else ...[
              TextField(
                  controller: _password,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Mật khẩu')),
              const SizedBox(height: 14),
              TextField(
                  controller: _confirm,
                  obscureText: true,
                  decoration:
                      const InputDecoration(labelText: 'Xác nhận mật khẩu')),
            ],
            if (_message != null) ...[
              const SizedBox(height: 12),
              Text(_message!),
            ],
            const SizedBox(height: 20),
            FilledButton(
                onPressed: _loading ? null : _submit,
                child: Text(_loading ? 'Đang gửi…' : 'Tiếp tục')),
          ],
        ),
      );
}
