// Dữ liệu ví dụ
export const AGENTS = [
  { id: 'gac', name: 'Gấc', role: 'Điều phối', shape: 'pebble', color: '#CF6A43', acc: '', h: 'Claude Code', m: 'Opus 5.6', cost: 0.82, skills: ['plan', 'vault'], plan: [['whiteboard', 'Chia việc trang Đặt bánh', 15], ['kanban', 'Chuyển việc sang cột Duyệt', 9]] },
  { id: 'man', name: 'Mận', role: 'Viết code', shape: 'drop', color: '#A794D6', acc: 'phones', h: 'Claude Code', m: 'Sonnet 5.6', cost: 1.46, skills: ['code', 'git', 'browser'], plan: [['desk', 'Viết form đặt bánh', 26], ['shelf', 'Tìm kỹ năng nén ảnh', 7]] },
  { id: 'mo', name: 'Mơ', role: 'Thiết kế', shape: 'leaf', color: '#E9A453', acc: '', h: 'Claude Code', m: 'Opus 5.6', cost: 0.64, skills: ['image', 'browser'], plan: [['design', 'Vẽ đầu trang chủ, mẫu 3', 16], ['whiteboard', 'Góp ý bố cục', 8]] },
  { id: 'gao', name: 'Gạo', role: 'Giữ tri thức', shape: 'grain', color: '#EFE6D5', acc: '', h: 'Claude Code', m: 'Haiku 5.5', cost: 0.09, skills: ['vault', 'search'], plan: [['vault', 'Ghi lại quyết định bảng màu', 14], ['design', 'Đối chiếu ảnh với thực đơn', 8]] },
  { id: 'com', name: 'Cốm', role: 'Kiểm thử', shape: 'tall', color: '#9FB765', acc: 'glasses', h: 'Codex', m: 'Mặc định', cost: 0.38, skills: ['browser', 'code'], plan: [['kanban', 'Kiểm thử thẻ Đầu trang chủ', 13], ['shelf', 'Đọc hướng dẫn kiểm thử', 9]] },
  { id: 'cham', name: 'Chàm', role: 'Nghiên cứu', shape: 'bun', color: '#3350BE', acc: '', h: 'Codex', m: 'Mặc định', cost: 0.21, skills: ['search', 'browser'], plan: [['gate', 'Chờ bạn cho phép mở web', 22, 'wait'], ['sofa', 'Đang nghỉ', 10]] },
];
export const TASKS = [
  { id: 't1', c: 0, t: 'Trang Thực đơn', d: 'Lấy giá từ Két tri thức', a: 'man' }, { id: 't2', c: 0, t: 'Ảnh bánh mùa Tết', d: '8 ảnh, nền sáng', a: 'mo' }, { id: 't3', c: 0, t: 'Câu hỏi thường gặp', d: '', a: 'gao' },
  { id: 't4', c: 1, t: 'Form đặt bánh', d: 'Còn bước chọn giờ nhận', a: 'man', p: .6 }, { id: 't5', c: 1, t: 'So sánh phí giao hàng', d: 'Đang chờ cấp quyền', a: 'cham', p: .3, w: 1 },
  { id: 't6', c: 2, t: 'Đầu trang chủ', d: 'Mơ làm, Cốm đã kiểm thử', a: 'mo', you: 1 }, { id: 't7', c: 2, t: 'Bài giới thiệu tiệm', d: 'Gấc đang đọc lại', a: 'gao' },
  { id: 't8', c: 3, t: 'Bảng màu và chữ', d: '', a: 'mo' }, { id: 't9', c: 3, t: 'Khởi tạo dự án', d: '', a: 'man' },
];
export const COLS = ['Chờ', 'Đang làm', 'Duyệt', 'Xong'];
export const REQS = [
  { a: 'cham', t: 'mở một trang web bên ngoài', c: 'https://phi-giao-hang.example/bang-gia', why: 'Cần bảng phí mới nhất để so sánh ba đơn vị giao hàng.', risk: 'Chỉ đọc trang, không gửi dữ liệu của bạn.' },
  { a: 'man', t: 'cài thêm một thư viện', c: 'pnpm add sharp', why: 'Nén ảnh bánh trước khi đăng để trang tải nhanh hơn.', risk: 'Thay đổi package.json và lockfile trong nhánh form-dat-banh.' },
  { a: 'gao', t: 'sửa một mục trong Két tri thức', c: 'Bảng giá bánh 2026', why: 'Giá bánh kem dâu trong ảnh thực đơn khác với mục đang lưu.', risk: 'Bản cũ vẫn được giữ trong lịch sử.' },
];
export const PLAN = [
  { id: 'p1', t: 'Tìm hiểu ba tiệm tương tự', a: 'cham', x: 0, y: 1, k: 40 }, { id: 'p2', t: 'Vẽ trang chủ và trang đặt', a: 'mo', x: 1, y: 0, k: 120, on: ['p1'] }, { id: 'p3', t: 'Viết nội dung', a: 'gao', x: 1, y: 2, k: 30, on: ['p1'] },
  { id: 'p4', t: 'Dựng website', a: 'man', x: 2, y: 1, k: 260, on: ['p2', 'p3'] }, { id: 'p5', t: 'Kiểm thử trên máy và điện thoại', a: 'com', x: 3, y: 1, k: 70, on: ['p4'] },
];
export const DOCS = [
  { t: 'Bảng màu và chữ', g: 'Quyết định', by: 'gao', w: 'Hôm nay 14:20', b: ['Nền kem, chữ nâu đậm, một màu nhấn cam đất.', 'Tiêu đề dùng chữ có chân, nội dung dùng chữ không chân.', 'Bạn chọn bảng 1 trong ba bảng màu Mơ gửi, vì “ấm và dễ đọc hơn”.'], from: 'Việc “Bảng màu và chữ”' },
  { t: 'Bảng giá bánh 2026', g: 'Dự án', by: 'gao', w: 'Hôm nay 11:05', b: ['Bánh kem dâu 16 cm: 320.000 đ', 'Bánh mì bơ tỏi: 35.000 đ', 'Bánh su kem, hộp 6: 72.000 đ'], from: 'Ảnh thực đơn bạn gửi' },
  { t: 'Cách bạn muốn được báo cáo', g: 'Về bạn', by: 'gac', w: 'Hôm qua', b: ['Tóm tắt trước, chi tiết sau.', 'Chỉ hỏi khi có tiền, xoá dữ liệu hoặc đăng công khai.'], from: 'Trò chuyện với Gấc' },
  { t: 'Giọng văn của tiệm', g: 'Dự án', by: 'gao', w: 'Hôm qua', b: ['Thân mật, câu ngắn, xưng “tiệm”.', 'Không dùng chữ “siêu phẩm” hay “đỉnh cao”.'], from: 'Việc “Bài giới thiệu tiệm”' },
  { t: 'Vì sao không dùng giỏ hàng', g: 'Quyết định', by: 'gac', w: '21/12', b: ['Khách chỉ đặt một loại bánh mỗi lần.', 'Một form ngắn là đủ, thanh toán khi nhận.'], from: 'Kế hoạch ngày 21/12' },
  { t: 'Địa chỉ và giờ mở cửa', g: 'Dự án', by: 'cham', w: '20/12', b: ['Mở cửa 7:00 đến 20:00, nghỉ thứ Hai.'], from: 'Bạn nhập' },
];
export const SKILLS = [
  { id: 'plan', t: 'Lập kế hoạch', d: 'Chia mục tiêu thành việc nhỏ', k: 'Kỹ năng' }, { id: 'code', t: 'Viết và sửa code', d: 'Đọc, sửa file, chạy lệnh', k: 'Kỹ năng' }, { id: 'image', t: 'Tạo ảnh', d: 'Ảnh minh hoạ, ảnh sản phẩm', k: 'Kỹ năng' }, { id: 'vault', t: 'Ghi Két tri thức', d: 'Lưu và sửa tài liệu chung', k: 'Kỹ năng' },
  { id: 'browser', t: 'Trình duyệt', d: 'Mở và bấm thử trang web', k: 'Kết nối' }, { id: 'git', t: 'GitHub', d: 'Tạo nhánh, gửi pull request', k: 'Kết nối' }, { id: 'search', t: 'Tìm trên web', d: 'Tra cứu và trích nguồn', k: 'Kết nối' },
];
export const LOG = [['read', 'Đọc', 'trang/dat-banh.tsx'], ['read', 'Đọc', 'Két tri thức: Bảng giá bánh 2026'], ['say', 'Form cần thêm bước chọn giờ nhận. Tiệm mở 7:00 đến 20:00, nên tôi chỉ cho chọn trong khoảng đó.'], ['edit', 'Sửa', 'trang/dat-banh.tsx', '+42 −6'], ['edit', 'Tạo', 'lib/gio-nhan.ts', '+28'], ['run', 'Chạy', 'pnpm test gio-nhan', '6 đạt'], ['say', 'Phần giờ nhận đã chạy đúng. Tiếp theo là báo lỗi khi chọn ngày thứ Hai.'], ['edit', 'Sửa', 'lib/gio-nhan.ts', '+9 −2'], ['run', 'Chạy', 'pnpm test gio-nhan', '7 đạt'], ['read', 'Mở', 'localhost:3000/dat-banh'], ['say', 'Tôi đang bấm thử form trên trình duyệt.']];
export const DIFF = [[' ', 'export function gioNhan(ngay: Date) {'], ['-', '  return taoKhung(0, 24);'], ['+', '  // Tiệm nghỉ thứ Hai'], ['+', '  if (ngay.getDay() === 1) return [];'], ['+', '  return taoKhung(7, 20);'], [' ', '}'], [' ', ''], [' ', 'export function hopLe(don: DonBanh) {'], ['-', '  return !!don.ngay;'], ['+', '  return !!don.ngay'], ['+', '    && gioNhan(don.ngay).includes(don.gio);'], [' ', '}']];
export const STEPS = [['gac', 'Giao việc cho Mơ', 'Đầu trang chủ cần ảnh bánh thật, một câu giới thiệu và nút Đặt bánh.', '09:12'], ['mo', 'Gửi mẫu 3', 'Ảnh lớn bên phải, chữ bên trái, nền kem.', '10:40'], ['com', 'Kiểm thử, trả lại một lỗi', 'Trên điện thoại, nút Đặt bánh bị ảnh che mất.', '10:58'], ['mo', 'Sửa xong', 'Ảnh chuyển xuống dưới nút khi màn hình hẹp.', '11:16'], ['com', 'Kiểm thử đạt', 'Đã thử ở 4 cỡ màn hình.', '11:24'], ['gac', 'Chuyển cho bạn duyệt', 'Đúng yêu cầu ban đầu, không phát sinh thêm.', '11:25']];
export const RULES = [['Đọc file trong dự án', 0], ['Sửa file trong nhánh riêng', 0], ['Cài thư viện', 1], ['Mở trang web bên ngoài', 1], ['Gửi email, đăng bài', 1], ['Xoá dữ liệu', 2]];
export const TEMPLATES = [
  { t: 'Studio nhỏ', d: '3 thành viên, hợp để thử', cells: [[0, 0], [1, 0]], crew: ['gac', 'man', 'gao'], layout: [['rug', 6, 3.6, 0], ['whiteboard', .9, 3.6, 1], ['desk', 6, 3.9, 0], ['chair', 6.45, 2.75, 0], ['kanban', 9.6, .5, 0], ['shelf', 3.6, .6, 0], ['plant', .8, .8, 0], ['pouf', 10.4, 4.4, 0]] },
  { t: 'Đội sản phẩm', d: '6 thành viên, đủ mọi khu', crew: ['gac', 'man', 'mo', 'gao', 'com', 'cham'] },
  { t: 'Xưởng sáng tạo', d: '4 thành viên, nhiều chỗ thiết kế', cells: [[0, 0], [1, 0], [0, 1]], crew: ['gac', 'mo', 'gao', 'cham'], layout: [['design', 3.6, .75, 0], ['design', 7.6, .75, 0], ['table', 7.6, 4, 0], ['whiteboard', .9, 5, 1], ['sofa', 1, 9.6, 1], ['lamp', .7, 7.6, 0], ['rug', 3.2, 9.4, 1], ['plant', 11.2, 1, 0], ['vault', 4.7, 7.4, 0], ['cabinet', .6, 1.9, 1]] },
];
