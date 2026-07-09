# Quản lý SEO và bài viết cho web-next

Nguồn dữ liệu bài viết nằm tại:

```txt
web-next/lib/posts.ts
```

Mỗi bài viết cần có:

- `slug`: URL ngắn, không dấu, ví dụ `canh-tin-dat-xe-zalo-khong-bo-lo-cuoc`.
- `title`: tiêu đề chứa từ khóa chính, tự nhiên, không nhồi từ khóa.
- `description`: mô tả 140-160 ký tự, nói rõ lợi ích của bài.
- `publishedAt` và `updatedAt`: ngày ISO `YYYY-MM-DD`.
- `readingMinutes`: thời gian đọc.
- `keywords`: 3-6 cụm từ khóa liên quan.
- `sections`: các heading H2 và đoạn nội dung.

Khi thêm bài mới:

1. Thêm object mới vào `blogPosts`.
2. Chạy `corepack pnpm exec tsc --noEmit` trong `web-next`.
3. Kiểm tra `/bai-viet`, `/bai-viet/<slug>`, `/sitemap.xml`.
4. Push lên `main` để CI/CD deploy.

Các route đã tự động dùng dữ liệu bài viết:

- `/bai-viet`: danh sách bài viết.
- `/bai-viet/<slug>`: chi tiết bài viết.
- `/sitemap.xml`: tự thêm URL bài viết.

Checklist SEO cho từng bài:

- Một H1 duy nhất, trùng với ý định tìm kiếm chính.
- Mỗi bài có ít nhất 2-3 H2.
- Nội dung trả lời đúng vấn đề thật của tài xế/dịch vụ xe.
- Có liên kết nội bộ từ Home Page hoặc danh sách bài viết.
- Không dùng claim chưa có trong sản phẩm như AI tự động nếu app chưa hỗ trợ thật.
