import type {MetadataRoute} from 'next';
import {blogPosts, siteUrl} from '@/lib/posts';
import {seoPages} from '@/lib/seoPages';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${siteUrl}/bai-viet`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...seoPages.map((page) => ({
      url: `${siteUrl}/${page.slug}`,
      lastModified: new Date(page.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.82,
    })),
    ...blogPosts.map((post) => ({
      url: `${siteUrl}/bai-viet/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}
