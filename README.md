# Canh me / Zauto Pro — RN + zca-js

Hướng hiện tại là React Native trong thư mục `rn-canh-me/`, chạy `zca-js` bằng `nodejs-mobile-react-native` ngay trong app mobile. Flutter rebuild cũ vẫn được giữ lại ở root để đối chiếu APK/UI, nhưng không còn là hướng chính cho QR/login/listen Zalo.

## Chạy bản React Native iOS

```bash
cd rn-canh-me
npm install
cd ios
HOME=/Users/cuzin/Documents/canh-me/rn-canh-me/.bundle-home bundle install
HOME=/Users/cuzin/Documents/canh-me/rn-canh-me/.bundle-home bundle exec pod install
cd ..
npx react-native run-ios --simulator "iPhone 16 Plus"
```

Lưu ý:

- `nodejs-assets/nodejs-project/main.js` là engine zca-js: tạo QR, nhận login success, lấy danh sách nhóm bằng `getAllGroups/getGroupInfo`, và bật listener tin nhắn.
- `nodejs-assets/BUILD_NATIVE_MODULES.txt = 0` vì `zca-js` không cần native module Node.
- `patches/nodejs-mobile-react-native+18.20.4.patch` sửa script iOS để không bắt Node 18 khi native modules đã tắt. Patch này tự áp dụng sau `npm install` qua `postinstall`.
- Máy hiện có warning Node version vì RN 0.86 không thích Node 23. App vẫn build/run được, nhưng môi trường sạch hơn nên dùng Node 22.13+ hoặc Node 24.3+.

## Kiểm tra nhanh

```bash
cd rn-canh-me
npm run lint -- --max-warnings=0
npx tsc --noEmit
```

## Luồng RN hiện tại

- Tab **Canh me** hiển thị card liên kết khi chưa login.
- Bấm **Liên kết ngay** để `zca-js` tạo QR login.
- Sau khi Zalo xác nhận login, app tự chuyển sang tab **Tin nhắn**.
- Tab **Tin nhắn** hiển thị toàn bộ nhóm lấy từ Zalo user.
- Bật switch trên nhóm để đưa nhóm đó sang danh sách **Canh me**.
- Listener của `zca-js` nhận tin nhắn mới và cảnh báo nếu tin thuộc nhóm đã bật canh.

## Phần Flutter cũ

App hiện đã dùng lại phần lớn luồng từ bản Flutter cũ: đăng nhập/đăng ký, dashboard, WebView QR Zalo, đồng bộ tin nhắn quan sát từ web Zalo, lọc từ khóa, thông báo cục bộ, mẫu từ khóa, tài khoản và branding/logo Zauto Pro.

## Chạy bản iOS

```bash
PATH=/opt/homebrew/bin:$PATH flutter pub get
dart analyze lib test
flutter test
PATH=/opt/homebrew/bin:$PATH flutter run -d <ios-simulator-id>
```

Tại màn hình đăng nhập, chọn **Chạy cục bộ để kiểm thử iOS** để kiểm tra UI/luồng app khi chưa có tài khoản backend.

Backend mặc định lấy từ APK cũ:

```text
https://api.zauto.click/v2
```

Có thể đổi khi build:

```bash
flutter run --dart-define=API_BASE_URL=https://example.com/v2
```

## Chạy Android debug

```bash
flutter build apk --debug
```

APK debug sinh tại:

```text
build/app/outputs/flutter-apk/app-debug.apk
```

Nếu macOS/File Provider làm Xcode hoặc Gradle timeout khi đọc cache build, giữ các cache generated ngoài thư mục sync:

```bash
build -> /private/tmp/canh_me_build
.dart_tool/flutter_build -> /private/tmp/canh_me_flutter_build
android/.gradle -> /private/tmp/canh_me_android_gradle
```

## Đã khôi phục

- Đăng nhập/đăng ký qua backend cũ.
- Dashboard, Chat, Lịch sử, Cài đặt, Tài khoản.
- Kết nối Zalo bằng WebView/QR và phát hiện trạng thái vào `chat.zalo.me`.
- Lớp quan sát DOM/fetch/XHR để đồng bộ hội thoại/tin nhắn từ web Zalo trong app.
- Command bridge từ tab Tin nhắn sang Zalo Web: mở hội thoại, gửi phản hồi nhanh, click nhận/đồng ý nếu nút đang hiện.
- Công tắc tự nhận tin khớp bộ lọc và lịch sử thao tác tự nhận cục bộ.
- Bộ lọc từ khóa, chặn từ khóa cấm, cửa sổ chống trùng, parser chuyến/giá/điện thoại/giờ.
- Mẫu từ khóa lưu cục bộ.
- Local notification trên iOS/Android, âm báo lấy từ APK cũ.
- Branding: tên app, bundle id/application id, launcher icon/logo Zauto Pro.
- Không đóng gói lại API key log bị lộ trong APK cũ.

## Còn phụ thuộc hạ tầng cũ

- Private packages `zca_qr_login` và `zca_dart` không có trong pub.dev/local cache, nên bản này dùng WebView bridge tự khôi phục thay vì copy nguyên package riêng.
- Backend production `https://api.zauto.click/v2` cần schema/tài khoản thật để xác nhận chính xác route login/license/template.
- Firebase push/remote config cần file cấu hình gốc `GoogleService-Info.plist` và `google-services.json` nếu muốn bật lại đầy đủ.

Phân tích kỹ thuật nằm ở [docs/APK_ANALYSIS.md](docs/APK_ANALYSIS.md). Trạng thái khôi phục hiện tại nằm ở [docs/RECOVERY_STATUS.md](docs/RECOVERY_STATUS.md).
