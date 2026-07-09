import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {blogPosts, getPostBySlug, siteName, siteUrl} from '@/lib/posts';

type PageProps = {
  params: Promise<{slug: string}>;
};

export function generateStaticParams() {
  return blogPosts.map((post) => ({slug: post.slug}));
}

export async function generateMetadata({params}: PageProps): Promise<Metadata> {
  const {slug} = await params;
  const post = getPostBySlug(slug);
  if (!post) return {};

  const url = `${siteUrl}/bai-viet/${post.slug}`;
  return {
    title: post.title,
    description: post.description,
    alternates: {
      canonical: url,
    },
    keywords: post.keywords,
    openGraph: {
      title: post.title,
      description: post.description,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      type: 'article',
      url,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({params}: PageProps) {
  const {slug} = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const url = `${siteUrl}/bai-viet/${post.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    author: {
      '@type': 'Organization',
      name: siteName,
      url: siteUrl,
    },
    dateModified: post.updatedAt,
    datePublished: post.publishedAt,
    description: post.description,
    headline: post.title,
    inLanguage: 'vi-VN',
    keywords: post.keywords.join(', '),
    mainEntityOfPage: url,
    publisher: {
      '@type': 'Organization',
      name: siteName,
      url: siteUrl,
    },
  };

  return (
    <main className="content-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')}}
      />
      <article className="article-page">
        <Link className="content-back-link" href="/bai-viet">
          ← Tất cả bài viết
        </Link>
        <header className="content-hero">
          <p className="post-meta">
            {new Date(post.publishedAt).toLocaleDateString('vi-VN')} · {post.readingMinutes} phút đọc
          </p>
          <h1>{post.title}</h1>
          <p>{post.description}</p>
          <div className="post-tags">
            {post.keywords.map((keyword) => (
              <span key={keyword}>{keyword}</span>
            ))}
          </div>
        </header>

        <div className="article-body">
          {post.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
