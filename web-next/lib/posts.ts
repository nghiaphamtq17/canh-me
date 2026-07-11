export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  keywords: string[];
  sections: Array<{
    heading: string;
    body: string[];
  }>;
};

export const siteUrl = 'https://zalo-nhanh.online';
export const siteName = 'Zalo Nhanh';

export const blogPosts: BlogPost[] = [
  {
    slug: 'canh-tin-dat-xe-zalo-khong-bo-lo-cuoc',
    title: 'Cách canh tin đặt xe trong nhóm Zalo để không bỏ lỡ cuốc',
    description:
      'Quy trình chọn nhóm Zalo, lọc từ khóa đặt xe, xác nhận nhanh và lưu lịch sử để tài xế giảm bỏ lỡ cuốc trong nhóm đông.',
    publishedAt: '2026-07-09',
    updatedAt: '2026-07-09',
    readingMinutes: 5,
    keywords: ['canh tin zalo', 'tin đặt xe', 'nhóm zalo tài xế', 'lọc tin zalo'],
    sections: [
      {
        heading: 'Vì sao tài xế dễ bỏ lỡ tin đặt xe?',
        body: [
          'Trong các nhóm Zalo đông thành viên, tin đặt xe thường trôi rất nhanh. Một tin có khách cần đi sân bay, đi tỉnh hoặc ghép xe có thể bị lẫn giữa tin hỏi giá, tin đã nhận, tin hủy và trao đổi nội bộ.',
          'Nếu tài xế đang chạy xe, việc vừa đọc nhóm vừa gõ trả lời cũng không an toàn. Vì vậy quy trình tốt hơn là chỉ theo dõi nhóm quan trọng, lọc đúng tin có khả năng là cuốc xe và phản hồi bằng mẫu xác nhận ngắn.',
        ],
      },
      {
        heading: 'Quy trình canh tin hiệu quả',
        body: [
          'Đầu tiên, chỉ bật canh ở các nhóm thực sự có khách. Sau đó cấu hình bộ từ khóa hiện như đón, trả, đi, km và bộ từ khóa ẩn như hủy, đã nhận, full, xong.',
          'Khi có tin khớp bộ lọc, Zalo Nhanh đưa tin vào màn Zalo Nhanh để tài xế xác nhận nhanh. Nếu quá thời gian cấu hình, tin có thể tự bỏ qua để danh sách không bị đầy bởi tin cũ.',
        ],
      },
      {
        heading: 'Zalo Nhanh hỗ trợ gì?',
        body: [
          'Zalo Nhanh hỗ trợ liên kết Zalo bằng QR, đồng bộ nhóm, chọn nhóm cần theo dõi, lọc tin theo từ khóa, phản hồi bằng mẫu và lưu lịch sử cuốc đã nhận.',
          'Mục tiêu không phải thay tài xế quyết định mọi thứ, mà giảm nhiễu và giảm thời gian thao tác ở những khoảnh khắc tin đặt xe xuất hiện.',
        ],
      },
    ],
  },
  {
    slug: 'loc-tu-khoa-zalo-cho-dich-vu-xe',
    title: 'Gợi ý bộ lọc từ khóa Zalo cho dịch vụ xe',
    description:
      'Cách chọn từ khóa hiện và từ khóa ẩn để lọc tin đặt xe trong nhóm Zalo, phù hợp xe ghép, xe dịch vụ và tài xế cá nhân.',
    publishedAt: '2026-07-09',
    updatedAt: '2026-07-09',
    readingMinutes: 4,
    keywords: ['lọc từ khóa zalo', 'xe ghép', 'xe dịch vụ', 'Zalo Nhanh'],
    sections: [
      {
        heading: 'Từ khóa hiện nên bắt đầu đơn giản',
        body: [
          'Một bộ lọc tốt nên bắt đầu từ những từ khóa phổ biến trong tin đặt xe: đón, trả, đi, km, sân bay, tỉnh, ghép, xe 4 chỗ, xe 7 chỗ.',
          'Không nên thêm quá nhiều từ khóa ngay từ đầu vì có thể làm tăng nhiễu. Hãy theo dõi vài ngày rồi bổ sung dần theo cách nhóm của bạn thường nhắn.',
        ],
      },
      {
        heading: 'Từ khóa ẩn giúp giảm tin không cần xử lý',
        body: [
          'Các từ như hủy, huỷ, đã nhận, full, xong thường cho thấy tin không còn cần phản hồi. Đưa chúng vào danh sách ẩn giúp màn canh tin gọn hơn.',
          'Với từng nhóm, bạn có thể điều chỉnh theo thói quen ngôn ngữ riêng. Nhóm xe sân bay, xe tỉnh và xe ghép thường có cách viết khác nhau.',
        ],
      },
      {
        heading: 'Khi nào nên bật tự động nhận?',
        body: [
          'Tự động nhận chỉ nên bật khi bạn đã chắc bộ lọc đủ chính xác và mẫu trả lời phù hợp. Nếu nhóm có nhiều tin mơ hồ, nên dùng xác nhận thủ công trước.',
          'Zalo Nhanh cho phép cấu hình mẫu trả lời và thời gian tự bỏ qua, giúp tài xế kiểm soát rủi ro tốt hơn.',
        ],
      },
    ],
  },
  {
    slug: 'pwa-canh-tin-zalo-cho-tai-xe',
    title: 'PWA canh tin Zalo khác gì app mobile cho tài xế?',
    description:
      'So sánh PWA và app mobile trong bài toán canh tin Zalo, thông báo, cài ra màn hình chính và liên kết QR.',
    publishedAt: '2026-07-09',
    updatedAt: '2026-07-09',
    readingMinutes: 4,
    keywords: ['pwa canh tin zalo', 'app tài xế', 'zalo qr', 'thông báo zalo'],
    sections: [
      {
        heading: 'PWA phù hợp để triển khai nhanh',
        body: [
          'PWA chạy trên trình duyệt và có thể thêm ra màn hình chính, phù hợp để người dùng thử nhanh mà không cần qua store.',
          'Với Zalo Nhanh, bản web/PWA giúp đăng ký, đăng nhập, liên kết Zalo qua QR, chọn nhóm và trải nghiệm luồng canh tin trên nền web.',
        ],
      },
      {
        heading: 'App mobile vẫn có lợi thế về native',
        body: [
          'Một số quyền hệ thống và thông báo native thường ổn định hơn trên app mobile, đặc biệt khi cần chạy lâu hoặc tương tác sâu với thiết bị.',
          'Vì vậy Zalo Nhanh có cả hướng React Native và web-next PWA để phục vụ từng giai đoạn triển khai.',
        ],
      },
      {
        heading: 'Nên bắt đầu từ đâu?',
        body: [
          'Nếu bạn muốn kiểm chứng nhu cầu nhanh, hãy bắt đầu bằng PWA. Nếu đội xe cần trải nghiệm ổn định hơn trên điện thoại, có thể triển khai thêm app native.',
          'Điểm quan trọng nhất vẫn là nghiệp vụ: chọn đúng nhóm, lọc đúng tin và phản hồi đúng lúc.',
        ],
      },
    ],
  },
];

export function getPostBySlug(slug: string) {
  return blogPosts.find((post) => post.slug === slug);
}

export const featuredPosts = blogPosts.slice(0, 3);
