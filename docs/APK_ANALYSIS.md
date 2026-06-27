# Phân tích Zauto Pro 1.0.5

Nguồn phân tích: `apk-old-app/Zauto+Pro_1.0.5_APKPure.xapk`, package Android `com.zerocorp.zauto`, activity `com.jtd.zautopro.MainActivity`.

## Kết luận chính

App cũ đã được viết bằng Flutter, không phải native Android. Cấu trúc AOT còn để lộ tên module và cho phép khôi phục bản đồ luồng ở mức kiến trúc:

1. Splash và khởi tạo Firebase/Remote Config.
2. Đăng nhập hoặc đăng ký Zauto bằng số điện thoại.
3. Dashboard gồm Canh me, Chat, Lịch sử nhận và Tài khoản.
4. Kết nối Zalo bằng màn hình QR.
5. Cache hội thoại/tin nhắn cục bộ, chạy bộ lọc từ khóa và tự động nhận.
6. Push notification, license/tính năng trả phí, mẫu từ khóa và cài đặt.

## Kết nối dữ liệu Zalo của app cũ

APK chứa `flutter_inappwebview`, `zca_qr_login` và `zca_dart`. Luồng QR tải trang web Zalo, dùng JavaScript để:

- tìm QR trong DOM;
- theo dõi QR hết hạn/đã quét;
- phát hiện chuyển sang `chat.zalo.me`;
- kiểm tra cookie phiên;
- dựng credential để `ZaloClient` gọi các endpoint web chat và WebSocket.

Các chuỗi AOT cho thấy app gọi nhóm endpoint web không công khai cho login info, profile, bạn bè, group, message, forward, undo và upload ảnh. Đây không phải contract ổn định cho iOS và có thể thay đổi theo phía Zalo.

## Backend Zauto

Config production trong APK dùng `https://api.zauto.click`, API version `v2`, timeout 30 giây, retry 3 lần. Các route nhìn thấy gồm login, register, verify, refresh token, profile, change password, notification list/detail và keyword templates. Root domain vẫn phản hồi HTTPS tại thời điểm dựng lại.

Request đăng nhập bản mới dùng `login_name` và `password`, khớp model `LoginRequest` quan sát được. Vì APK không cung cấp OpenAPI schema và không có tài khoản thử, response parser chấp nhận cả snake_case lẫn camelCase.

## Khác biệt có chủ đích ở bản dựng hiện tại

- Không nhúng khóa log từ APK. Khóa cũ nên được rotate ở máy chủ.
- Không gửi cookie/token Zalo lên server riêng trong bản dựng lại.
- Lớp Zalo được giữ tách biệt bằng WebView bridge để dễ kiểm thử iOS trước.
- Đăng nhập backend thật và demo mode cùng tồn tại để không chặn quá trình chạy iOS.

## Điều kiện để bật dữ liệu Zalo thật

Cần chọn một trong hai contract rõ ràng:

1. Zalo OAuth/OA chính thức: cung cấp App ID, redirect URL và quyền API đã được Zalo duyệt.
2. Connector do backend của chủ dự án quản lý: cung cấp API schema/server source, để mobile không cầm cookie Zalo trực tiếp.

Nếu mục tiêu bắt buộc là đọc chat tài khoản cá nhân như APK cũ, cần xác nhận điều khoản nền tảng và chấp nhận rằng đây là tích hợp phụ thuộc API web không công khai; bản dựng hiện tại đã khôi phục hướng WebView/DOM/network bridge nhưng các hành động nâng cao vẫn cần tài khoản test để đối chiếu endpoint thật.
