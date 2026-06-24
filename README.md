# Canh Me — Flutter iOS rebuild

Bản dựng lại luồng chính của Zauto Pro 1.0.5 từ gói XAPK trong `apk-old-app/`, ưu tiên chạy và sửa lỗi trên iOS trước.

## Chạy bản iOS

```bash
flutter pub get
flutter test
flutter run -d <ios-simulator-id>
```

Tại màn hình đăng nhập, chọn **Xem bản chạy thử trên iOS** để kiểm tra toàn bộ UI mà không cần tài khoản backend.

Backend mặc định lấy từ APK cũ:

```text
https://api.zauto.click/v2
```

Có thể đổi khi build:

```bash
flutter run --dart-define=API_BASE_URL=https://example.com/v2
```

## Phạm vi bản đầu

- Đăng nhập/đăng ký qua backend cũ.
- Dashboard 4 tab: Canh me, Chat, Lịch sử, Tài khoản.
- Trạng thái kết nối Zalo, bộ lọc từ khóa, tự động nhận và dữ liệu offline/demo.
- Tái sử dụng logo và font hợp lệ từ APK của chủ dự án.
- Không đóng gói lại API key log bị lộ trong APK cũ.
- Không trích xuất cookie/session Zalo ở bản iOS thử nghiệm.

Phân tích kỹ thuật và phần còn thiếu nằm ở [docs/APK_ANALYSIS.md](docs/APK_ANALYSIS.md).
