import type {Metadata} from 'next';
import {MobilePwaApp} from '@/components/MobilePwaApp';

export const metadata: Metadata = {
  title: 'Đăng nhập',
  description: 'Đăng nhập hoặc đăng ký tài khoản Zalo Nhanh để liên kết Zalo và canh tin đặt xe.',
  alternates: {
    canonical: '/login',
  },
  robots: {
    index: false,
    follow: false,
  },
};

type LoginPageProps = {
  searchParams: Promise<{
    mode?: string;
  }>;
};

export default async function LoginPage({searchParams}: LoginPageProps) {
  const {mode} = await searchParams;
  const initialAuthMode = mode === 'register' ? 'register' : 'login';

  return <MobilePwaApp initialAuthMode={initialAuthMode} initialAuthScreenOpen />;
}
