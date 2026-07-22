export type SeoPage = {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  updatedAt: string;
  keywords: string[];
  sections: Array<{
    heading: string;
    body: string[];
    bullets?: string[];
  }>;
  cta: {
    label: string;
    href: string;
  };
};

export const seoPages: SeoPage[] = [
  {
    slug: 'gioi-thieu',
    title: 'Giới thiệu Zalo Nhanh cho tài xế và dịch vụ xe',
    description:
      'Zalo Nhanh giúp tài xế, xe ghép và dịch vụ xe canh tin đặt xe trong nhóm Zalo, lọc từ khóa, phản hồi nhanh và lưu lịch sử cuốc.',
    eyebrow: 'Giới thiệu',
    updatedAt: '2026-07-23',
    keywords: ['Zalo Nhanh', 'canh tin Zalo', 'dịch vụ xe', 'tài xế công nghệ'],
    sections: [
      {
        heading: 'Zalo Nhanh giải quyết vấn đề gì?',
        body: [
          'Trong các nhóm Zalo đặt xe, tin mới thường trôi rất nhanh. Tài xế hoặc điều phối viên có thể bỏ lỡ một tin tốt chỉ vì đang bận chạy xe, không kịp đọc nhóm hoặc không phản hồi đủ nhanh.',
          'Zalo Nhanh tập trung vào một việc rõ ràng: giúp người dùng chọn đúng nhóm cần theo dõi, lọc đúng tin có khả năng là cuốc xe và thao tác xác nhận nhanh hơn.',
        ],
      },
      {
        heading: 'Sản phẩm dành cho ai?',
        body: [
          'Ứng dụng phù hợp với tài xế cá nhân, đội xe nhỏ, xe ghép, xe sân bay, xe tỉnh và các dịch vụ xe thường nhận khách qua nhóm Zalo.',
          'Mục tiêu không phải thay thế Zalo, mà bổ sung một lớp hỗ trợ để giảm nhiễu, giảm thao tác lặp lại và giúp người dùng tập trung vào tin thật sự cần xử lý.',
        ],
        bullets: ['Tài xế cá nhân cần canh nhóm đông', 'Dịch vụ xe muốn phản hồi khách nhanh hơn', 'Đội xe cần quản lý nhóm và lịch sử cuốc rõ hơn'],
      },
      {
        heading: 'Định hướng triển khai',
        body: [
          'Zalo Nhanh có bản web/PWA để dùng nhanh trên trình duyệt và hướng app mobile cho trải nghiệm native. Bản web phù hợp để kiểm thử nhu cầu, còn app mobile phù hợp khi cần trải nghiệm ổn định hơn trên thiết bị.',
        ],
      },
    ],
    cta: {
      label: 'Dùng thử Zalo Nhanh',
      href: '/login?mode=register',
    },
  },
  {
    slug: 'tinh-nang',
    title: 'Tính năng Zalo Nhanh: lọc tin Zalo, chọn nhóm và phản hồi nhanh',
    description:
      'Các tính năng chính của Zalo Nhanh gồm liên kết Zalo bằng QR, đồng bộ nhóm, lọc từ khóa, thông báo tin đặt xe và lưu lịch sử xác nhận.',
    eyebrow: 'Tính năng',
    updatedAt: '2026-07-23',
    keywords: ['tính năng Zalo Nhanh', 'lọc tin Zalo', 'liên kết Zalo QR', 'nhóm Zalo tài xế'],
    sections: [
      {
        heading: 'Liên kết Zalo và đồng bộ nhóm',
        body: [
          'Người dùng liên kết tài khoản Zalo bằng QR. Sau khi đăng nhập thành công, ứng dụng lấy danh sách nhóm để người dùng chọn nhóm cần canh.',
          'Danh sách nhóm đã chọn được lưu theo tài khoản, giúp người dùng không phải cấu hình lại mỗi lần mở app nếu phiên liên kết vẫn hợp lệ.',
        ],
      },
      {
        heading: 'Lọc từ khóa theo nghiệp vụ đặt xe',
        body: [
          'Bộ lọc gồm từ khóa hiện và từ khóa ẩn. Từ khóa hiện giúp nhận ra tin có khả năng là cuốc xe, còn từ khóa ẩn giúp loại bớt tin đã nhận, hủy, full hoặc không cần xử lý.',
        ],
        bullets: ['Từ khóa hiện: đón, trả, đi, km, sân bay, xe 4 chỗ', 'Từ khóa ẩn: hủy, huỷ, đã nhận, full, xong', 'Có thể chỉnh theo từng thói quen nhắn tin của nhóm'],
      },
      {
        heading: 'Xác nhận nhanh và lưu lịch sử',
        body: [
          'Khi tin phù hợp xuất hiện, người dùng có thể xác nhận bằng mẫu trả lời đã cấu hình. Tin đã xử lý được lưu lại để tránh hiển thị lặp sau khi reload và để xem lịch sử khi cần.',
        ],
      },
    ],
    cta: {
      label: 'Xem quy trình sử dụng',
      href: '/huong-dan',
    },
  },
  {
    slug: 'huong-dan',
    title: 'Hướng dẫn dùng Zalo Nhanh từ đăng ký đến canh tin đặt xe',
    description:
      'Hướng dẫn từng bước: tạo tài khoản, liên kết Zalo bằng QR, chọn nhóm, cấu hình từ khóa và xác nhận tin đặt xe bằng Zalo Nhanh.',
    eyebrow: 'Hướng dẫn',
    updatedAt: '2026-07-23',
    keywords: ['hướng dẫn Zalo Nhanh', 'liên kết Zalo QR', 'cài PWA iOS', 'canh tin đặt xe'],
    sections: [
      {
        heading: 'Bước 1: Tạo tài khoản',
        body: [
          'Người dùng đăng ký bằng số điện thoại, họ tên và mật khẩu. Tài khoản mới bắt đầu ở trạng thái dùng thử để làm quen giao diện và cấu hình cơ bản.',
        ],
      },
      {
        heading: 'Bước 2: Liên kết Zalo bằng QR',
        body: [
          'Sau khi đăng nhập, mở màn liên kết Zalo và quét QR bằng tài khoản Zalo cần dùng. Khi hoàn tất, ứng dụng đồng bộ danh sách nhóm về tài khoản.',
        ],
      },
      {
        heading: 'Bước 3: Chọn nhóm và lọc tin',
        body: [
          'Chỉ bật những nhóm thật sự có khách để giảm nhiễu. Sau đó cấu hình từ khóa hiện, từ khóa ẩn, mẫu trả lời và thời gian tự bỏ qua tin cũ.',
        ],
        bullets: ['Chọn nhóm có khách thật', 'Giữ bộ từ khóa ngắn lúc đầu', 'Theo dõi vài ngày rồi tinh chỉnh thêm'],
      },
      {
        heading: 'Bước 4: Xác nhận và xem lịch sử',
        body: [
          'Tin phù hợp sẽ xuất hiện trong màn Zalo Nhanh. Người dùng có thể xác nhận, bỏ qua hoặc xem lại lịch sử các tin đã xử lý.',
        ],
      },
    ],
    cta: {
      label: 'Đăng ký dùng thử',
      href: '/login?mode=register',
    },
  },
  {
    slug: 'bang-gia',
    title: 'Bảng giá Zalo Nhanh và cách kích hoạt gói sử dụng',
    description:
      'Thông tin gói dùng thử, gói nâng cao và cách kích hoạt Zalo Nhanh bằng QR chuyển khoản, gửi biên lai để quản trị viên duyệt.',
    eyebrow: 'Bảng giá',
    updatedAt: '2026-07-23',
    keywords: ['bảng giá Zalo Nhanh', 'gói Zalo Nhanh', 'QR chuyển khoản', 'kích hoạt tài khoản'],
    sections: [
      {
        heading: 'Gói dùng thử',
        body: [
          'Gói dùng thử giúp người dùng tạo tài khoản, xem giao diện và chuẩn bị cấu hình. Quyền lắng nghe tin nhắn/thông báo được mở theo gói đã kích hoạt.',
        ],
      },
      {
        heading: 'Gói nâng cao',
        body: [
          'Gói nâng cao dành cho người dùng cần mở lắng nghe tin nhắn, lọc tin đặt xe, nhận thông báo, xác nhận nhanh và lưu lịch sử cuốc đã nhận.',
        ],
      },
      {
        heading: 'Cách thanh toán hiện tại',
        body: [
          'Flow chính trên bản hiện tại là chọn gói, chuyển khoản bằng QR dùng chung và gửi biên lai kèm số điện thoại tài khoản. Quản trị viên kiểm tra rồi kích hoạt gói.',
          'Nếu phát hành qua App Store hoặc Google Play dưới dạng bán gói số trong app, bản store cần dùng IAP hoặc ẩn luồng thanh toán ngoài để giảm rủi ro review.',
        ],
      },
    ],
    cta: {
      label: 'Liên hệ tư vấn gói',
      href: '/lien-he',
    },
  },
  {
    slug: 'lien-he',
    title: 'Liên hệ Zalo Nhanh để được tư vấn cấu hình nhóm và gói dùng',
    description:
      'Liên hệ Zalo Nhanh qua số điện thoại, Zalo hoặc fanpage để được hỗ trợ cấu hình nhóm, bộ lọc từ khóa và kích hoạt gói sử dụng.',
    eyebrow: 'Liên hệ',
    updatedAt: '2026-07-23',
    keywords: ['liên hệ Zalo Nhanh', 'hỗ trợ Zalo Nhanh', 'tư vấn dịch vụ xe', 'fanpage Zalo Nhanh'],
    sections: [
      {
        heading: 'Khi nào nên liên hệ?',
        body: [
          'Nếu bạn chưa rõ nên chọn nhóm nào, đặt bộ từ khóa ra sao hoặc cần kích hoạt gói nhanh hơn, hãy liên hệ để được hướng dẫn theo đúng cách nhóm của bạn đang vận hành.',
        ],
      },
      {
        heading: 'Thông tin hỗ trợ',
        body: ['Điện thoại/Zalo hỗ trợ: 0823 675 541. Fanpage Zalo Nhanh dùng để cập nhật hướng dẫn, hình ảnh giới thiệu và thông báo sản phẩm.'],
        bullets: ['Số điện thoại/Zalo: 0823 675 541', 'Fanpage: Zalo Nhanh', 'Khi liên hệ nên gửi kèm số điện thoại tài khoản'],
      },
      {
        heading: 'Nội dung nên chuẩn bị',
        body: [
          'Bạn nên chuẩn bị số điện thoại tài khoản, loại dịch vụ xe đang chạy và mô tả nhóm Zalo đang dùng. Những thông tin này giúp việc tư vấn bộ lọc và gói dùng nhanh hơn.',
        ],
      },
    ],
    cta: {
      label: 'Gọi hỗ trợ',
      href: 'tel:+84823675541',
    },
  },
];

export function getSeoPage(slug: string) {
  return seoPages.find((page) => page.slug === slug);
}
