import Link from 'next/link';
import {siteName, siteUrl} from '@/lib/posts';
import {seoPages, type SeoPage} from '@/lib/seoPages';

export function SeoContentPage({page}: {page: SeoPage}) {
  const pageUrl = `${siteUrl}/${page.slug}`;
  const relatedPages = seoPages.filter((item) => item.slug !== page.slug).slice(0, 4);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    dateModified: page.updatedAt,
    description: page.description,
    headline: page.title,
    inLanguage: 'vi-VN',
    keywords: page.keywords.join(', '),
    name: page.title,
    publisher: {
      '@type': 'Organization',
      name: siteName,
      url: siteUrl,
    },
    url: pageUrl,
  };

  return (
    <main className="content-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')}}
      />
      <article className="article-page">
        <Link className="content-back-link" href="/">
          ← Trang chủ
        </Link>
        <header className="content-hero">
          <p className="landing-pill">{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
          <div className="post-tags">
            {page.keywords.map((keyword) => (
              <span key={keyword}>{keyword}</span>
            ))}
          </div>
        </header>

        <div className="article-body">
          {page.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.bullets?.length ? (
                <ul>
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>

        <footer className="seo-page-footer">
          <Link className="landing-primary" href={page.cta.href}>
            {page.cta.label}
          </Link>
          <nav aria-label="Trang liên quan">
            {relatedPages.map((item) => (
              <Link key={item.slug} href={`/${item.slug}`}>
                {item.eyebrow}
              </Link>
            ))}
            <Link href="/bai-viet">Bài viết</Link>
          </nav>
        </footer>
      </article>
    </main>
  );
}
