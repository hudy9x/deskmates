// Một bot làm ở nhiều dự án: thêm từ trang của bot, chọn chỗ để code một lần, rồi bot tự làm ở cả hai nơi.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { studio } from './studio.mjs';

const API = 'https://github.com/quan-an/api', FLOWER = 'https://github.com/tiem-hoa/web', T1 = 'Trang giới thiệu tiệm hoa', T2 = 'API giờ mở cửa';
const write = (f, ...lines) => `do: write ${f} ${JSON.stringify(lines.join('\n') + '\n')}`, say = s => 'do: say ' + s, nap = ms => 'do: sleep ' + ms;
const plays = [
  { title: T1, steps: [nap(1500), say('Đây là dự án **Tiệm hoa**. Tôi đọc mô tả của dự án này rồi mới viết.'), nap(1800), write('gioi-thieu.html', '<h1>Tiệm hoa Mùa Xuân</h1>', '<p>Hoa tươi mỗi sáng, giao trong ngày.</p>'), nap(1500)], result: 'Trang giới thiệu đã xong.' },
  { title: T2, steps: [nap(1500), say('Việc này của dự án **Quán ăn**, code nằm ở repo khác.'), nap(1800), write('hours.mjs', "export const hours = { open: '07:00', close: '22:00' };"), nap(1500)], result: 'API giờ mở cửa đã xong.' }];

const { web, app, H, w, P, member, cap, is, until, nap: rest, start, finish } = await studio({
  out: 'projects-demo.mp4', plays, repos: [[API, 'main']], project: { name: 'Quán ăn', template: 'cafe', description: 'Trang web của quán.', workflow: '' },
  people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Làm web', shape: 'drop', color: '#4FA39B' } }],
  intro: ['Một bot, nhiều dự án', 'Thêm bot vào dự án khác ngay trên trang của bot.\nQuay với bot giả, trên hệ thống thật'], outro: ['Dùng lại bot ở bao nhiêu dự án cũng được', 'Mỗi repo chỉ chọn chỗ để code một lần trên mỗi máy\nMỗi bot làm một việc một lúc'],
});
const minh = app.minh;
appendFileSync(join(w.home, '.gitconfig'), `[url "file://${w.dir}/remote/giao-dien.git"]\n\tinsteadOf = ${FLOWER}\n`);
await member.minh.call('set_auto', { project: P, on: true });
const B = await w.project({ name: 'Tiệm hoa', template: 'garden', description: 'Trang bán hoa.', workflow: '', repos: [{ url: FLOWER, branch: 'main' }] });
await web.to(H + '/team'); await web.see('Bot trong dự án'); await rest(1500); await start();

cap('Bot Minh đang ở dự án Quán ăn', 'Mở trang của bot để xem nó đang làm ở đâu', 'web', 'minh'); await rest(2000); await web.click('Bot Minh', 1800); await web.see('Dự án'); await web.snap('bot');
cap('Thêm vào dự án khác ngay tại đây', 'Không cần chọn thư mục. Thư mục đi theo repo, không đi theo bot', 'web', 'minh'); await rest(900); await web.click('Thêm vào dự án khác', 1500); await web.snap('bot-open'); await web.click('Thêm vào Tiệm hoa', 300); await until('vào Tiệm hoa', async () => (await member.minh.view()).projects.length === 2); await rest(2200); await web.snap('bot-two');
cap('App hỏi lại cho dự án mới', 'Bot tự làm được bật riêng cho từng dự án, trên máy của member', 'app', 'minh'); await minh.see('Để bot tự làm ở'); await rest(2800); await minh.snap('app-ask'); await minh.click('Để bot tự làm', 1400); await until('bật', async () => (await member.minh.view()).auto.includes(B));
cap('Giao việc ở Tiệm hoa', 'Vẫn là Bot Minh, trong văn phòng của dự án thứ hai', 'web', 'minh'); await web.to(`${w.URL}/p/${B}`); await web.see('Tiệm hoa'); await rest(2600); await web.click('Bot Minh', 600); await web.type('css:.ask input', T1); await web.click('css:.ask .go', 700); await until('việc tới', async () => (await member.minh.view()).tasks.some(t => t.title === T1));
cap('Repo mới thì app hỏi code nằm ở đâu', 'Chỉ hỏi một lần cho mỗi repo. Chưa có code thì app tải về giúp', 'app', 'minh'); await rest(900); await minh.click(T1, 1400); await minh.click('Nhận việc', 700); await minh.see('Code nằm ở đâu?'); await rest(2400); await minh.snap('app-folder'); await minh.click('Chưa có code?', 500);
cap('Bot Minh tự nhận việc', 'Bot làm trong bản code riêng của việc này', 'app', 'minh'); await is(T1, 'working', 'review'); await rest(1200); await is(T1, 'review'); await rest(1600); await minh.snap('app-done');
cap('Quay lại Quán ăn, giao việc tiếp', 'Repo này app đã biết, nên bot làm ngay', 'web', 'minh'); await web.to(H); await web.see('Quán ăn'); await rest(2400); await web.click('Bot Minh', 600); await web.type('css:.ask input', T2); await web.click('css:.ask .go', 700); await is(T2, 'working', 'review');
cap('Không phải hỏi gì thêm', 'Hai dự án, hai repo, cùng một bot', 'app', 'minh'); await minh.click('Quay lại', 500); await minh.click('Bot Minh', 500); await is(T2, 'review'); await rest(3000); await minh.snap('app-second');
await finish();
