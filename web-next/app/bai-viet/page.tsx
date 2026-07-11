import type {Metadata} from 'next';
import Link from 'next/link';
import {blogPosts, siteName, siteUrl} from '@/lib/posts';

export const metadata: Metadata = {
  title: 'Bài viết',
  description:
    'Kiến thức canh tin Zalo, lọc tin đặt xe, cấu hình nhóm và tối ưu phản hồi cho tài xế dịch vụ xe.',
  alternates: {
    canonical: `${siteUrl}/bai-viet`,
  },
  openGraph: {
    title: `Bài viết | ${siteName}`,
    description:
      'Kiến thức canh tin Zalo, lọc tin đặt xe, cấu hình nhóm và tối ưu phản hồi cho tài xế dịch vụ xe.',
    type: 'website',
    url: `${siteUrl}/bai-viet`,
  },
};

export default function BlogIndexPage() {
  return (
    <main className="content-page">
      <header className="content-hero">
        <Link className="content-back-link" href="/">
          ← Trang chủ
        </Link>
        <p className="landing-pill">Zalo Nhanh Blog</p>
        <h1>Bài viết về canh tin Zalo cho dịch vụ xe</h1>
        <p>
          Tài liệu thực tế giúp tài xế và đội xe chọn nhóm, lọc tin đặt xe, phản hồi nhanh và quản lý gói dùng hiệu quả.
        </p>
      </header>

      <section className="post-list" aria-label="Danh sách bài viết">
        {blogPosts.map((post) => (
          <article className="post-card" key={post.slug}>
            <p className="post-meta">
              {new Date(post.publishedAt).toLocaleDateString('vi-VN')} · {post.readingMinutes} phút đọc
            </p>
            <h2>
              <Link href={`/bai-viet/${post.slug}`}>{post.title}</Link>
            </h2>
            <p>{post.description}</p>
            <div className="post-tags">
              {post.keywords.slice(0, 3).map((keyword) => (
                <span key={keyword}>{keyword}</span>
              ))}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
