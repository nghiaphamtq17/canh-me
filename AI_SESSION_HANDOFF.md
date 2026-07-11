# Ghi chú bàn giao cho phiên AI tiếp theo

## Mục tiêu sản phẩm

Zalo Nhanh là ứng dụng web/PWA và mobile cho tài xế, dịch vụ xe hoặc đội xe. Ứng dụng giúp liên kết Zalo bằng QR, đồng bộ nhóm Zalo, chọn nhóm cần canh, lọc tin đặt xe theo từ khóa, thông báo nhanh, xác nhận bằng mẫu trả lời và lưu lịch sử cuốc đã nhận.

Tất cả giao diện người dùng phải dùng tiếng Việt. Các thuật ngữ kỹ thuật có thể giữ nguyên nếu là chuẩn quen thuộc như QR hoặc PWA, nhưng tránh các chữ hiển thị kiểu Trial, Pro, User, Admin, Support, Shortcut, Driver Portal.

## Phong cách thương hiệu

- Tên hiển thị: Zalo Nhanh.
- Tinh thần: nhanh, thực dụng, đáng tin, dễ dùng cho tài xế/dịch vụ xe.
- Màu chính: xanh dương mạnh, xanh cyan và xanh lá làm điểm nhấn.
- Logo hiện tại: nền xanh đặc, monogram ZN trắng lớn, có chấm thông báo xanh lá và vệt tốc độ nhỏ.
- Tránh logo/ảnh quá giống Zalo, tránh phong cách AI showcase rối, tránh chữ tiếng Anh trong giao diện.

## Việc đã làm trong phiên này

1. Kết nối Google Stitch trong in-app browser và dùng làm moodboard cho hướng logo.
2. Tạo và thay logo mới cho:
   - `web-next/public/brand/zalo-nhanh-mark.svg`
   - `web-next/public/brand/zalo-nhanh-logo.svg`
   - `web-next/public/icons/icon-180.png`
   - `web-next/public/icons/icon-512.png`
   - iOS app icons trong `rn-canh-me/ios/CanhMeRN/Images.xcassets/AppIcon.appiconset`
   - iOS launch logo trong `rn-canh-me/ios/CanhMeRN/Images.xcassets/LaunchLogo.imageset`
   - Android launcher icons trong `rn-canh-me/android/app/src/main/res/mipmap-*`
   - React Native splash logo trong `rn-canh-me/src/components/SplashScreen.tsx`
   - Mini app logo trong `zalo-mini-app/src/main.tsx` và `zalo-mini-app/src/styles.css`
3. Thêm ảnh minh họa cho trang chủ website:
   - `web-next/public/landing/dashboard-preview.svg`
   - `web-next/public/landing/link-zalo.svg`
   - `web-next/public/landing/filter-message.svg`
   - `web-next/public/landing/payment-activation.svg`
4. Thay ảnh hero website sang asset local.
5. Thêm section "Hình ảnh giới thiệu luồng sử dụng".
6. Thêm section "Video hướng dẫn" để trống, có ghi chú để chủ dự án tự thêm video sau.
7. Việt hóa các phần người dùng nhìn thấy trên web/PWA, React Native app và Zalo mini app.

## Commit đã push trong phiên này

- `a49ee2a` - Refresh Zalo Nhanh logo assets
- `5480dda` - Refine Zalo Nhanh logo from Stitch
- `f765c22` - Add landing visuals and video placeholder
- `ebdea58` - Simplify Zalo Nhanh logo direction
- `5f40eaf` - Vietnamese all user-facing app copy

## Kiểm tra đã chạy

- `pnpm exec tsc --noEmit` trong `web-next`: sạch.
- `git diff --check`: sạch trước commit Việt hóa.
- `pnpm build` trong `web-next` compile/typecheck/static generation qua, nhưng fail ở bước tạo symlink `.next/standalone` trên Windows với lỗi `EPERM`. Đây là lỗi môi trường Windows khi tạo symlink, không phải lỗi code.

## Lưu ý khi tiếp tục

- Nếu chỉnh text UI, giữ tiếng Việt hoàn toàn.
- Nếu chỉnh logo, ưu tiên icon đơn giản, rõ ở 24px/48px, không thêm quá nhiều chi tiết.
- Nếu thêm hình ảnh marketing, dùng tiếng Việt, tránh copy giao diện Zalo, tránh ảnh stock không đúng nghiệp vụ.
- Khi deploy web, push lên `main` để CI/CD chạy.
- Có thể cần kiểm tra lại CI/CD trên GitHub Actions sau mỗi lần push vì user thường hỏi UI trên VPS đã cập nhật chưa.
