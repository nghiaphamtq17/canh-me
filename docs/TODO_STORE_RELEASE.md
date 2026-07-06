# TODO Store Release

Checklist giảm rủi ro reject khi đưa app lên App Store / Google Play.

- [ ] Thêm biến cấu hình `STORE_BUILD=true/false` để tách bản store và bản phân phối riêng.
- [ ] Khi `STORE_BUILD=true`, ẩn toàn bộ luồng thanh toán trong app: bảng giá, QR chuyển khoản, upload biên lai, nút mua/nâng cấp nhanh.
- [ ] Với tài khoản trial/hết hạn trên bản store, chỉ hiển thị hướng dẫn liên hệ hỗ trợ/kích hoạt tài khoản, không bán gói trực tiếp trong app.
- [ ] Thêm Privacy Policy URL và luồng xóa tài khoản/xóa dữ liệu cho user.
- [ ] Sửa quyền iOS: xóa `NSLocationWhenInUseUsageDescription` nếu không dùng, thêm `NSPhotoLibraryUsageDescription` cho chọn ảnh biên lai.
- [ ] Build bản store riêng để submit App Store / Google Play.
