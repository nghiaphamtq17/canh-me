# Canh Me Next.js PWA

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
- PWA không chạy trực tiếp `zca-js` trên iOS/Android browser. Realtime cần server hoặc native app gửi dữ liệu về web.
- Deploy lên HTTPS để kiểm thử cài app trên màn hình chính.
