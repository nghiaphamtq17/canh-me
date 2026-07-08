# Canh Me

Canh Me la he thong gom mobile app, backend API, admin dashboard va ban web/PWA de nguoi dung quan ly tai khoan, lien ket Zalo, chon nhom can theo doi, nhan thong bao va nang cap goi su dung.

## Thanh phan du an

| Thu muc | Vai tro |
| --- | --- |
| `backend` | NestJS API, MongoDB, admin dashboard, tai khoan, settings, nhom Zalo, goi dang ky, bang gia, QR thanh toan va bien lai. |
| `rn-canh-me` | App React Native cho Android/iOS. Day la app chinh cho flow mobile. |
| `web-next` | Ban Next.js PWA giao dien mobile, dung de kiem thu flow web/PWA va mot so flow Zalo qua server route. |
| `web-pwa` | Ban PWA tinh cu cho iOS, phu hop de test nhanh tren Safari/HTTPS. |
| `docs` | Tai lieu phu, checklist release store va cac ghi chu ky thuat. |
| `builds` | Noi dat file build thu cong neu can dong goi/ban giao. |

## Yeu cau moi truong

- Node.js tu 20 tro len.
- `pnpm` cho `rn-canh-me` va `web-next`.
- `npm` cho `backend`.
- Docker Desktop neu chay MongoDB local bang `docker compose`.
- Android Studio + Android SDK de build APK.
- Xcode + CocoaPods de build iOS.

## Chay backend

```bash
cd backend
cp .env.example .env
docker compose up -d
npm install
npm run start:dev
```

Backend mac dinh chay tai:

```txt
http://localhost:4000
```

Bien moi truong quan trong trong `backend/.env`:

| Bien | Y nghia |
| --- | --- |
| `PORT` | Cong backend local. |
| `MONGODB_URI` | Chuoi ket noi MongoDB. |
| `JWT_SECRET` | Secret ky JWT, bat buoc doi khi deploy. |
| `JWT_EXPIRES_IN` | Thoi gian song cua token. |
| `ADMIN_USERNAME` | Tai khoan admin. |
| `ADMIN_PASSWORD` | Mat khau admin. |
| `ADMIN_SECRET` | Secret rieng cho admin. |

Admin dashboard nam tren backend. Khi deploy backend, dang nhap bang tai khoan trong `.env` de quan ly bang gia, goi, QR thanh toan, user va trang thai nang cap.

## Chay app React Native

```bash
cd rn-canh-me
pnpm install
pnpm start
```

Mo terminal khac:

```bash
pnpm android
```

Hoac iOS:

```bash
cd ios
pod install
cd ..
pnpm ios
```

API cua app duoc sinh boi:

```bash
pnpm generate:api-config
```

Mac dinh:

- Dev: app thu `http://localhost:4000` truoc, sau do fallback ve release URL.
- Release: dung `CANH_ME_API_BASE_URL`, neu khong co thi mac dinh `https://canh-me.vercel.app`.

Vi du build release API rieng:

```bash
CANH_ME_API_BASE_URL=https://api.example.com pnpm generate:api-config
```

## Build Android

```bash
cd rn-canh-me/android
./gradlew assembleDebug
```

APK debug se nam tai:

```txt
rn-canh-me/android/app/build/outputs/apk/debug/app-debug.apk
```

Build release can cau hinh signing key rieng trong Android Gradle truoc khi phat hanh that.

## Build iOS

```bash
cd rn-canh-me/ios
pod install
open CanhMeRN.xcworkspace
```

Sau do build/run bang Xcode.

Luu y hien tai: app co dependency `nodejs-mobile-react-native`. Neu `pod install` bao loi `NodeMobile.xcframework` lien quan static/dynamic framework, can xu ly dependency nay rieng truoc khi build iOS on dinh.

## Chay Next.js PWA

```bash
cd web-next
pnpm install
pnpm dev
```

Mo:

```txt
http://localhost:5175
```

Ghi chu:

- UI duoc thiet ke theo huong mobile/PWA.
- `zca-js` khong chay truc tiep trong browser; phan nay chay trong Next.js server route.
- Can HTTPS khi muon test cai PWA len man hinh chinh tren iOS/Android that.

## Chay web-pwa cu

```bash
cd web-pwa
python3 -m http.server 5174
```

Mo:

```txt
http://localhost:5174
```

Ban nay phu hop de test nhanh PWA tinh. Khong thay the duoc app native neu can lang nghe thong bao he thong hoac chay logic native.

## Flow chinh

1. User dang ky/dang nhap bang so dien thoai va mat khau.
2. App lay settings va thong tin goi hien tai tu backend.
3. User lien ket Zalo trong app/web.
4. App dong bo danh sach nhom Zalo ve backend.
5. User chon nhom can theo doi.
6. App lang nghe thong bao/tin nhan theo flow mobile.
7. User nang cap goi neu can them quyen/luot su dung.
8. Admin quan ly goi, user, bang gia, QR thanh toan va trang thai nang cap.

## Thanh toan va goi dang ky

Trang thai tren nhanh `main`:

- Flow thanh toan chinh van la QR chuyen khoan dung chung.
- Admin quan ly QR thanh toan va bang gia.
- User chon goi, xem QR, chuyen khoan kem thong tin goi va so dien thoai.
- Flow IAP cho App Store/Google Play dang duoc tach rieng o nhanh `codex/iap-ios-android`.

Khi dua len App Store/Google Play, can quyet dinh ro:

- Neu ban goi/dich vu so trong app, nen dung IAP.
- Neu khong dung IAP, ban store nen an luong mua goi/thanh toan trong app va chi de huong dan lien he ho tro.
- Khong de QR chuyen khoan trong ban submit App Store neu day la goi/dich vu so, vi rat de bi reject.

## Kiem thu nhanh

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

## Luu y van hanh

- Doi toan bo secret trong `.env` truoc khi deploy.
- Khong commit `.env`, signing key, token, file account rieng hoac QR nhay cam neu khong chu dich.
- MongoDB can backup dinh ky vi chua thong tin user, goi, settings va nhom lien ket.
- Khi user doi tai khoan Zalo lien ket, chi clear danh sach nhom lien ket; giu settings nguoi dung neu logic san pham yeu cau.
- Trial khong co han dung, nhung bi gioi han quyen lang nghe thong bao theo logic hien tai.
- Khi het han goi dang ky, server can tu dong dua user ve trial.
- Moi thay doi lien quan flow mobile nen kiem tra ca Android va iOS.
- PWA iOS khong co quyen lang nghe thong bao he thong nhu app native.
- Google Play va App Store deu co review policy; App Store thuong chat hon voi thanh toan ngoai/IAP.

## TODO

- [ ] Hoan thien quyet dinh phat hanh: store build, private APK/TestFlight hay PWA.
- [ ] Neu submit App Store/Google Play, tach flag `STORE_BUILD` de an luong thanh toan ngoai trong app.
- [ ] Hoan thien IAP tren nhanh `codex/iap-ios-android`: tao product tren App Store Connect/Google Play Console, server verify Apple/Google that, test sandbox.
- [ ] Xu ly loi iOS `nodejs-mobile-react-native`/`NodeMobile.xcframework` de `pod install` va Xcode build on dinh.
- [ ] Bo sung Privacy Policy, Terms, va luong xoa tai khoan/xoa du lieu.
- [ ] Bo sung job server tu dong downgrade user ve trial khi goi het han.
- [ ] Hoan thien admin dashboard: phan man hinh ro rang, loading theo tung khu vuc, mobile responsive.
- [ ] Kiem tra lai tat ca label/tu ngan trong UI, thay text dai bang icon + info tooltip khi can.
- [ ] Viet test backend cho auth, settings, subscription plans, usage, payment receipts.
- [ ] Viet checklist build release Android/iOS co signing, version, changelog va smoke test.
- [ ] Ghi ro chinh sach du lieu Zalo/Facebook neu sau nay co tich hop them, tranh thu thap/tu dong hoa trai policy.

## Tai lieu lien quan

- `backend/README.md`
- `rn-canh-me/README.md`
- `web-next/README.md`
- `web-pwa/README.md`
- `docs/TODO_STORE_RELEASE.md`

