import 'package:flutter/foundation.dart';

import '../data/api_client.dart';
import '../data/models.dart';

class AppController extends ChangeNotifier {
  AppController(this.api);

  final ApiClient api;
  AuthSession? session;
  bool demoMode = false;
  bool zaloConnected = false;
  bool watchEnabled = true;
  bool autoAccept = false;
  List<String> receiveKeywords = ['sân bay', 'nội bài', 'đi tỉnh'];
  List<String> rejectKeywords = ['ghép', 'đã nhận'];

  bool get isAuthenticated => session != null || demoMode;
  AppUser get currentUser =>
      session?.user ??
      const AppUser(
        id: 'demo',
        phone: '09•• ••• •••',
        name: 'Tài khoản dùng thử',
      );

  Future<void> login(String phone, String password) async {
    session = await api.login(phone, password);
    demoMode = false;
    notifyListeners();
  }

  void enterDemo() {
    demoMode = true;
    notifyListeners();
  }

  void logout() {
    session = null;
    demoMode = false;
    zaloConnected = false;
    notifyListeners();
  }

  void setZaloConnected(bool value) {
    zaloConnected = value;
    notifyListeners();
  }

  void setWatchEnabled(bool value) {
    watchEnabled = value;
    notifyListeners();
  }

  void setAutoAccept(bool value) {
    autoAccept = value;
    notifyListeners();
  }
}
