# Zalo Nhanh Zalo Mini App

Mini App này dùng để hiển thị bảng giá, QR thanh toán và gửi biên lai kích hoạt gói.

## Chạy local

```sh
cd zalo-mini-app
npm install
npm run dev
```

## Biến môi trường

Tạo file `.env` khi chạy local/build:

```env
VITE_API_BASE_URL=http://180.93.113.137
```

## Endpoint đang dùng

- `GET /subscription-plans`: lấy danh sách gói đang bật.
- `GET /payment-config`: lấy QR/link Zalo thanh toán.
- `POST /mini-app/payment-receipts`: gửi biên lai theo số điện thoại.

Xem checklist cấu hình trong `docs/ZALO_MINI_APP_CONFIG.md` trước khi tạo app trên Zalo Mini App Console.
