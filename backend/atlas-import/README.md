# MongoDB Atlas import data

Các file này dùng để seed MongoDB Atlas cho backend ZCanh.

Tài khoản mẫu:

- SĐT: `0824144695`
- Mật khẩu: `abc123456`
- Gói: `active`
- Hạn: `2026-07-28`

## Import bằng mongoimport

Thay `<ATLAS_URI>` bằng connection string Atlas của bạn, ví dụ:

```txt
mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/canh-me
```

Chạy từ thư mục `backend`:

```bash
mongoimport --uri "<ATLAS_URI>" --collection users --file atlas-import/users.json --jsonArray --mode upsert --upsertFields _id
mongoimport --uri "<ATLAS_URI>" --collection usersettings --file atlas-import/usersettings.json --jsonArray --mode upsert --upsertFields userId
mongoimport --uri "<ATLAS_URI>" --collection zalogroups --file atlas-import/zalogroups.json --jsonArray
```

## Vercel env cần trỏ về Atlas

```env
MONGODB_URI=<ATLAS_URI>
JWT_SECRET=change-this-to-a-long-secret
JWT_EXPIRES_IN=30d
ADMIN_USERNAME=admin123
ADMIN_PASSWORD=admin123
ADMIN_SECRET=change-this-admin-secret
```

Admin dashboard không lưu admin trong MongoDB; admin lấy từ biến môi trường.
