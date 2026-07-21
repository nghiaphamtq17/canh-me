# Zalo Nhanh

Zalo Nhanh là hệ thống gồm mobile app, backend API, admin dashboard và bản web/PWA để người dùng quản lý tài khoản, liên kết Zalo, chọn nhóm cần theo dõi, nhận thông báo và nâng cấp gói sử dụng.

## Thành Phần Dự Án

| Thư mục | Vai trò |
| --- | --- |
| `backend` | NestJS API, MongoDB, admin dashboard, tài khoản, settings, nhóm Zalo, gói đăng ký, bảng giá, QR thanh toán và biên lai. |
| `rn-canh-me` | App React Native cho Android/iOS. Đây là app chính cho flow mobile. |
| `web-next` | Bản Next.js PWA giao diện mobile, dùng để kiểm thử flow web/PWA và một số flow Zalo qua server route. |
| `web-pwa` | Bản PWA tĩnh cũ cho iOS, phù hợp để test nhanh trên Safari/HTTPS. |
| `docs` | Tài liệu phụ, checklist release store và các ghi chú kỹ thuật. |
| `builds` | Nơi đặt file build thủ công nếu cần đóng gói/bàn giao. |

## Yêu Cầu Môi Trường

- Node.js từ 20 trở lên.
- `pnpm` cho `rn-canh-me` và `web-next`.
- `npm` cho `backend`.
- Docker Desktop nếu chạy MongoDB local bằng `docker compose`.
- Android Studio + Android SDK để build APK.
- Xcode + CocoaPods để build iOS.

## Chạy Backend

```bash
cd backend
cp .env.example .env
docker compose up -d
npm install
npm run start:dev
```

Backend mặc định chạy tại:

```txt
http://localhost:4000
```

Biến môi trường quan trọng trong `backend/.env`:

| Biến | Ý nghĩa |
| --- | --- |
| `PORT` | Cổng backend local. |
| `MONGODB_URI` | Chuỗi kết nối MongoDB. |
| `JWT_SECRET` | Secret ký JWT, bắt buộc đổi khi deploy. |
| `JWT_EXPIRES_IN` | Thời gian sống của token. |
| `ADMIN_USERNAME` | Tài khoản admin. |
| `ADMIN_PASSWORD` | Mật khẩu admin. |
| `ADMIN_SECRET` | Secret riêng cho admin. |

Admin dashboard nằm trên backend. Khi deploy backend, đăng nhập bằng tài khoản trong `.env` để quản lý bảng giá, gói, QR thanh toán, user và trạng thái nâng cấp.

## Chạy App React Native

```bash
cd rn-canh-me
pnpm install
pnpm start
```

Mở terminal khác:

```bash
pnpm android
```

Hoặc iOS:

```bash
cd ios
pod install
cd ..
pnpm ios
```

API của app được sinh bởi:

```bash
pnpm generate:api-config
```

Mặc định:

- Dev: app thử `http://localhost:4000` trước, sau đó fallback về release URL.
- Release: dùng `CANH_ME_API_BASE_URL`, nếu không có thì mặc định `https://canh-me.vercel.app`.

Ví dụ build release API riêng:

```bash
CANH_ME_API_BASE_URL=https://api.example.com pnpm generate:api-config
```

## Build Android

```bash
cd rn-canh-me/android
./gradlew assembleDebug
```

APK debug sẽ nằm tại:

```txt
rn-canh-me/android/app/build/outputs/apk/debug/app-debug.apk
```

Build release cần cấu hình signing key riêng trong Android Gradle trước khi phát hành thật.

## Build iOS

```bash
cd rn-canh-me/ios
pod install
open CanhMeRN.xcworkspace
```

Sau đó build/run bằng Xcode.

Lưu ý hiện tại: app có dependency `nodejs-mobile-react-native`. Nếu `pod install` báo lỗi `NodeMobile.xcframework` liên quan static/dynamic framework, cần xử lý dependency này riêng trước khi build iOS ổn định.

## Chạy Next.js PWA

```bash
cd web-next
pnpm install
pnpm dev
```

Mở:

```txt
http://localhost:5175
```

Ghi chú:

- UI được thiết kế theo hướng mobile/PWA.
- `zca-js` không chạy trực tiếp trong browser; phần này chạy trong Next.js server route.
- Cần HTTPS khi muốn test cài PWA lên màn hình chính trên iOS/Android thật.

## Chạy Web PWA Cũ

```bash
cd web-pwa
python3 -m http.server 5174
```

Mở:

```txt
http://localhost:5174
```

Bản này phù hợp để test nhanh PWA tĩnh. Không thay thế được app native nếu cần lắng nghe thông báo hệ thống hoặc chạy logic native.

## Flow Chính

1. User đăng ký/đăng nhập bằng số điện thoại và mật khẩu.
2. App lấy settings và thông tin gói hiện tại từ backend.
3. User liên kết Zalo trong app/web.
4. App đồng bộ danh sách nhóm Zalo về backend.
5. User chọn nhóm cần theo dõi.
6. App lắng nghe thông báo/tin nhắn theo flow mobile.
7. User nâng cấp gói nếu cần thêm quyền/lượt sử dụng.
8. Admin quản lý gói, user, bảng giá, QR thanh toán và trạng thái nâng cấp.

## Thanh Toán Và Gói Đăng Ký

Trạng thái trên nhánh `main`:

- Flow thanh toán chính vẫn là QR chuyển khoản dùng chung.
- Admin quản lý QR thanh toán và bảng giá.
- User chọn gói, xem QR, chuyển khoản kèm thông tin gói và số điện thoại.
- Flow IAP cho App Store/Google Play đang được tách riêng ở nhánh `codex/iap-ios-android`.

Khi đưa lên App Store/Google Play, cần quyết định rõ:

- Nếu bán gói/dịch vụ số trong app, nên dùng IAP.
- Nếu không dùng IAP, bản store nên ẩn luồng mua gói/thanh toán trong app và chỉ để hướng dẫn liên hệ hỗ trợ.
- Không để QR chuyển khoản trong bản submit App Store nếu đây là gói/dịch vụ số, vì rất dễ bị reject.

## Kiểm Thử Nhanh

Backend:

```bash
cd backend
npm run build
npm run typecheck
```

Mobile:

```bash
cd rn-canh-me
pnpm exec tsc --noEmit
cd android && ./gradlew assembleDebug
```

Web Next:

```bash
cd web-next
pnpm build
```

## Lưu Ý Vận Hành

- Đổi toàn bộ secret trong `.env` trước khi deploy.
- Không commit `.env`, signing key, token, file account riêng hoặc QR nhạy cảm nếu không chủ đích.
- MongoDB cần backup định kỳ vì chứa thông tin user, gói, settings và nhóm liên kết.
- Khi user đổi tài khoản Zalo liên kết, chỉ clear danh sách nhóm liên kết; giữ settings người dùng nếu logic sản phẩm yêu cầu.
- Trial không có hạn dùng, nhưng bị giới hạn quyền lắng nghe thông báo theo logic hiện tại.
- Khi hết hạn gói đăng ký, server cần tự động đưa user về trial.
- Mọi thay đổi liên quan flow mobile nên kiểm tra cả Android và iOS.
- PWA iOS không có quyền lắng nghe thông báo hệ thống như app native.
- Google Play và App Store đều có review policy; App Store thường chặt hơn với thanh toán ngoài/IAP.

## Những Thay Đổi Đã Làm Gần Đây

- Web Next đã tách rõ trang public/home, trang `/login` và các route app sau đăng nhập để tránh ảnh hưởng SEO của trang chủ.
- Trang `/login` vẫn tự chuyển vào app nếu user đã đăng nhập, nhưng trang chủ public không còn tự redirect user đã login.
- Đã bỏ service worker/cơ chế cache PWA cũ gây giữ UI cũ trên browser sau deploy.
- Đã bổ sung cơ chế lưu `handledMessageIds` trên web để tin nhắn đã chấp nhận/bỏ qua không hiện lại sau khi reload.
- Tab tin nhắn/hội thoại trên web được chỉnh theo hướng giữ dữ liệu trong phiên, chỉ tải lại khi reload toàn bộ web.
- Khi trả lời tin nhắn Zalo, web ưu tiên mở luồng hội thoại trực tiếp thay vì modal riêng.
- Android đã được đồng bộ logic mới với web: lưu tin nhắn đã xử lý, phân biệt hội thoại nhóm/user và reply đúng loại cuộc trò chuyện.
- UI web đã được chỉnh để giảm padding/radius ở phần tin nhắn, giữ phần filter/tìm kiếm luôn hiển thị và cải thiện trải nghiệm mobile.
- Web đã chặn tự zoom khi focus input trên mobile bằng viewport scale và font input tối thiểu 16px.
- Landing page đã thêm khu vực video hướng dẫn cài đặt lối tắt iOS từ `web-next/public/video/tutorial.mp4`; ô video Android đang để trống để bổ sung sau.
- Thương hiệu trên web/app được chuẩn hóa theo tên `Zalo Nhanh`; các nút CTA được đổi sang tiếng Việt như `Dùng thử`.
- Đã thêm thông tin liên hệ fanpage và số điện thoại/Zalo vào web.
- Đã rà soát định hướng thanh toán App Store/Google Play: nếu bán gói số trong app store build thì cần dùng IAP, backend cần xác minh giao dịch và đồng bộ quyền gói.

## TODO

- [ ] Hoàn thiện quyết định phát hành: store build, private APK/TestFlight hay PWA.
- [ ] Nếu submit App Store/Google Play, tách flag `STORE_BUILD` để ẩn luồng thanh toán ngoài trong app.
- [ ] Hoàn thiện IAP trên nhánh `codex/iap-ios-android`: tạo product trên App Store Connect/Google Play Console, server verify Apple/Google thật, test sandbox.
- [ ] Xử lý lỗi iOS `nodejs-mobile-react-native`/`NodeMobile.xcframework` để `pod install` và Xcode build ổn định.
- [ ] Bổ sung Privacy Policy, Terms, và luồng xóa tài khoản/xóa dữ liệu.
- [ ] Bổ sung job server tự động downgrade user về trial khi gói hết hạn.
- [ ] Hoàn thiện admin dashboard: phân màn hình rõ ràng, loading theo từng khu vực, mobile responsive.
- [ ] Kiểm tra lại tất cả label/từ ngắn trong UI, thay text dài bằng icon + info tooltip khi cần.
- [ ] Viết test backend cho auth, settings, subscription plans, usage, payment receipts.
- [ ] Viết checklist build release Android/iOS có signing, version, changelog và smoke test.
- [ ] Ghi rõ chính sách dữ liệu Zalo/Facebook nếu sau này có tích hợp thêm, tránh thu thập/tự động hóa trái policy.

## Tài Liệu Liên Quan

- `backend/README.md`
- `rn-canh-me/README.md`
- `web-next/README.md`
- `web-pwa/README.md`
- `docs/TODO_STORE_RELEASE.md`
