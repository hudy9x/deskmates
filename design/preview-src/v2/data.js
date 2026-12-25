// Dữ liệu ví dụ
export const AGENTS = [
  { id: 'gac', name: 'Gấc', role: 'Điều phối', shape: 'pebble', color: '#CF6A43', acc: '', h: 'Claude Code', m: 'Opus 5.6', d: 'Chia mục tiêu thành việc nhỏ, giao đúng người và gom kết quả.', p: 1, cost: 0.82, skills: ['plan', 'vault'], plan: [['whiteboard', 'Chia việc trang Thực đơn', 18]] },
  { id: 'man', name: 'Mận', role: 'Viết code', shape: 'drop', color: '#A794D6', acc: 'phones', h: 'Claude Code', m: 'Sonnet 5.6', d: 'Viết và sửa code theo việc được giao, tự chạy kiểm tra trước khi gửi.', p: 1, cost: 1.46, skills: ['code', 'git', 'browser'], plan: [['desk', 'Viết form đặt bánh', 26], ['shelf', 'Tìm kỹ năng nén ảnh', 7]] },
  { id: 'mo', name: 'Mơ', role: 'Thiết kế', shape: 'leaf', color: '#E9A453', acc: '', h: 'Claude Code', m: 'Opus 5.6', d: 'Vẽ giao diện, chọn ảnh và giữ mọi trang cùng một phong cách.', p: 1, cost: 0.64, skills: ['image', 'browser'], plan: [['design', 'Vẽ đầu trang chủ, mẫu 3', 16], ['whiteboard', 'Góp ý bố cục', 8]] },
  { id: 'gao', name: 'Gạo', role: 'Giữ tri thức', shape: 'grain', color: '#EFE6D5', acc: '', h: 'Claude Code', m: 'Haiku 5.5', d: 'Ghi lại quyết định, giá và nội dung để cả đội dùng chung.', p: 1, cost: 0.09, skills: ['vault', 'search'], plan: [['vault', 'Ghi lại quyết định bảng màu', 14], ['design', 'Đối chiếu ảnh với thực đơn', 8]] },
  { id: 'com', name: 'Cốm', role: 'Kiểm thử', shape: 'tall', color: '#9FB765', acc: 'glasses', h: 'Codex', m: 'Mặc định', d: 'Thử kết quả như một khách hàng, báo lỗi kèm cách làm lại.', p: 0, cost: 0.38, skills: ['browser', 'code'], plan: [['kanban', 'Bị kẹt khi thử Form đặt bánh', 60, 'stuck']] },
  { id: 'cham', name: 'Chàm', role: 'Nghiên cứu', shape: 'bun', color: '#3350BE', acc: '', h: 'Codex', m: 'Mặc định', d: 'Tìm thông tin bên ngoài, so sánh và ghi rõ nguồn.', p: 0, cost: 0.21, skills: ['search', 'browser'], plan: [['gate', 'Chờ bạn cho phép mở web', 60, 'wait']] },
];
export const COLS = ['Chờ', 'Đang làm', 'Duyệt', 'Xong'];
/* act: mỗi bot làm gì khi dự án này đang mở. res: kết quả hiện ở trang chi tiết việc */
export const PROJECTS = [
  {
    id: 'banh', name: 'Tiệm Bánh Mây', kind: 'Website đặt bánh', dir: '~/du-an/tiem-banh-may', cost: 3.6, goal: 'Làm website cho Tiệm Bánh Mây, có trang đặt bánh',
    tasks: [
      { id: 't1', c: 0, t: 'Trang Thực đơn', d: 'Lấy giá từ Tri thức', a: 'man' }, { id: 't2', c: 0, t: 'Ảnh bánh mùa Tết', d: '8 ảnh, nền sáng', a: 'mo' }, { id: 't3', c: 0, t: 'Câu hỏi thường gặp', d: '', a: 'gao' },
      { id: 't4', c: 1, t: 'Form đặt bánh', d: 'Còn bước chọn giờ nhận', a: 'man', p: .6, res: 'diff' }, { id: 't5', c: 1, t: 'So sánh phí giao hàng', d: 'Đang chờ cấp quyền', a: 'cham', p: .3, w: 1 },
      { id: 't6', c: 2, t: 'Đầu trang chủ', d: 'Mơ làm, Cốm đã kiểm thử', a: 'mo', res: 'site' },
      { id: 't8', c: 3, t: 'Bảng màu và chữ', d: '', a: 'mo', res: ['Nền kem, chữ nâu đậm, một màu nhấn cam đất.', 'Tiêu đề dùng chữ có chân, nội dung dùng chữ không chân.'] }, { id: 't9', c: 3, t: 'Khởi tạo dự án', d: '', a: 'man', res: ['Đã tạo thư mục, trang trống và lệnh chạy thử trên máy.'] },
    ],
    reqs: [
      { a: 'cham', t: 'mở một trang web bên ngoài', c: 'https://phi-giao-hang.example/bang-gia', why: 'Cần bảng phí mới nhất để so sánh ba đơn vị giao hàng.', risk: 'Chỉ đọc trang, không gửi dữ liệu của bạn.', task: 't5', after: ['shelf', 'So sánh phí giao hàng', 24] },
      { a: 'gao', t: 'sửa một mục trong Tri thức', c: 'Bảng giá bánh 2026', why: 'Giá bánh kem dâu trong ảnh thực đơn khác với mục đang lưu.', risk: 'Bản cũ vẫn được giữ trong lịch sử.' },
    ],
    stuck: { a: 'com', to: 'man', task: 'Form đặt bánh', err: 'Ô chọn giờ nhận không mở được ở màn hình 360 px', tried: 'Tải lại trang, đổi trình duyệt, chạy lại từ đầu.', guess: 'Danh sách giờ nằm dưới thanh Đặt bánh nên bị che. Cần Mận sửa.' },
    plan: { goal: 'Làm website cho Tiệm Bánh Mây, có trang đặt bánh', list: [
      { id: 'p1', t: 'Tìm hiểu ba tiệm tương tự', a: 'cham', x: 0, y: 1, k: 40, s: 3 }, { id: 'p2', t: 'Vẽ trang chủ và trang đặt', a: 'mo', x: 1, y: 0, k: 120, on: ['p1'], s: 2 }, { id: 'p3', t: 'Viết nội dung', a: 'gao', x: 1, y: 2, k: 30, on: ['p1'], s: 3 },
      { id: 'p4', t: 'Dựng website', a: 'man', x: 2, y: 1, k: 260, on: ['p2', 'p3'], s: 1 }, { id: 'p5', t: 'Kiểm thử trên máy và điện thoại', a: 'com', x: 3, y: 1, k: 70, on: ['p4'], s: 1 }] },
  },
  {
    id: 'so', name: 'Sổ Chi Tiêu', kind: 'App điện thoại', dir: '~/du-an/so-chi-tieu', cost: 1.12, goal: 'Làm app ghi chi tiêu cho gia đình, nhập một khoản trong 5 giây',
    tasks: [
      { id: 's1', c: 0, t: 'Nhắc hoá đơn hằng tháng', d: 'Điện, nước, internet', a: 'man' }, { id: 's2', c: 1, t: 'Màn hình nhập nhanh', d: 'Đang làm bàn phím số', a: 'man', p: .4 }, { id: 's3', c: 1, t: 'Biểu tượng 12 nhóm chi', d: 'Xong 7 trên 12', a: 'mo', p: .58 },
      { id: 's4', c: 2, t: 'Danh sách nhóm chi tiêu', d: '12 nhóm, đặt tên dễ hiểu', a: 'gao', res: ['Đi chợ, Ăn ngoài, Đi lại, Nhà cửa, Điện nước, Con cái.', 'Sức khoẻ, Mua sắm, Giải trí, Hiếu hỉ, Tiết kiệm, Khác.'] }, { id: 's5', c: 3, t: 'So sánh 5 app tương tự', d: '', a: 'cham', res: ['Bốn trên năm app cần hơn 6 lần bấm để nhập một khoản.', 'Người dùng hay bỏ cuộc vì phải chọn nhóm trước khi nhập số.'] },
    ],
    reqs: [], stuck: null,
    act: { gac: [['whiteboard', 'Chia việc Nhắc hoá đơn', 20]], man: [['desk', 'Làm bàn phím số', 30]], mo: [['design', 'Vẽ biểu tượng nhóm chi', 26]], gao: [['vault', 'Ghi danh sách nhóm chi', 22]], com: [['sofa', 'Chờ bản chạy thử', 30]], cham: [['shelf', 'Tìm cách nhắc lịch', 20]] },
    plan: { goal: 'Làm app ghi chi tiêu cho gia đình, nhập một khoản trong 5 giây', list: [
      { id: 'p1', t: 'So sánh 5 app tương tự', a: 'cham', x: 0, y: 1, k: 50, s: 3 }, { id: 'p2', t: 'Vẽ màn hình nhập nhanh', a: 'mo', x: 1, y: 0, k: 90, on: ['p1'], s: 1 }, { id: 'p3', t: 'Chốt danh sách nhóm chi', a: 'gao', x: 1, y: 2, k: 20, on: ['p1'], s: 2 }, { id: 'p4', t: 'Dựng app', a: 'man', x: 2, y: 1, k: 240, on: ['p2', 'p3'], s: 1 }, { id: 'p5', t: 'Thử trên điện thoại thật', a: 'com', x: 3, y: 1, k: 60, on: ['p4'], s: 0 }] },
  },
  {
    id: 'tin', name: 'Bản Tin Cuối Tuần', kind: 'Bài viết', dir: '~/du-an/ban-tin', cost: .28, goal: 'Viết bản tin số Tết cho khách quen của tiệm',
    tasks: [{ id: 'b1', c: 0, t: 'Chọn ảnh bìa', d: '', a: 'mo' }, { id: 'b2', c: 1, t: 'Bài mở đầu', d: 'Bản nháp thứ hai', a: 'gao', p: .7 }, { id: 'b3', c: 3, t: 'Chốt ba chủ đề', d: '', a: 'gac', res: ['Bánh ngày Tết, lịch nghỉ của tiệm, công thức bánh mì bơ tỏi.'] }],
    reqs: [], stuck: null,
    act: { gac: [['whiteboard', 'Đọc lại bản nháp', 20]], gao: [['vault', 'Tìm bài cũ để tham khảo', 22]], mo: [['design', 'Chọn ảnh bìa', 24]] },
    plan: { goal: 'Viết bản tin số Tết cho khách quen của tiệm', list: [{ id: 'p1', t: 'Chốt ba chủ đề', a: 'gac', x: 0, y: 1, k: 10, s: 3 }, { id: 'p2', t: 'Viết ba bài ngắn', a: 'gao', x: 1, y: 0, k: 45, on: ['p1'], s: 1 }, { id: 'p3', t: 'Chọn ảnh bìa', a: 'mo', x: 1, y: 2, k: 30, on: ['p1'], s: 0 }, { id: 'p4', t: 'Đọc lại và dàn trang', a: 'gac', x: 2, y: 1, k: 15, on: ['p2', 'p3'], s: 0 }] },
  },
];
/* sc: chung hoặc mã dự án */
export const DOCS = [
  { t: 'Cách bạn muốn được báo cáo', sc: 'chung', by: 'gac', w: 'Hôm qua', b: ['Tóm tắt trước, chi tiết sau.', 'Chỉ hỏi khi có tiền, xoá dữ liệu hoặc đăng công khai.'], from: 'Trò chuyện với Gấc' },
  { t: 'Quy ước đặt tên file', sc: 'chung', by: 'man', w: '18/12', b: ['Chữ thường, không dấu, nối bằng gạch ngang.', 'Mỗi file một việc, tên nói rõ việc đó.'], from: 'Bạn nhập' },
  { t: 'Bảng màu và chữ', sc: 'banh', by: 'gao', w: 'Hôm nay 14:20', b: ['Nền kem, chữ nâu đậm, một màu nhấn cam đất.', 'Tiêu đề dùng chữ có chân, nội dung dùng chữ không chân.', 'Bạn chọn bảng 1 trong ba bảng màu Mơ gửi, vì “ấm và dễ đọc hơn”.'], from: 'Việc “Bảng màu và chữ”' },
  { t: 'Bảng giá bánh 2026', sc: 'banh', by: 'gao', w: 'Hôm nay 11:05', b: ['Bánh kem dâu 16 cm: 320.000 đ', 'Bánh mì bơ tỏi: 35.000 đ', 'Bánh su kem, hộp 6: 72.000 đ'], from: 'Ảnh thực đơn bạn gửi' },
  { t: 'Vì sao không dùng giỏ hàng', sc: 'banh', by: 'gac', w: '21/12', b: ['Khách chỉ đặt một loại bánh mỗi lần.', 'Một form ngắn là đủ, thanh toán khi nhận.'], from: 'Kế hoạch ngày 21/12' },
  { t: 'Địa chỉ và giờ mở cửa', sc: 'banh', by: 'cham', w: '20/12', b: ['Mở cửa 7:00 đến 20:00, nghỉ thứ Hai.'], from: 'Bạn nhập' },
  { t: 'Mười hai nhóm chi tiêu', sc: 'so', by: 'gao', w: 'Hôm nay 09:40', b: ['Nhóm “Khác” luôn nằm cuối.', 'Không quá 12 nhóm để vừa một màn hình.'], from: 'Việc “Danh sách nhóm chi tiêu”' },
  { t: 'Giọng văn của bản tin', sc: 'tin', by: 'gao', w: '19/12', b: ['Thân mật, câu ngắn, xưng “tiệm”.', 'Không dùng chữ “siêu phẩm” hay “đỉnh cao”.'], from: 'Bản tin số trước' },
];
export const SKILLS = [
  { id: 'plan', t: 'Lập kế hoạch', d: 'Chia mục tiêu thành việc nhỏ', k: 'Kỹ năng' }, { id: 'code', t: 'Viết và sửa code', d: 'Đọc, sửa file, chạy lệnh', k: 'Kỹ năng' }, { id: 'image', t: 'Tạo ảnh', d: 'Ảnh minh hoạ, ảnh sản phẩm', k: 'Kỹ năng' }, { id: 'vault', t: 'Ghi Tri thức', d: 'Lưu và sửa tài liệu chung', k: 'Kỹ năng' },
  { id: 'browser', t: 'Trình duyệt', d: 'Mở và bấm thử trang web', k: 'Kết nối' }, { id: 'git', t: 'GitHub', d: 'Tạo nhánh, gửi pull request', k: 'Kết nối' }, { id: 'search', t: 'Tìm trên web', d: 'Tra cứu và trích nguồn', k: 'Kết nối' },
];
export const LOG = [['read', 'Đọc', 'trang/dat-banh.tsx'], ['read', 'Đọc', 'Tri thức: Bảng giá bánh 2026'], ['say', 'Form cần thêm bước chọn giờ nhận. Tiệm mở 7:00 đến 20:00, nên tôi chỉ cho chọn trong khoảng đó.'], ['edit', 'Sửa', 'trang/dat-banh.tsx', '+42 −6'], ['edit', 'Tạo', 'lib/gio-nhan.ts', '+28'], ['run', 'Chạy', 'pnpm test gio-nhan', '6 đạt'], ['say', 'Phần giờ nhận đã chạy đúng. Tiếp theo là báo lỗi khi chọn ngày thứ Hai.'], ['edit', 'Sửa', 'lib/gio-nhan.ts', '+9 −2'], ['run', 'Chạy', 'pnpm test gio-nhan', '7 đạt'], ['read', 'Mở', 'localhost:3000/dat-banh'], ['say', 'Tôi đang bấm thử form trên trình duyệt.']];
export const DIFF = [[' ', 'export function gioNhan(ngay: Date) {'], ['-', '  return taoKhung(0, 24);'], ['+', '  // Tiệm nghỉ thứ Hai'], ['+', '  if (ngay.getDay() === 1) return [];'], ['+', '  return taoKhung(7, 20);'], [' ', '}'], [' ', ''], [' ', 'export function hopLe(don: DonBanh) {'], ['-', '  return !!don.ngay;'], ['+', '  return !!don.ngay'], ['+', '    && gioNhan(don.ngay).includes(don.gio);'], [' ', '}']];
/* trao đổi trong từng việc: [ai nói, nói với ai, nội dung, giờ] */
export const THREADS = {
  t6: [['gac', 'mo', 'Đầu trang chủ cần ảnh bánh thật, một câu giới thiệu và nút Đặt bánh.', '09:12'], ['mo', 'com', 'Mẫu 3 xong: ảnh lớn bên phải, chữ bên trái, nền kem. Nhờ Cốm thử giúp.', '10:40'], ['com', 'mo', 'Trả lại một lỗi: trên điện thoại, nút Đặt bánh bị ảnh che mất.', '10:58'], ['mo', 'com', 'Đã sửa. Ảnh chuyển xuống dưới nút khi màn hình hẹp.', '11:16'], ['com', 'gac', 'Đạt ở cả 4 cỡ màn hình.', '11:24'], ['gac', 'ban', 'Đúng yêu cầu ban đầu, không phát sinh thêm. Mời bạn duyệt.', '11:25']],
  t4: [['gac', 'man', 'Form ngắn: chọn bánh, ngày, giờ nhận, số điện thoại. Không cần giỏ hàng.', '13:02'], ['man', 'gao', 'Tiệm mở cửa giờ nào để tôi giới hạn giờ nhận?', '13:20'], ['gao', 'man', 'Mở 7:00 đến 20:00, nghỉ thứ Hai. Lấy từ mục Địa chỉ và giờ mở cửa.', '13:21'], ['man', 'com', 'Phần chọn giờ đã chạy, nhờ Cốm thử trên điện thoại.', '14:05'], ['com', 'man', 'Ô chọn giờ không mở được ở màn hình 360 px. Tôi đã thử ba cách.', '14:18']],
  t5: [['gac', 'cham', 'So sánh phí của ba đơn vị giao hàng trong nội thành.', '13:30'], ['cham', 'ban', 'Tôi cần mở trang bảng giá bên ngoài, bạn cho phép ở văn phòng nhé.', '13:42']],
};
export const RULES = [['Đọc file trong dự án', 0], ['Sửa file trong nhánh riêng', 0], ['Cài thư viện', 1], ['Mở trang web bên ngoài', 1], ['Gửi email, đăng bài', 1], ['Xoá dữ liệu', 2]];
export const ROLES = [
  { t: 'Viết code', d: 'Viết và sửa code theo việc được giao, tự chạy kiểm tra trước khi gửi.', sk: ['code', 'git', 'browser'] },
  { t: 'Thiết kế', d: 'Vẽ giao diện, chọn ảnh và giữ mọi trang cùng một phong cách.', sk: ['image', 'browser'] },
  { t: 'Viết nội dung', d: 'Viết bài và chỉnh câu chữ theo giọng văn của dự án.', sk: ['vault', 'search'] },
  { t: 'Kiểm thử', d: 'Thử kết quả như một khách hàng, báo lỗi kèm cách làm lại.', sk: ['browser', 'code'] },
  { t: 'Nghiên cứu', d: 'Tìm thông tin bên ngoài, so sánh và ghi rõ nguồn.', sk: ['search', 'browser'] },
];
