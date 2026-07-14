import type {Metadata, Viewport} from 'next';
import {Be_Vietnam_Pro} from 'next/font/google';
import './globals.css';

const beVietnam = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://zalo-nhanh.online'),
  title: {
    default: 'Zalo Nhanh - Canh tin Zalo cho tài xế dịch vụ xe',
    template: '%s | Zalo Nhanh',
  },
  description:
    'Zalo Nhanh giúp tài xế và dịch vụ xe canh tin đặt xe trong nhóm Zalo, lọc từ khóa, thông báo nhanh, xác nhận bằng mẫu và lưu lịch sử cuốc.',
  keywords: [
    'canh tin Zalo',
    'lọc tin đặt xe',
    'nhóm Zalo tài xế',
    'xe ghép',
    'dịch vụ xe',
    'PWA tài xế',
  ],
  alternates: {
    canonical: '/',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Zalo Nhanh',
  },
  icons: {
    apple: '/apple-touch-icon.png',
    icon: [
      {url: '/favicon.ico', sizes: 'any'},
      {url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png'},
      {url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png'},
      {url: '/icons/icon-180.png', sizes: '180x180', type: 'image/png'},
    ],
    shortcut: '/favicon.ico',
  },
  openGraph: {
    title: 'Zalo Nhanh - Canh tin Zalo cho tài xế dịch vụ xe',
    description:
      'Theo dõi nhóm Zalo, lọc đúng tin đặt xe, phản hồi nhanh và lưu lịch sử cuốc đã nhận.',
    images: [
      {
        url: 'https://zalo-nhanh.online/icons/icon-512.png',
        width: 512,
        height: 512,
        alt: 'Zalo Nhanh - Canh tin Zalo cho tài xế dịch vụ xe',
      },
    ],
    locale: 'vi_VN',
    siteName: 'Zalo Nhanh',
    type: 'website',
    url: 'https://zalo-nhanh.online',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Zalo Nhanh - Canh tin Zalo cho tài xế dịch vụ xe',
    description:
      'Theo dõi nhóm Zalo, lọc đúng tin đặt xe, phản hồi nhanh và lưu lịch sử cuốc đã nhận.',
    images: ['https://zalo-nhanh.online/icons/icon-512.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#f7f9fb',
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="vi" className={beVietnam.variable}>
      <body>{children}</body>
    </html>
  );
}
