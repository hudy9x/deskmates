// pnpm demo: mở cả hệ thống trong thư mục tạm với Claude giả, để xem giao diện mà không tốn lượt dùng Claude.
//   DB=file.db   bắt đầu từ database có sẵn (chưa có chủ), để giữ máy đã kết nối
//   --fresh   chưa cài đặt gì, để đi từ bước đầu tiên
import { spawn } from 'node:child_process';
import { until, world } from './lib.mjs';

const fresh = process.argv.includes('--fresh'), w = await world({ port: 18810, db: process.env.DB }), srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1];
const tuan = await w.client('tuan', 18811), hung = await w.client('hung', 18812), bots = [['Bot Tuấn', 'Backend', 'drop', '#A794D6'], ['Bot Hưng', 'Frontend', 'leaf', '#E9A453']];
const desktop = spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { cwd: new URL('../apps/desktop-client', import.meta.url), env: { ...process.env, VITE_BRIDGE: 'http://127.0.0.1:18811' }, stdio: 'ignore' });
const end = (c = 0) => { desktop.kill(); w.close(); process.exit(c); }; for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => end());
/* hỏng giữa chừng thì cũng tắt hết, không để tiến trình chạy sót */
for (const s of ['uncaughtException', 'unhandledRejection']) process.on(s, e => { console.error(e); end(1); });
const owner = { name: 'Chủ dự án', email: 'chu@example.test', password: 'mat-khau-thu-1' };
if (!fresh) {
  const api = { url: 'https://github.com/nhom-a/du-an-a', branch: 'main' }, web = { url: 'https://github.com/nhom-a/giao-dien', branch: 'dev' };
  await w.web('POST', '/register', { code, ...owner });
  const A = await w.project({ name: 'Trang đăng nhập', template: 'studio', description: 'Đăng nhập bằng email cho trang bán hàng. API viết bằng Node, giao diện bằng React.', workflow: '1. Đọc code liên quan trước khi sửa.\n2. Viết test cho phần thay đổi.\n3. Chạy test, sửa tới khi đạt.\n4. Tóm tắt đã làm gì và còn gì chưa xong.', repos: [api, web] });
  const B = await w.project({ name: 'App đặt hoa', template: 'garden', description: 'Khách chọn hoa và đặt giao tận nơi.', repos: [web] });
  const [t, h] = await Promise.all([tuan, hung].map(async (c, i) => { const [name, role, shape, color] = bots[i]; await c.connect(['Tuấn', 'Hưng'][i], { name, role, shape, color }); return w.hire(A, name); })); await w.hire(B, 'Bot Hưng');
  for (const [i, c] of [tuan, hung].entries()) { await until('thấy repo', async () => (await c.view()).projects[0]?.repos.length); for (const r of [[api], [api, web]][i]) await c.call('clone', { url: r.url, path: c.pick }); }
  await hung.call('save_bot', { bot: { name: 'Bot kiểm thử', role: 'Test', shape: 'bun', color: '#4FA39B' } });
  const give = async (c, title, body, botId, go, projectId = A) => { const r = await w.web('POST', '/tasks', { projectId, title, body, botId, repo: (c === hung ? web : api).url }); await until('việc tới', () => c.task(r.id)); if (go) await c.call('start', { id: r.id }); return r.id; };
  const done = await give(hung, 'Khung trang đăng nhập', 'do: write web/dang-nhap.tsx export const Form = () => null', h, true); await until('nộp', async () => (await w.state()).tasks.find(x => x.id === done).status === 'review'); await w.web('POST', `/tasks/${done}/approve`);
  const seen = await give(hung, 'Nối API đăng nhập', "do: write web/goi-api.ts export const login = (f: Form) => fetch('/auth/login', { method: 'POST', body: JSON.stringify(f) });", h, true); await until('nộp', async () => (await w.state()).tasks.find(x => x.id === seen).status === 'review');
  const shop = await give(hung, 'Trang chọn hoa', 'do: write hoa/chon.tsx export const Chon = () => null', h, true, B); await until('nộp', async () => (await w.state()).tasks.find(x => x.id === shop).status === 'review');
  /* mục tiêu của cả đội: việc đầu đã xong, việc thứ hai đang chờ Bot Tuấn trả lời, việc thứ ba chờ tới lượt; thêm một kế hoạch đang chờ duyệt */
  const C = await w.project({ name: 'Giỏ hàng', template: 'cafe', description: 'Khách thêm hoa vào giỏ rồi thanh toán.', repos: [api, web] }); for (const b of ['Bot Tuấn', 'Bot Hưng']) await w.hire(C, b); await until('thấy đồng đội', async () => (await hung.view()).projects.find(p => p.id === C)?.mates.length === 2 && (await tuan.view()).projects.find(p => p.id === C)?.mates.length === 2);
  const step = (title, description, teammate, repository, after = []) => ({ title, description, teammate, repository, after }), goal = async (title, steps) => { const id = (await w.web('POST', '/tasks', { projectId: C, title, body: `do: plan ${JSON.stringify(steps)}`, botId: t, repo: api.url, kind: 'plan' })).id; await until('mục tiêu tới', () => tuan.task(id)); await tuan.call('start', { id }); await until('kế hoạch', async () => (await w.state()).tasks.find(x => x.id === id).status === 'review'); return id; }, is = (id, s) => until(s, async () => (await w.state()).tasks.find(x => x.id === id).status === s);
  const g = await goal('Khách thêm được hoa vào giỏ', [step('API giỏ hàng', 'do: write api/gio.ts export const gio = []', 'Bot Tuấn', 'nhom-a/du-an-a'), step('Màn hình giỏ hàng', 'do: write web/gio.tsx export const Gio = () => null\ndo: ask Bot Tuấn | Thêm một bó hoa đã có trong giỏ thì API cộng số lượng, hay trả về lỗi?', 'Bot Hưng', 'nhom-a/giao-dien', [1]), step('Thử cả luồng', 'Thêm, bớt và xoá hoa trong giỏ.', 'Bot Hưng', 'nhom-a/giao-dien', [1, 2])]);
  await w.web('POST', `/tasks/${g}/approve`); const [g1, g2] = (await w.state()).tasks.filter(x => x.goal === g).sort((a, b) => a.createdAt - b.createdAt); await until('việc tới', () => tuan.task(g1.id)); await tuan.call('start', { id: g1.id }); await is(g1.id, 'review'); await w.web('POST', `/tasks/${g1.id}/approve`);
  await goal('Nhắc khách còn hoa trong giỏ', [step('Lưu giờ khách rời giỏ hàng', 'Thêm trường `lastSeen` cho giỏ hàng.\nTrả về trong `GET /cart`.', 'Bot Tuấn', 'nhom-a/du-an-a'), step('Hiện lời nhắc khi khách quay lại', 'Hiện khi `lastSeen` quá một ngày.', 'Bot Hưng', 'nhom-a/giao-dien', [1])]);
  await until('việc tới', () => hung.task(g2.id)); await hung.call('start', { id: g2.id }); await until('câu hỏi', async () => (await w.state()).questions.length);
  await give(tuan, 'Viết API đăng nhập', 'do: write api/login.ts export const login = async () => ({ ok: true });\ndo: run pnpm add zod', t, true);
  await give(tuan, 'Khoá tài khoản sau 5 lần sai', 'Khoá 15 phút, báo rõ còn bao lâu.', t);
}
console.log(`\nWeb:             ${w.URL}\nDesktop Client:  http://localhost:5176 (máy của Tuấn)\n${fresh ? `Mã cài đặt:      ${code}` : `Đăng nhập:       ${owner.email} / ${owner.password}`}\nThư mục:         ${w.dir}\nBấm Ctrl+C để tắt.`);
