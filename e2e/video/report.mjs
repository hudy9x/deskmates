// Báo cáo chi phí: app gửi số của từng lượt chạy, server cộng, web hiện theo bot, mục tiêu, model, và tải được thành file HTML.
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { studio } from './studio.mjs';

const WEB = 'https://github.com/quan-an/web', G1 = 'Khách đặt được bàn trên web', G2 = 'Thực đơn đổi theo mùa', LIVE = 'Nút gọi món nhanh';
const nap = ms => 'do: sleep ' + ms, say = s => 'do: say ' + s, cost = (usd, output, cacheRead, min) => ({ usd, output, cacheRead, cacheWrite: Math.round(cacheRead / 9), input: 60, ms: min * 60_000 });
const plan = steps => 'do: plan ' + JSON.stringify(steps.map(([title, teammate]) => ({ title, description: 'Làm theo mô tả dự án.', teammate, repository: 'quan-an/web', after: [] })));
const work = (title, file, c) => ({ title: title + '\n', steps: [`do: write ${file} 1`], result: title + ' đã xong.', cost: c });
/* đề bài của việc trong mục tiêu có nhắc tên mục tiêu, nên lượt chia việc phải tìm theo cả hai chữ */
const plays = [
  { title: 'đổi ảnh món', steps: ['do: write menu.txt 2'], result: 'Đã đổi ảnh món.', cost: cost(.42, 7_800, 410_000, 3) },
  { title: 'Continue the task', steps: ['do: write gia.txt 1'], result: 'Bảng giá đã xong.', cost: cost(.38, 6_900, 350_000, 2) },
  { title: `Split this goal into tasks for the team`, steps: [], result: 'Hai việc, làm song song được.', cost: cost(.31, 4_100, 210_000, 2) },
  work('API đặt bàn', 'api.txt', cost(1.84, 31_000, 1_900_000, 9)), work('Trang đặt bàn', 'trang.txt', cost(.96, 27_000, 1_500_000, 7)), work('Ảnh và mô tả món', 'menu.txt', cost(.71, 15_000, 820_000, 5)),
  { title: 'Bảng giá theo mùa', steps: [say('Tôi xem giá hiện tại trước.'), nap(20_000)], cost: cost(1, 1, 700_000, 1) },
  { title: LIVE, steps: [nap(1200), say('Tôi thêm nút ở đầu trang, dùng lại form có sẵn.'), nap(1800), 'do: write nut.txt 1', nap(1200)], result: 'Khách bấm một nút là gọi lại được món lần trước.\n\n**Kiểm tra:** test đều đạt.', cost: cost(.57, 12_400, 640_000, 4) }];

const { web, app, H, w, P, ids, member, cap, is, until, task, nap: rest, start, finish } = await studio({
  out: 'report-demo.mp4', plays, repos: [[WEB, 'main']], project: { name: 'Quán ăn', template: 'cafe', description: 'Trang web của quán.', workflow: '' },
  people: [{ key: 'minh', name: 'Minh', bot: { name: 'Bot Minh', role: 'Backend', shape: 'drop', color: '#4FA39B' } }, { key: 'lan', name: 'Lan', bot: { name: 'Bot Lan', role: 'Frontend', shape: 'leaf', color: '#A794D6' } }],
  intro: ['Báo cáo chi phí của dự án', 'Mỗi bot tốn bao nhiêu, cho mục tiêu nào, bằng model gì.\nQuay với bot giả, số tiền là số mẫu'], outro: ['Có số ngay khi bot chạy xong', 'Tiền là giá tương đương khi gọi API, không phải hoá đơn\nMember cần cài deskmate-client mới'],
});
/* làm sẵn hai mục tiêu trước khi quay, trong đó có một lượt sửa và một lượt bị dừng */
await member.lan.call('save_bot', { id: ids.lan, bot: { name: 'Bot Lan', role: 'Frontend', shape: 'leaf', color: '#A794D6' }, model: 'sonnet' });
const act = async (title, what, body) => w.web('POST', `/tasks/${(await task(title)).id}/${what}`, body), run = async (who, title, ...s) => { const { id } = await task(title); await until('việc tới', async () => ['new', 'changes', 'stopped'].includes((await member[who].view()).tasks.find(t => t.id === id)?.status)); await member[who].call('start', { id }); await is(title, ...(s.length ? s : ['review'])); return id; };
for (const [title, steps] of [[G1, [['API đặt bàn', 'Bot Minh'], ['Trang đặt bàn', 'Bot Lan']]], [G2, [['Ảnh và mô tả món', 'Bot Lan'], ['Bảng giá theo mùa', 'Bot Minh']]]]) {
  await w.web('POST', '/tasks', { projectId: P, title, body: plan(steps), botId: ids.minh, kind: 'plan' }); await run('minh', title); await act(title, 'approve'); await is(title, 'done');
}
for (const [who, t] of [['minh', 'API đặt bàn'], ['lan', 'Trang đặt bàn']]) { await run(who, t); await act(t, 'approve'); }
await run('lan', 'Ảnh và mô tả món'); await act('Ảnh và mô tả món', 'changes', { note: 'Hãy đổi ảnh món cho hợp mùa.' }); await is('Ảnh và mô tả món', 'changes'); await run('lan', 'Ảnh và mô tả món'); await act('Ảnh và mô tả món', 'approve');
{ const id = await run('minh', 'Bảng giá theo mùa', 'working'); await until('đang làm', async () => (await w.web('GET', `/tasks/${id}`)).events.some(e => e.text.startsWith('Tôi xem giá'))); await member.minh.call('stop', { id }); await is('Bảng giá theo mùa', 'stopped'); await run('minh', 'Bảng giá theo mùa'); await act('Bảng giá theo mùa', 'approve'); }
await member.lan.call('set_auto', { project: P, on: true });
const out = mkdtempSync(join(tmpdir(), 'vo-tai-')); await web.cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
const hover = async (n, ms) => { const [x, y] = await web.js(`(r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelectorAll('.bar2 i')[${n}].getBoundingClientRect())`); await web.js(`__to(${x},${y})`); await rest(600); await web.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await rest(ms); };
const scroll = top => web.scroll('main', top, 1100);
await web.to(H); await web.see('Quán ăn'); await rest(1500); await start();

cap('Giao một việc như mọi khi', 'Bot Lan làm trên máy của Lan, bằng gói Claude của Lan', 'web', 'lan'); await rest(1200); await web.click('Bot Lan', 600); await web.type('css:.ask input', LIVE); await web.click('css:.ask .go', 600);
cap('Bot chạy xong thì app gửi số của lượt đó', 'Model, token, tiền và thời gian. Chỉ có số, không có nội dung', 'app', 'lan'); await until('nhận', async () => (await member.lan.view()).tasks.some(t => t.title === LIVE)); await app.lan.click('Bot Lan', 500); await is(LIVE, 'review'); await rest(1800);
cap('Kết quả có thêm một dòng chi phí', 'Việc này tốn bao nhiêu tiền, mấy lượt, bao lâu', 'web', 'lan'); await web.click('Việc', 700); await web.click(LIVE, 700); await web.see('Việc này:'); await rest(3200); await web.snap('task');
cap('Trang Báo cáo cộng cả dự án', 'Server tự cộng, không nhờ bot nên không tốn thêm token', 'web', 'lan'); await web.click('Xem báo cáo', 900); await web.see('Theo bot'); await rest(3600); await web.snap('report');
cap('Lượt bị ngắt giữa chừng được ghi rõ', 'Claude Code chưa kịp báo tiền, nên tổng thật có thể cao hơn', 'web', 'lan'); await rest(3600);
cap('Mỗi mục tiêu tốn bao nhiêu, bot nào tốn nhiều', 'Đưa chuột vào từng màu để xem số', 'web', 'lan'); await scroll(420); await hover(0, 1700); await hover(1, 1700); await web.snap('goals');
cap('So sánh các model', 'Bot Lan dùng Sonnet, Bot Minh dùng Opus', 'web', 'lan'); await scroll(2000); await rest(3000); await web.snap('models');
cap('Bấm vào mục tiêu để xem lại', 'Dòng chi phí ở đây là của cả mục tiêu, gồm mọi bot', 'web', 'lan'); await scroll(420); await web.click(G1, 1000); await web.see('Cả mục tiêu'); await rest(2800); await web.snap('goal');
cap('Tải thành một file HTML', 'Gửi cho người không có tài khoản vẫn mở xem được', 'web', 'lan'); await web.click('Báo cáo', 1200); await web.click('Tải file HTML', 1200); const f = await until('file tải về', () => readdirSync(out).find(f => f.endsWith('.html'))); await web.to('file://' + join(out, f)); await web.see('xuất ngày'); await rest(3400); await web.snap('file');
await finish();
