// Kỹ năng riêng của từng bot: member chọn trong những skill đã có trên máy, bot mở ra dùng khi làm việc.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { studio } from './studio.mjs';

const API = 'https://github.com/quan-an/api', WEB = 'https://github.com/quan-an/web', T1 = 'API xem thực đơn', GOAL = 'Khách lọc được món chay';
const write = (f, ...lines) => `do: write ${f} ${JSON.stringify(lines.join('\n') + '\n')}`, say = s => 'do: say ' + s, nap = ms => 'do: sleep ' + ms;
const plays = [
  { title: 'Split this goal', steps: [nap(1500), say('Bot Minh có kỹ năng viết API, Bot Lan có kỹ năng dựng giao diện. Tôi chia theo đó.'), nap(2000), 'do: plan ' + JSON.stringify([
    { title: 'API lọc món chay', description: 'Thêm `GET /menu?chay=1`.', teammate: 'Bot Minh', repository: 'quan-an/api', after: [] },
    { title: 'Nút lọc món chay', description: 'Nút bật tắt ở đầu thực đơn, gọi API lọc món.', teammate: 'Bot Lan', repository: 'quan-an/web', after: [1] }])], result: 'Hai việc, giao theo kỹ năng của từng bot.' },
  { title: T1 + '\n', steps: [nap(1200), say('Việc này viết API nên tôi mở kỹ năng `viet-api` ra xem trước.'), nap(1200), 'do: open viet-api', nap(1500), say('Theo đó, danh sách phải chia trang, và lỗi nào cũng có mã kèm một câu cho người dùng.'), nap(1500), write('menu.mjs', "import { dishes } from './dishes.mjs';", '', 'const SIZE = 20;', '', 'export function menu({ page = 1 }) {', "  if (page < 1) return { status: 400, code: 'trang_sai', message: 'Trang này không có.' };", '  const from = (page - 1) * SIZE;', '  return { status: 200, items: dishes.slice(from, from + SIZE), total: dishes.length };', '}'), nap(1000), write('dishes.mjs', "export const dishes = [{ id: 1, name: 'Phở bò', price: 60000 }];"), nap(1200)], result: 'API thực đơn đã xong, viết theo kỹ năng `viet-api`: có chia trang, lỗi có mã và câu báo.' }];

const { web, app, H, w, P, member, cap, is, until, nap: rest, start, finish } = await studio({
  out: 'skills-demo.mp4', plays, repos: [[API, 'main'], [WEB, 'main']], project: { name: 'Quán ăn', template: 'cafe', description: 'Trang web của quán.', workflow: '' },
  people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Backend', shape: 'drop', color: '#4FA39B' } }, { key: 'lan', name: 'Lan', bot: { name: 'Bot Lan', role: 'Frontend', shape: 'leaf', color: '#A794D6' } }],
  intro: ['Kỹ năng riêng cho từng bot', 'Chọn trong những skill đã có trên máy.\nQuay với bot giả, trên hệ thống thật'], outro: ['App chỉ chọn, không tạo skill', 'Cài hoặc tạo skill bằng Claude Code như bình thường\nNội dung skill nằm lại trên máy member'],
});
/* mọi máy trong video dùng chung một thư mục nhà, nên cùng thấy một danh sách */
if (process.env.SNAP) { await app.lan.click('Sửa Bot Lan', 500); await app.lan.click('Chọn kỹ năng', 600); await app.lan.snap('app-empty'); await app.lan.click('Quay lại'); await app.lan.click('Quay lại'); }
for (const [name, about] of [['dung-giao-dien', 'Cách dựng màn hình của đội: khoảng cách, màu, trạng thái trống và lỗi.'], ['viet-api', 'Cách viết API của đội: chia trang, mã lỗi, câu báo cho người dùng.'], ['viet-test', 'Viết test cho trường hợp dễ hỏng trước, test cho trường hợp bình thường sau.'], ['xem-lai-code', 'Đọc lại thay đổi trước khi nộp và bỏ phần thừa.']]) { const d = join(w.home, '.claude/skills', name); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'SKILL.md'), `---\nname: ${name}\ndescription: ${about}\n---\nLàm theo cách của đội.\n`); }
await web.to(H + '/team'); await web.see('Bot trong dự án'); await rest(1500); await start();

cap('Bot vào dự án thì app hỏi một câu', 'Đồng ý một lần, từ đó bot tự nhận việc trong dự án này', 'app', 'minh'); await rest(4600); await app.minh.snap('app-ask'); await app.minh.click('Để bot tự làm', 1500); await until('bật', async () => (await member.minh.view()).auto.length); await member.lan.call('set_auto', { project: P, on: true });
cap('Mở bot cần thêm kỹ năng', 'Trong app trên máy của member, không phải trên web', 'app', 'minh'); await rest(1200); await app.minh.click('Sửa Bot Minh', 1300); await app.minh.snap('app-bot'); await app.minh.click('Chọn kỹ năng', 1500);
cap('Chọn trong những skill đã có trên máy', 'App đọc thư mục ~/.claude/skills. Bật skill nào, bot dùng được skill đó', 'app', 'minh'); await rest(1500); await app.minh.click('viet-api', 1000); await app.minh.click('viet-test', 1400); await until('chọn', async () => (await member.minh.view()).bots[0].skills.length === 2); await app.minh.snap('app-skills'); await app.minh.click('Quay lại', 1000); await app.minh.snap('app-bot-2'); await app.minh.click('Lưu', 600);
cap('Bot khác có kỹ năng khác', 'Mỗi bot chỉ có những skill được chọn cho nó', 'app', 'lan'); await rest(500); await app.lan.click('Sửa Bot Lan', 800); await app.lan.click('Chọn kỹ năng', 900); await app.lan.click('dung-giao-dien', 1300); await app.lan.click('Quay lại', 500); await app.lan.click('Lưu', 500);
cap('Web thấy bot nào giỏi gì', 'Chỉ có tên và mô tả. Nội dung skill không rời máy member', 'web', 'lan'); await rest(500); await web.click('Bot Minh', 2600); await web.snap('web-bot');
cap('Giao một việc viết API', 'Không cần nhắc bot dùng skill nào', 'web', 'minh'); await web.click('Văn phòng', 1200); await web.click('Bot Minh', 500); await web.type('css:.ask input', T1); await web.click('css:.ask .go', 700); await until('việc tới', async () => (await member.minh.view()).tasks.length);
cap('Bot Minh tự nhận việc và mở đúng kỹ năng', 'Nhật ký ghi lại kỹ năng nào đã được mở', 'app', 'minh'); await app.minh.click('Bot Minh', 500); await is(T1, 'review'); await rest(1500); await app.minh.snap('app-log');
cap('Code làm đúng cách của đội', 'Có chia trang, lỗi có mã và câu báo, như trong skill', 'web', 'minh'); await web.click('Việc', 700); await web.click(T1, 1200); await web.click('Code thay đổi', 3200); await web.snap('web-diff');
cap('Giao mục tiêu cho cả đội', 'Chỉ nói điều bạn muốn có', 'web', 'lan'); await web.click('Văn phòng', 1200); await web.click('Cả đội', 500); await web.type('css:.ask input', GOAL); await web.click('css:.ask .go', 700); await until('mục tiêu tới', async () => (await w.state()).tasks.some(t => t.title === GOAL));
{ const who = (await w.state()).tasks.find(t => t.title === GOAL).botId, k = (await member.minh.view()).bots.some(b => b.id === who) ? 'minh' : 'lan'; cap('Bot chia việc nhìn kỹ năng của cả đội', 'Nó thấy tên và mô tả skill của từng bot', 'app', k); if (k === 'minh') await app[k].click('Quay lại', 300); await app[k].click(k === 'minh' ? 'Bot Minh' : 'Bot Lan', 500); await is(GOAL, 'review'); await rest(1200); }
cap('Việc được chia theo kỹ năng', 'API cho Bot Minh, giao diện cho Bot Lan', 'web', 'lan'); await web.click('Việc', 700); await web.click(GOAL, 900); await web.see('Duyệt và giao việc'); await rest(3500); await web.snap('web-plan');
await finish();
