// Claude Code cũ: app chặn và nhắc cập nhật, cập nhật xong thì thông báo tự đổi.
import { join } from 'node:path';
import { studio } from './studio.mjs';

const API = 'https://github.com/quan-an/api', T1 = 'Đổi tên món phở', T2 = 'Thêm món chè';
const write = (f, ...lines) => `do: write ${f} ${JSON.stringify(lines.join('\n') + '\n')}`;
const plays = [{ title: T1 + '\n', steps: ['do: sleep 1500', 'do: say Việc nhỏ, chỉ đổi một chỗ.', write('dishes.mjs', "export const dishes = ['Phở bò tái', 'Bún chả'];"), 'do: sleep 2500'], result: 'Đã đổi tên món.' }, { title: T2 + '\n', steps: ['do: sleep 1500', write('desserts.mjs', "export const desserts = ['Chè đậu xanh'];"), 'do: sleep 1500'], result: 'Đã thêm món.' }];
const { w, web, app, H, cap, is, until, nap: rest, start, finish } = await studio({
  out: 'cli-update-demo.mp4', port: 18860, plays, repos: [[API, 'main']], project: { name: 'Quán ăn', template: 'cafe', description: 'Trang web của quán.', workflow: '' },
  people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Backend', shape: 'drop', color: '#4FA39B' } }],
  intro: ['Nhắc cập nhật Claude Code', 'Bản quá cũ thì bot không chạy, thiếu chức năng thì được nhắc.\nQuay với bot giả, trên hệ thống thật'], outro: ['Cập nhật bằng một lệnh', 'claude update'],
});
/* giả máy đang cài bản cũ, rồi đổi số là giả lệnh claude update */
const version = v => w.write(join(w.dir, 'fake/version'), v), m = app.minh;
version('2.1.100');
await web.to(H); await web.see('Quán ăn'); await rest(1500); await start();

cap('Giao việc như bình thường', 'Máy của Minh đang cài Claude Code bản cũ', 'web', 'minh'); await web.click('Văn phòng', 1000); await web.click('Bot Minh', 500); await web.type('css:.ask input', T1); await web.click('css:.ask .go', 900);
cap('App không cho chạy bản quá cũ', 'Bấm nhận việc thì báo rõ cần làm gì', 'app', 'minh'); await m.click('Bot Minh', 1200); await m.click('Nhận việc', 1000); await m.see('cần cập nhật'); await rest(2500);
cap('Thông báo nằm sẵn ở màn chính', 'Ghi bản đang dùng và lệnh để cập nhật', 'app', 'minh'); await m.click('Quay lại', 700); await m.see('Claude Code cần cập nhật'); await m.snap('old'); await rest(3200);
cap('Cập nhật được một phần', 'Bot chạy được, nhưng app vẫn nhắc vì chưa đủ chức năng', 'app', 'minh'); version('2.1.300'); await m.click('Bot Minh', 900); await m.click('Nhận việc', 1500); await m.click('Quay lại', 700); await m.see('Nên cập nhật Claude Code'); await m.snap('partial'); await rest(3500);
cap('Cập nhật đủ thì thông báo tự tắt', 'App xem lại mỗi phút và trước mỗi lần bot chạy', 'web', 'minh'); version('2.1.345'); await is(T1, 'review'); await web.click('Văn phòng', 1000); await web.click('Bot Minh', 500); await web.type('css:.ask input', T2); await web.click('css:.ask .go', 900);
cap('Bot làm việc bình thường', 'Không còn lời nhắc nào', 'app', 'minh'); await m.click('Bot Minh', 900); await m.click('Nhận việc', 1200); await is(T2, 'review'); await rest(1200); await m.click('Quay lại', 900); await until('hết nhắc', () => m.js('!document.body.innerText.includes("cập nhật Claude Code")')); await rest(2500); await m.snap('fixed');
await finish();
