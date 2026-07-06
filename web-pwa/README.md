# Canh Me PWA cho iOS

Đây là bản web PWA để người dùng iOS mở bằng Safari và thêm vào màn hình chính.

## Chạy thử local

```sh
cd /Users/cuzin/Desktop/canh-me/web-pwa
python3 -m http.server 5174
```

Mở `http://localhost:5174`.

## Deploy

Upload nguyên thư mục `web-pwa` lên hosting HTTPS bất kỳ. iOS chỉ cài PWA tốt khi web chạy qua HTTPS, trừ môi trường `localhost`.

API mặc định đang trỏ tới:

```txt
https://canh-me.vercel.app
```

Trong app có nút cấu hình API ở góc phải trên để đổi URL nếu cần.

## Giới hạn của PWA iOS

- Không chạy được `nodejs-mobile` hoặc `zca-js` trong nền như app native.
- Không có quyền Notification Listener của Android.
- Không tự động lắng nghe/canh thông báo hệ thống.
- Phù hợp cho tài khoản, bảng giá, QR thanh toán, upload ảnh xác nhận và hướng dẫn cài vào màn hình chính.
