import 'package:flutter/material.dart';

import '../../core/app_controller.dart';

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key, required this.controller});

  final AppController controller;

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final phone = TextEditingController();
  final password = TextEditingController();
  final confirm = TextEditingController();
  bool loading = false;
  String? message;

  @override
  void dispose() {
    phone.dispose();
    password.dispose();
    confirm.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (password.text.length < 6 || password.text != confirm.text) {
      setState(() => message = 'Mật khẩu phải từ 6 ký tự và trùng khớp.');
      return;
    }
    setState(() {
      loading = true;
      message = null;
    });
    try {
      await widget.controller.api.register(
        phone: phone.text.trim(),
        password: password.text,
      );
      if (mounted) {
        setState(() => message = 'Đã gửi đăng ký. Vui lòng xác thực OTP.');
      }
    } catch (e) {
      if (mounted) setState(() => message = e.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Đăng ký')),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          TextField(
            controller: phone,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Số điện thoại'),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: password,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Mật khẩu'),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: confirm,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Xác nhận mật khẩu'),
          ),
          if (message != null) ...[const SizedBox(height: 12), Text(message!)],
          const SizedBox(height: 20),
          FilledButton(
            onPressed: loading ? null : submit,
            child: Text(loading ? 'Đang gửi…' : 'Tiếp tục'),
          ),
        ],
      ),
    );
  }
}
