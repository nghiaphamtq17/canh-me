import {MobilePwaApp} from '@/components/MobilePwaApp';
import {siteName, siteUrl} from '@/lib/posts';

const facebookFanpageUrl = 'https://www.facebook.com/profile.php?id=61591553682945';
const contactPhone = '+84823675541';

export default function Home() {
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteName,
      url: siteUrl,
      telephone: contactPhone,
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: contactPhone,
        contactType: 'customer support',
        areaServed: 'VN',
        availableLanguage: ['vi'],
      },
      sameAs: [facebookFanpageUrl],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteName,
      url: siteUrl,
      inLanguage: 'vi-VN',
      sameAs: [facebookFanpageUrl],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: siteName,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, Android, iOS',
      description:
        'PWA giúp tài xế và dịch vụ xe canh tin đặt xe trong nhóm Zalo, lọc từ khóa, xác nhận nhanh và lưu lịch sử cuốc.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'VND',
        description: 'Dùng thử miễn phí, nâng cấp gói khi cần mở lắng nghe tin nhắn.',
      },
      url: siteUrl,
      sameAs: [facebookFanpageUrl],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Zalo Nhanh có tự động nhận mọi tin trong nhóm không?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Không. Người dùng chọn nhóm cần theo dõi và cấu hình bộ lọc từ khóa. Tin không khớp hoặc chứa từ khóa loại trừ sẽ được bỏ qua.',
          },
        },
        {
          '@type': 'Question',
          name: 'Trial có lắng nghe tin nhắn không?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Trial dùng để đăng ký và làm quen. Quyền lắng nghe và thông báo được mở theo gói active do admin kích hoạt.',
          },
        },
        {
          '@type': 'Question',
          name: 'Thanh toán hiện xử lý thế nào?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Flow chính là QR chuyển khoản và gửi biên lai. Admin kiểm tra biên lai rồi kích hoạt gói cho tài khoản.',
          },
        },
      ],
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')}}
      />
      <MobilePwaApp landingOnly />
    </>
  );
}
