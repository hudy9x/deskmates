// Model riêng của từng bot: member chọn trong app, nhật ký ghi bot đã dùng model nào.
import { studio } from './studio.mjs';

const API = 'https://github.com/quan-an/api', T1 = 'Đổi tên món phở', T2 = 'API đặt bàn';
const write = (f, ...lines) => `do: write ${f} ${JSON.stringify(lines.join('\n') + '\n')}`, say = s => 'do: say ' + s, nap = ms => 'do: sleep ' + ms;
const plays = [
  { title: T1 + '\n', steps: [nap(1200), say('Việc nhỏ, chỉ đổi một chỗ.'), nap(1000), write('dishes.mjs', "export const dishes = ['Phở bò tái', 'Bún chả'];")], result: 'Đã đổi tên món.' },
  { title: T2 + '\n', steps: [nap(1500), say('Tôi viết API rồi thêm test cho trường hợp trùng giờ.'), nap(1500), write('booking.mjs', 'export const book = (table, time) => ({ table, time });'), nap(1500)], result: 'Khách đặt được bàn, trùng giờ thì báo lỗi.' },
];
const { web, app, H, P, member, cap, is, until, nap: rest, start, finish } = await studio({
  out: 'models-demo.mp4', plays, repos: [[API, 'main']], project: { name: 'Quán ăn', template: 'cafe', description: 'Trang web của quán.', workflow: '' },
  people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Việc nhỏ', shape: 'drop', color: '#4FA39B' } }, { key: 'lan', name: 'Lan', bot: { name: 'Bot Lan', role: 'Backend', shape: 'leaf', color: '#A794D6' } }],
  intro: ['Chọn model cho từng bot', 'Opus, Sonnet hoặc Haiku.\nQuay với bot giả, trên hệ thống thật'], outro: ['Mỗi bot một model', 'Việc khó dùng model mạnh, việc nhỏ dùng model nhẹ'],
});
for (const k of ['minh', 'lan']) await member[k].call('set_auto', { project: P, on: true });
const give = async (bot, t) => { await web.click('Văn phòng', 1000); await web.click(bot, 500); await web.type('css:.ask input', t); await web.click('css:.ask .go', 700); };
await web.to(H); await web.see('Quán ăn'); await rest(1500); await start();

cap('Mở bot muốn đổi model', 'Trong app trên máy của member, vì bot dùng gói Claude của họ', 'app', 'minh'); await rest(1200); await app.minh.click('Sửa Bot Minh', 1500); await app.minh.snap('app-default');
cap('Chọn model', 'Bot Minh lo việc nhỏ nên dùng Haiku', 'app', 'minh'); await rest(700); await app.minh.click('Sonnet', 1300); await app.minh.snap('app-sonnet'); await app.minh.click('Haiku', 1600); await app.minh.click('Lưu', 900); await until('lưu', async () => Object.values((await member.minh.view()).models)[0] === 'haiku');
cap('Bot khác dùng model khác', 'Bot Lan viết backend nên dùng Opus', 'app', 'lan'); await rest(500); await app.lan.click('Sửa Bot Lan', 900); await app.lan.click('Opus', 1500); await app.lan.click('Lưu', 700);
cap('Giao việc như bình thường', 'Người giao việc không cần biết bot dùng model gì', 'web', 'minh'); await give('Bot Minh', T1); await rest(800); await give('Bot Lan', T2);
cap('Nhật ký ghi rõ model đã dùng', 'Lấy từ chính Claude Code, không phải từ cài đặt', 'app', 'minh'); await app.minh.click('Bot Minh', 900); await is(T1, 'review'); await rest(1800); await app.minh.snap('app-log');
cap('Bot Lan chạy bằng Opus', '', 'app', 'lan'); await app.lan.click('Bot Lan', 700); await is(T2, 'review'); await rest(2200);
cap('Trên web cũng thấy', 'Mở việc, vào mục Nhật ký', 'web', 'lan'); await web.click('Việc', 700); await web.click(T2, 1000); await web.click('Nhật ký', 2800); await web.snap('web-log');
await finish();
