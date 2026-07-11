# Zalo Nhanh Backend

NestJS + MongoDB API quản lý tài khoản cá nhân, settings và nhóm Zalo đã liên kết.

## Chạy local

```bash
cp .env.example .env
docker compose up -d
npm install
npm run start:dev
```

## Flow chính

1. User đăng ký bằng `phone`, `password`, `fullName`.
2. User đăng nhập lấy JWT.
3. Mobile gọi `GET /settings` để lấy settings.
4. Sau khi user bấm liên kết Zalo và app lấy lại danh sách nhóm thật từ Zalo, mobile gọi `POST /zalo-groups/sync`.
5. `GET /zalo-groups` chỉ trả nhóm đã được verify từ lần sync gần nhất.

## API

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `GET /settings`
- `PUT /settings`
- `GET /zalo-groups`
- `POST /zalo-groups/sync`
- `PATCH /zalo-groups/:zaloGroupId`
