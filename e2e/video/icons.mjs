// Icon kính ở các màn đầu tiên: đăng ký, đặt tên dự án, danh sách dự án, đăng nhập, chưa có bot, thêm bot trong app.
import { studio } from './studio.mjs';

const { web, app, w, member, cap, until, nap: rest, start, finish } = await studio({
  out: 'icons-demo.mp4', fresh: true, people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Backend' } }],
  intro: ['Icon mới cho các màn đầu tiên', 'Mỗi màn một hình, một màu'], outro: ['Năm icon kính', 'Đăng ký, đăng nhập, đặt tên dự án, văn phòng và bot'],
});
const field = n => `css:.fs label:nth-of-type(${n}) input`, minh = app.minh, size = height => web.cdp('Emulation.setDeviceMetricsOverride', { width: 1360, height, deviceScaleFactor: 1, mobile: false });
const LOGIN = { email: 'chu@quan-an.vn', password: 'pho4' };
await start();

cap('Đăng ký', 'Người và dấu cộng', 'web', 'minh'); await rest(1600); await web.snap('register');
/* màn thấp: icon ẩn đi, thẻ vẫn nằm trọn */
if (process.env.SNAP) { await size(640); await web.snap('register-low'); await size(850); }
await web.type(field(1), LOGIN.email); await web.type(field(2), LOGIN.password); await web.type(field(3), LOGIN.password); await web.click('Đăng ký', 300); await web.see('Nhấn Enter để tiếp tục');
cap('Đặt tên dự án', 'Thư mục và cây bút', 'web', 'minh'); await rest(1600); await web.snap('name'); await web.type('css:.nmx', 'Quán ăn'); await rest(600); await web.key('Enter', 300); await web.see('Chọn văn phòng');
cap('Chọn văn phòng', 'Đã có ảnh từng phòng nên không thêm icon', 'web', 'minh'); await rest(1600); await web.key('Enter', 300); await until('vào dự án', () => web.js(`location.pathname.startsWith('/p/')`)); const H = w.URL + await web.js('location.pathname');
cap('Chưa có bot để giao việc', 'Bot đá cuội, giống nhân vật trong văn phòng', 'web', 'minh'); await w.web('POST', '/auth/sign-in/email', LOGIN); await w.web('PUT', H.replace(`${w.URL}/p/`, '/projects/'), { name: 'Quán ăn', description: '', workflow: '', repos: [{ url: 'https://github.com/quan-an/web', branch: 'main' }] });
await web.to(H + '/tasks/new'); await web.see('Dự án chưa có bot nào'); await rest(2200); await web.snap('no-bot');
cap('Danh sách dự án', 'Căn phòng nhìn chéo ở ô Tạo dự án', 'web', 'minh'); await web.to(w.URL); await web.see('Chọn từ văn phòng mẫu'); await rest(2400); await web.snap('projects');
cap('Đăng nhập', 'Ổ khóa', 'web', 'minh'); await web.click('Đăng xuất', 300); await until('màn đăng nhập', () => web.js(`document.querySelector('.card h2')?.innerText==='Đăng nhập'`)); await rest(2200); await web.snap('login');
cap('Thêm bot trong deskmate-client', 'Icon bot nằm ở dòng Thêm bot', 'app', 'minh'); await member.minh.connect('Minh', { name: 'Bot Minh', role: 'Backend', shape: 'drop', color: '#4FA39B' }); await minh.see('Thêm bot'); await rest(2600); await minh.snap('app-bots');
await finish();
