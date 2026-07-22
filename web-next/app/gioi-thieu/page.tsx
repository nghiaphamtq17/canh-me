import type {Metadata} from 'next';
import {SeoContentPage} from '@/lib/SeoContentPage';
import {getSeoPage} from '@/lib/seoPages';
import {siteName, siteUrl} from '@/lib/posts';

const page = getSeoPage('gioi-thieu')!;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  keywords: page.keywords,
  alternates: {
    canonical: `${siteUrl}/${page.slug}`,
  },
  openGraph: {
    title: `${page.title} | ${siteName}`,
    description: page.description,
    type: 'website',
    url: `${siteUrl}/${page.slug}`,
  },
};

export default function GioiThieuPage() {
  return <SeoContentPage page={page} />;
}
