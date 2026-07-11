# Zalo Nhanh Next.js PWA

Bản PWA dùng Next.js để kiểm thử giao diện mobile trên iOS và Android.

## Chạy local

```sh
cd /Users/cuzin/Desktop/canh-me/web-next
pnpm install
pnpm dev
```

Mở `http://localhost:5175`.

## Ghi chú

- Có chế độ xem giao diện thử khi chưa đăng nhập.
- Khi đăng nhập, app gọi backend qua `NEXT_PUBLIC_API_BASE_URL` trong UI cấu hình, mặc định là `https://canh-me.vercel.app`.
- QR liên kết Zalo được tạo bằng `zca-js` thật trong Next.js server route:
  - `POST /api/zalo/start`
  - `GET /api/zalo/status`
  - `POST /api/zalo/unlink`
- PWA không chạy trực tiếp `zca-js` trong browser. Phần `zca-js` chạy ở runtime Node.js của Next server.
- Realtime tin nhắn vẫn cần nối tiếp từ session server/native về web.
- Deploy lên HTTPS để kiểm thử cài app trên màn hình chính.
