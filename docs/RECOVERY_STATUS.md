# Trạng thái khôi phục Zauto Pro

Ngày kiểm thử: 2026-06-25.

## Nguồn đã dùng

- APK/XAPK cũ: `apk-old-app/Zauto+Pro_1.0.5_APKPure.xapk`.
- Source Flutter cũ tìm thấy trên máy: `/Users/cuzin/Documents/zauto-pro-v2/mobile`.
- App mới đang dựng tại: `/Users/cuzin/Documents/canh-me`.

## Luồng đã dựng lại

1. Auth Zauto
   - Login/register/verify OTP/profile qua API client trỏ về `https://api.zauto.click/v2`.
   - Có local mode để test iOS khi chưa có tài khoản/backend.
   - Session lưu access token, refresh token, profile, gói và hạn dùng.

2. Kết nối Zalo
   - Mở Zalo Web trong `flutter_inappwebview`.
   - Theo dõi QR, trạng thái scan/login và chuyển trang sang `chat.zalo.me`.
   - Khi vào chat page, app cập nhật trạng thái Zalo connected để Dashboard bật luồng canh me.
   - Inject script quan sát DOM, fetch và XHR để đồng bộ dữ liệu hội thoại/tin nhắn mà app nhìn thấy trong WebView.
   - Có command bridge từ tab Tin nhắn sang WebView đang giữ phiên: mở hội thoại, gửi text vào hội thoại, click nút nhận/đồng ý nếu nút đang hiển thị.
   - Có công tắc tự nhận tin khớp bộ lọc. Khi bật, app dùng chính WebView đang đăng nhập để click nút nhận/đồng ý và ghi log cục bộ.

3. Canh me và lọc tin
   - Bộ lọc include/exclude keywords.
   - Cửa sổ chặn tin trùng.
   - Parser tuyến, giá, số điện thoại, loại xe và thời gian.
   - Mẫu từ khóa lưu cục bộ để áp nhanh bộ lọc.
   - Chi tiết hội thoại có ô phản hồi nhanh qua Zalo Web và nút nhận/đồng ý thủ công.
   - Lịch sử tự nhận lưu tối đa 200 thao tác gần nhất, xem/xóa trong Cài đặt.

4. Notification
   - Local notification iOS/Android.
   - iOS request permission và dùng interruption level time sensitive.
   - Âm báo được copy từ APK cũ vào `assets/audio/`.

5. Branding/package
   - iOS display name: `Zauto Pro`.
   - iOS bundle id: `com.zerocorp.zauto`.
   - Android application id/namespace: `com.zerocorp.zauto`.
   - Android label: `Zauto Pro`.
   - Launcher icon/app logo lấy từ icon APK cũ.

## Đã kiểm thử

```bash
dart format lib test
dart analyze lib test
flutter test
PATH=/opt/homebrew/bin:$PATH flutter run -d 2F56AD09-67E7-49D6-A41D-A7E2C3027A90 --no-resident
flutter build apk --debug
```

Kết quả:

- `dart analyze lib test`: pass.
- `flutter test`: 3 tests pass.
- iOS simulator iPhone 16 Plus iOS 18.5: build/run pass.
- Android debug APK: build pass at `build/app/outputs/flutter-apk/app-debug.apk`.

Ảnh iOS mới nhất: `docs/ios-login.png`.

## Workaround môi trường macOS

Workspace nằm trong khu vực dễ gặp timeout/extended attributes khi Xcode hoặc Gradle đọc file generated. Đã dùng symlink cho cache build:

```text
build -> /private/tmp/canh_me_build
.dart_tool/flutter_build -> /private/tmp/canh_me_flutter_build
android/.gradle -> /private/tmp/canh_me_android_gradle
```

Nếu lỗi timeout quay lại, xóa cache tmp tương ứng rồi chạy lại build.

## Phần chưa thể copy nguyên xi nếu thiếu nguồn gốc

- `zca_qr_login` và `zca_dart` là private packages trong APK/source cũ, không có package public để import trực tiếp. Bản hiện tại khôi phục hành vi bằng WebView bridge thay thế.
- Contract backend login/license/template cần server source hoặc OpenAPI để khớp 100%. Parser response đã viết mềm để nhận nhiều dạng key, nhưng route thật cần tài khoản test để xác nhận.
- Firebase push/remote config cần cấu hình gốc của dự án Firebase.
- Các thao tác chat nâng cao như gửi/forward/undo/auto-accept theo API web không công khai cần xác nhận kỹ bằng tài khoản test trong WebView, vì endpoint phía Zalo có thể đổi.
- Gửi tin/nhận thủ công và tự nhận hiện đi qua DOM của Zalo Web đang mở. Forward/undo vẫn cần tài khoản test để map đúng control thật trên giao diện Zalo.
