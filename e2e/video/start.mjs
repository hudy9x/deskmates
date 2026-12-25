// Bắt đầu từ con số không: đăng ký, tạo dự án, kết nối máy, tạo bot, bot vào dự án.
import { studio } from './studio.mjs';

const { web, app, w, member, cap, until, nap: rest, start, finish } = await studio({
  out: 'start-demo.mp4', fresh: true, people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Backend' } }],
  intro: ['Bắt đầu với Virtual Office', 'Từ đăng ký tới lúc bot vào dự án.\nQuay trên hệ thống thật, server trống'], outro: ['Bot đã sẵn sàng', 'Thêm repo trong Cài đặt dự án, rồi giao việc\nMỗi member chỉ kết nối một lần trên máy của mình'],
});
const field = n => `css:.fs label:nth-of-type(${n}) input`, minh = app.minh;
await start();

cap('Đăng ký', 'Email và mật khẩu từ 4 ký tự. Mở ngay trên máy chạy server thì không cần mã', 'web', 'minh'); await rest(900); await web.type(field(1), 'chu@quan-an.vn'); await web.type(field(2), 'pho4'); await web.type(field(3), 'pho4'); await rest(500); await web.snap('register'); await web.click('Đăng ký', 300); await web.see('Nhấn Enter để tiếp tục');
cap('Tạo dự án, bước 1: đặt tên', 'Gõ tên rồi nhấn Enter', 'web', 'minh'); await rest(1300); await web.type('css:.nmx', 'Quán ăn'); await rest(700); await web.snap('name'); await web.key('Enter', 300); await web.see('Chọn văn phòng');
cap('Bước 2: chọn văn phòng', 'Studio được chọn sẵn. Đổi bằng chuột hoặc phím mũi tên, rồi nhấn Enter', 'web', 'minh'); await rest(1900); for (let i = 0; i < 3; i++) await web.key('ArrowRight', 750); await rest(600); await web.snap('office'); await web.key('Enter', 300); await until('vào dự án', () => web.js(`location.pathname.startsWith('/p/')`)); const H = w.URL + await web.js('location.pathname');
cap('Văn phòng chưa có bot', 'Bot chạy trên máy của member, nên cần kết nối máy trước', 'web', 'minh'); await rest(3200); await web.snap('empty'); await web.click('Kết nối máy', 300); await web.see('Nhập vào app');
cap('Trang Kết nối máy', 'Bên trái là 4 bước có nút tải app. Bên phải là địa chỉ và mã đội', 'web', 'minh'); await rest(2600); await web.snap('connect'); await web.scroll('main', 600, 2600); await web.scroll('main', 0, 1100);
cap('Chép một lần, gửi một tin nhắn', 'Tin nhắn có sẵn link tải app, địa chỉ và mã đội', 'web', 'minh'); await rest(700); await web.click('Chép cả hai', 300); await web.see('Đã chép'); await rest(1500); const text = await web.js('navigator.clipboard.readText()');
cap('Member dán vào app Desktop Client', 'Dán vào một ô bất kỳ, app tự tách địa chỉ và mã', 'app', 'minh'); await rest(900); await minh.paste('css:[aria-label="Địa chỉ web"]', text); await rest(1200); await minh.type('css:[aria-label="Tên bạn"]', 'Minh'); await rest(500); await minh.snap('app-join'); await minh.click('Kết nối', 300); await minh.see('Tạo bot của bạn');
cap('Tạo bot', 'Chọn dáng, màu, tên và phần bot phụ trách', 'app', 'minh'); await rest(1100); await minh.click('Hình dáng sau', 700); await minh.click('Màu #4FA39B', 800); await minh.type('css:[aria-label="Phụ trách"]', 'Backend'); await rest(500); await minh.snap('app-bot'); await minh.click('Tạo bot', 300); await until('có bot', async () => (await member.minh.view()).bots.length);
cap('Thêm bot vào dự án', 'Bot mới nằm sẵn ở mục Đội, bấm Thêm là xong', 'web', 'minh'); await rest(900); await web.click('Đội', 300); await web.see('Chờ vào dự án'); await rest(1500); await web.snap('hire'); await web.click('Thêm Bot Minh', 300); await until('vào dự án', async () => (await member.minh.view()).projects.length);
cap('App hỏi một câu', 'Đồng ý thì từ giờ bot tự nhận việc trong dự án này', 'app', 'minh'); await minh.see('Để bot tự làm ở'); await rest(3200); await minh.snap('app-ask'); await minh.click('Để bot tự làm', 1400);
cap('Bot đã vào văn phòng', 'Thêm repo trong Cài đặt dự án nữa là giao việc được', 'web', 'minh'); await web.click('Văn phòng', 4200); await web.snap('done');
await finish();
