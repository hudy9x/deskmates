// node e2e/skill.mjs: những gì member chọn riêng cho từng bot: skill và model. Skill lấy từ những cái có sẵn trên máy. Chỉ bot được chọn mới dùng được, web và bot khác chỉ biết tên và mô tả.
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { until, world } from './lib.mjs';

const w = await world({ port: 18850 }), t0 = Date.now(), ok = s => console.log(`✓ ${s} (${((Date.now() - t0) / 1000).toFixed(1)}s)`), bad = (p, re) => assert.rejects(p, re), lib = join(w.home, '.claude/skills');
const put = (name, text) => { const f = join(lib, name); mkdirSync(dirname(f), { recursive: true }); w.write(f, text); };
try {
  put('viet-api/SKILL.md', '---\nname: viet-api\ndescription: Cách viết API của đội\nallowed-tools: Bash\nhooks:\n  Stop: []\n---\nNOI-DUNG-API: lỗi nào cũng có mã.\n'); put('viet-api/mau/loi.md', 'MAU-LOI 409\n'); put('viet-api/.env', 'KHOA=bi-mat\n'); put('ve-man-hinh/SKILL.md', '---\ndescription: Cách dựng màn hình\n---\nNOI-DUNG-MAN-HINH\n'); put('khong-phai-skill/doc.md', 'x');
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1]; await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-dai-1' });
  const api = 'https://github.com/nhom-a/du-an-a', P = await w.project({ name: 'Kỹ năng', repos: [{ url: api, branch: 'main' }] }), t = await w.client('tuan', 18851), h = await w.client('hung', 18852);
  await t.connect('Tuấn', { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }); await h.connect('Hưng', { name: 'Bot Hưng', role: 'Frontend', shape: 'leaf', color: '#E9A453' });
  const T = await w.hire(P, 'Bot Tuấn'), H = await w.hire(P, 'Bot Hưng'); await t.call('save_bot', { bot: { name: 'Bot Hai', role: '', shape: 'bun', color: '#4FA39B' } }); const D = await w.hire(P, 'Bot Hai'); for (const c of [t, h]) { await until('dự án', async () => (await c.view()).projects[0]?.mates.length === 3); await c.call('clone', { url: api, path: c.pick }); }
  const bot = async id => (await w.state()).bots.find(b => b.id === id), give = async (botId, title, body) => (await w.web('POST', '/tasks', { projectId: P, title, body, botId, repo: api })).id, says = async id => (await w.web('GET', `/tasks/${id}`)).events.map(e => e.text), role = async (c, id) => w.read(join(w.dir, 'fake', await c.session(id))).split('[hết lời dặn]')[0];
  const run = async (c, botId, title, body) => { const id = await give(botId, title, body); await until('việc tới', () => c.task(id)); await c.call('start', { id }); await until(title, async () => (await w.state()).tasks.find(x => x.id === id)?.status === 'review'); return id; };

  /* chỉ thấy skill có thật, chưa chọn thì bot không có gì */
  assert.deepEqual(await t.call('skills', { bot: T }), [{ on: false, name: 've-man-hinh', about: 'Cách dựng màn hình' }, { on: false, name: 'viet-api', about: 'Cách viết API của đội' }]);
  await bad(t.call('skills', { bot: H }), /Không tìm thấy bot/); await bad(t.call('set_skill', { bot: H, name: 'viet-api', on: true }), /Không tìm thấy bot/); await bad(t.call('set_skill', { bot: T, name: 'khong-phai-skill', on: true }), /không còn trên máy/); await bad(t.call('set_skill', { bot: T, name: '../skills/viet-api', on: true }), /không còn trên máy/);
  const a = await run(t, T, 'Chưa chọn', 'do: tools\ndo: skill viet-api'); assert.ok((await says(a)).some(x => x === 'Kỹ năng: không có công cụ open_skill')); assert.ok(!(await role(t, a)).includes('Your own skills')); ok('chưa chọn thì bot không có kỹ năng');

  /* chọn cho một bot: chỉ bot đó dùng được, bot khác cùng máy thì không */
  await t.call('set_skill', { bot: T, name: 'viet-api', on: true }); await until('web thấy', async () => (await bot(T)).skills.length === 1); assert.deepEqual((await bot(T)).skills, [{ name: 'viet-api', about: 'Cách viết API của đội' }]); assert.deepEqual((await bot(D)).skills, []);
  const b = await run(t, T, 'Đã chọn', 'do: skill viet-api\ndo: skill viet-api mau/loi.md\ndo: skill viet-api .env\ndo: skill viet-api ../ve-man-hinh/SKILL.md\ndo: skill ve-man-hinh'), S = await says(b), hear = S.filter(x => x.startsWith('Kỹ năng: '));
  assert.match(hear[0], /NOI-DUNG-API/); assert.match(hear[0], /mau\/loi\.md/); assert.ok(!/hooks|allowed-tools|\.env/.test(hear[0]), hear[0]); assert.match(hear[1], /MAU-LOI 409/); for (const x of hear.slice(2)) assert.match(x, /^Kỹ năng: LỖI /); assert.equal(hear.length, 5); assert.ok(!S.join().includes('bi-mat') && !S.join().includes('NOI-DUNG-MAN-HINH'));
  assert.ok(S.some(x => x === 'Mở kỹ năng')); const r = await role(t, b); assert.match(r, /- `viet-api`: Cách viết API của đội/); assert.ok(!r.includes('NOI-DUNG') && !r.includes('ve-man-hinh')); ok('chỉ đọc được skill đã chọn, không ra khỏi thư mục của nó');
  const c = await run(t, D, 'Bot cùng máy', 'do: skill viet-api'); assert.ok((await says(c)).includes('Kỹ năng: không có công cụ open_skill')); ok('bot khác cùng máy không có');

  /* bot chia việc biết ai giỏi gì */
  await h.call('set_skill', { bot: H, name: 've-man-hinh', on: true }); await until('mates', async () => (await t.view()).projects[0].mates.find(m => m.id === H)?.skills.length === 1);
  const goal = (await w.web('POST', '/tasks', { projectId: P, title: 'Mục tiêu', body: 'do: plan [{"title":"Một","description":"x","teammate":"Bot Hưng","repository":"du-an-a","after":[]}]', botId: T, repo: api, kind: 'plan' })).id; await until('việc tới', () => t.task(goal)); await t.call('start', { id: goal }); await until('kế hoạch', async () => (await w.state()).tasks.find(x => x.id === goal)?.status === 'review');
  const all = w.read(join(w.dir, 'fake', await t.session(goal))); assert.match(all, /Bot Hưng[^\n]*ve-man-hinh \(Cách dựng màn hình\)/); assert.match(all, /their skills/); ok('lúc chia việc thấy kỹ năng của cả đội');

  /* sửa trên máy rồi mở lại màn chọn thì web cũng đổi. Xoá trên máy thì bot không còn, bỏ chọn cũng vậy */
  put('viet-api/SKILL.md', '---\ndescription: Mô tả mới\n---\nx\n'); await t.call('skills', { bot: T }); await until('mô tả mới', async () => (await bot(T)).skills[0].about === 'Mô tả mới');
  await t.call('set_skill', { bot: D, name: 'viet-api', on: true }); await t.call('set_skill', { bot: D, name: 've-man-hinh', on: true }); await t.call('set_skill', { bot: D, name: 'viet-api', on: false }); await until('bỏ chọn', async () => (await bot(D)).skills.map(s => s.name).join() === 've-man-hinh');
  await t.restart(); await until('nối lại', async () => (await t.view()).online); assert.deepEqual((await t.call('skills', { bot: D })).filter(s => s.on).map(s => s.name), ['ve-man-hinh']);
  cpSync(join(lib, 'viet-api'), join(w.dir, 'cat-di'), { recursive: true }); rmSync(join(lib, 'viet-api'), { recursive: true }); assert.deepEqual((await t.call('skills', { bot: T })).map(s => s.name), ['ve-man-hinh']); await until('hết trên web', async () => !(await bot(T)).skills.length); ok('đổi trên máy thì mở lại màn chọn là đúng');

  /* mỗi bot một model, chỉ lưu trên máy của member */
  const look = { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }, save = (id, model, bot = look) => t.call('save_bot', { id, bot, ...(model === undefined ? {} : { model }) }), models = async () => (await t.view()).models, used = async id => (await says(id)).filter(x => x.startsWith('Dùng '));
  assert.deepEqual(await models(), {}); assert.deepEqual(await used(b), ['Dùng Opus 5.5']);
  for (const m of ['khong-co', '--dangerously-skip-permissions', 'claude-opus-5-5']) await bad(save(T, m, { ...look, name: 'Đổi tên' }), /không biết model/); assert.equal((await bot(T)).name, 'Bot Tuấn');
  await save(T, 'sonnet'); await save(T); assert.deepEqual(await models(), { [T]: 'sonnet' }); const m1 = await run(t, T, 'Bằng Sonnet', 'do: say xong'), m2 = await run(t, D, 'Bằng mặc định', 'do: say xong'); assert.deepEqual(await used(m1), ['Dùng Sonnet 5.5']); assert.deepEqual(await used(m2), ['Dùng Opus 5.5']); ok('mỗi bot chạy bằng model của nó');
  await save(T, 'haiku'); await t.restart(); await until('nối lại', async () => (await t.view()).online); await w.web('POST', `/tasks/${m1}/changes`, { note: 'do: say sửa' }); await until('cần sửa', async () => (await t.task(m1))?.status === 'changes'); await t.call('start', { id: m1 }); await until('nộp lại', async () => (await w.state()).tasks.find(x => x.id === m1).status === 'review'); assert.deepEqual(await used(m1), ['Dùng Sonnet 5.5', 'Dùng Haiku 5.5']); ok('đổi model thì lần chạy sau dùng ngay, tắt mở app vẫn nhớ');
  await save(T, ''); assert.deepEqual(await models(), {}); await t.call('save_bot', { bot: { name: 'Bot Ba', role: '', shape: 'bun', color: '#4FA39B' }, model: 'haiku' }); const E = (await t.view()).bots.find(x => x.name === 'Bot Ba').id; assert.deepEqual(await models(), { [E]: 'haiku' }); await t.call('delete_bot', { id: E }); assert.deepEqual(await models(), {}); ok('chọn được lúc tạo bot, xoá bot thì bỏ luôn');

  /* nội dung không rời máy qua server; không còn file tạm */
  const db = ['office.db', 'office.db-wal'].map(f => join(w.dir, 'data', f)).filter(w.exists).map(f => readFileSync(f, 'latin1')).join(''); assert.ok(db.includes('ve-man-hinh') && !db.includes('NOI-DUNG-MAN-HINH') && !db.includes('bi-mat')); assert.ok(!readdirSync(t.data).some(f => /^(role|mcp|settings)-/.test(f)), 'còn file tạm'); ok('server chỉ có tên và mô tả');
  console.log('Tất cả đều đạt');
}
catch (e) { console.error(e); process.exitCode = 1; } finally { w.close(); }
