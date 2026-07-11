# Zalo Mini App Config Checklist

Mục tiêu: Mini App hiển thị bảng giá, QR thanh toán, nhận biên lai và gửi về backend để admin kích hoạt gói.

## Đã scaffold trong repo

- `zalo-mini-app/`: Mini App React/ZMP.
- Màn chính tải `subscription-plans` và `payment-config` từ backend.
- User chọn gói, nhập số điện thoại, upload ảnh chuyển khoản.
- App gọi endpoint dự kiến: `POST /mini-app/payment-receipts`.

## Thiếu trong Zalo Mini App Console

1. `App ID`
   - Lấy từ Zalo Mini App Console sau khi tạo app.
   - Cần bổ sung vào quy trình build/deploy nếu ZMP CLI yêu cầu liên kết app.

2. Tên app, icon, splash/cover
   - Tên đề xuất: `Zalo Nhanh`.
   - Icon nên dùng logo vuông 512x512.
   - Mô tả ngắn: `Bảng giá và kích hoạt tài khoản Zalo Nhanh`.

3. Domain/backend allowlist
   - Thêm domain API production.
   - Hiện đang dùng tạm: `http://180.93.113.137`.
   - Nên đổi sang HTTPS domain thật trước khi public, ví dụ `https://api.<domain>`.

4. Quyền người dùng
   - Phase hiện tại không bắt buộc xin số điện thoại Zalo.
   - Nếu muốn auto map số điện thoại chính chủ, cần xin quyền `userPhonenumber` và tích hợp API lấy phone token.

5. Payment policy
   - Mini App hiện dùng QR chuyển khoản ngoài Zalo.
   - Cần kiểm tra chính sách Zalo trước khi public nếu mô tả app có thanh toán/kích hoạt dịch vụ.

6. OA/contact
   - Nếu có OA, bổ sung `contactZaloUrl` trong admin để user hỏi hỗ trợ sau khi chuyển khoản.

## Backend đã bổ sung

Backend hiện có:

```txt
POST /mini-app/payment-receipts
```

Payload đề xuất:

```json
{
  "phone": "+84901234567",
  "planId": "mongo_plan_id",
  "receiptImageDataUrl": "data:image/png;base64,..."
}
```

Route này:

- Validate số điện thoại.
- Tìm user theo `phone`.
- Tìm plan theo `planId`.
- Lưu receipt giống `PaymentReceiptsService.create`.
- Để admin duyệt receipt trong dashboard rồi kích hoạt gói.

Backend còn nên bổ sung:

- Rate limit theo IP/phone.
- Chống spam nhiều biên lai trùng trong thời gian ngắn.
- CORS/domain policy chặt hơn sau khi có domain thật.

## Thiếu để kích hoạt tự động

Nếu muốn tự động kích hoạt sau thanh toán, cần thêm một trong các luồng:

1. Webhook biến động số dư ngân hàng.
2. Provider QR/payment có callback.
3. Admin duyệt thủ công.

Khuyến nghị hiện tại: dùng admin duyệt thủ công trước, sau đó mới thêm webhook ngân hàng.

## Env cần chuẩn bị

Mini App:

```env
VITE_API_BASE_URL=https://api-domain-cua-ban
```

Backend nếu thêm Zalo phone auth sau này:

```env
ZALO_APP_ID=
ZALO_APP_SECRET=
ZALO_MINI_APP_ID=
```

Backend nếu thêm payment webhook sau này:

```env
PAYMENT_WEBHOOK_SECRET=
BANK_QR_ACCOUNT_NO=
BANK_QR_ACCOUNT_NAME=
```
