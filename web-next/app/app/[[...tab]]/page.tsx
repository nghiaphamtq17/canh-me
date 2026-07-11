import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {MobilePwaApp, type TabKey} from '@/components/MobilePwaApp';

export const metadata: Metadata = {
  title: 'Ứng dụng',
  description: 'Khu vực sử dụng Zalo Nhanh sau khi đăng nhập.',
  robots: {
    index: false,
    follow: false,
  },
};

type AppPageProps = {
  params: Promise<{
    tab?: string[];
  }>;
};

const validTabs: TabKey[] = ['watch', 'messages', 'settings', 'conversations', 'account'];

export default async function AppPage({params}: AppPageProps) {
  const {tab = []} = await params;
  if (tab.length > 1) notFound();

  const currentTab = tab[0] === 'notifications' ? 'conversations' : tab[0] || 'watch';
  if (!validTabs.includes(currentTab as TabKey)) notFound();

  return <MobilePwaApp appOnly initialTab={currentTab as TabKey} />;
}
