// node e2e/lead.mjs: ba máy, một bot làm trưởng nhóm. Chủ dự án chỉ duyệt kế hoạch và xem báo cáo, phần giữa trưởng nhóm lo.
// Bốn phần không phụ thuộc nhau nên chạy song song. node e2e/lead.mjs 2 thì chỉ chạy phần 2.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { until as wait, world } from './lib.mjs';

const part = Number(process.argv[2]);
if (!part) {
  const codes = await Promise.all([1, 2, 3, 4].map(n => new Promise(ok => { const p = spawn(process.execPath, [process.argv[1], n], { stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('exit', c => { process.stdout.write(out); ok(c); }); })));
  if (codes.some(Boolean)) process.exit(1); console.log('Tất cả đều đạt'); process.exit();
}
const until = (what, f, ms = 30000) => wait(what, f, ms, 150), port = 18826 + part * 4;
const w = await world({ port }), t0 = Date.now(), ok = s => console.log(`✓ ${s} (${((Date.now() - t0) / 1000).toFixed(1)}s)`), rest = ms => new Promise(r => setTimeout(r, ms));
try {
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1]; await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-dai-1' });
  const api = 'https://github.com/nhom-a/du-an-a', site = 'https://github.com/nhom-a/giao-dien', P = await w.project({ name: 'Bán hoa', description: 'Trang bán hoa', repos: [{ url: api, branch: 'main' }, { url: site, branch: 'dev' }] });
  const people = [['mai', 'Mai', 'Trưởng nhóm', 'bun', '#4FA39B'], ['tuan', 'Tuấn', 'Backend', 'drop', '#A794D6'], ['hung', 'Hưng', 'Frontend', 'leaf', '#E9A453']];
  const [m, t, h] = await Promise.all(people.map(([id], i) => w.client(id, port + 1 + i))); for (const [i, c] of [m, t, h].entries()) { const [, n, role, shape, color] = people[i]; await c.connect(n, { name: `Bot ${n}`, role, shape, color }); }
  const [M, T, H] = [await w.hire(P, 'Bot Mai'), await w.hire(P, 'Bot Tuấn'), await w.hire(P, 'Bot Hưng')]; await w.web('PUT', `/projects/${P}/leader`, { bot: M });
  for (const c of [m, t, h]) { await until('thấy đồng đội', async () => { const p = (await c.view()).projects[0]; return p?.mates.length === 3 && p.leader === M; }); for (const url of [api, site]) await c.call('clone', { url, path: c.pick }); await c.call('set_auto', { project: P, on: true }); }

  const tasks = async () => (await w.state()).tasks, task = async id => (await tasks()).find(x => x.id === id), is = (id, s) => until(`${id} ${s}`, async () => (await task(id))?.status === s, 30000), logs = async id => (await w.web('GET', `/tasks/${id}`)).events, heard = async (id, re) => { const L = await logs(id); assert.ok(L.some(e => re.test(e.text)), `${re}\n${L.map(e => e.text).join('\n')}`); };
  let clicks = 0; const act = (id, what, body) => { clicks++; return w.web('POST', `/tasks/${id}/${what}`, body); }, remote = (repo, ...a) => w.git(join(w.dir, `remote/${repo}.git`), ...a), saw = re => readdirSync(join(w.dir, 'fake')).map(f => readFileSync(join(w.dir, 'fake', f), 'utf8')).some(x => re.test(x));
  const s = (title, description, teammate, repository, after = []) => ({ title, description, teammate, repository, after });
  const goal = async (title, steps, more = '') => { const { id } = await w.web('POST', '/tasks', { projectId: P, title, body: `do: plan ${JSON.stringify(steps)}\n${more}`, botId: M, repo: api, kind: 'plan' }); await is(id, 'review'); await act(id, 'approve'); await is(id, 'done'); const kids = (await tasks()).filter(x => x.goal === id && x.kind === 'work').sort((x, y) => x.createdAt - y.createdAt); return { id, kids, find: (kind, target) => until(kind, async () => (await tasks()).find(x => x.goal === id && x.kind === kind && x.status !== 'cancelled' && (!target || x.target === target)), 30000) }; };

  if (part === 1) {
  /* trọn một mục tiêu: chủ dự án bấm đúng hai lần */
  const g = await goal('Đăng nhập', [s('API đăng nhập', 'do: write api/login.ts export const login = 1\ncheck: run cat api/login.ts && changes Thiếu mã lỗi\\ndo: write api/loi.ts export const loi = 401\ncheck: run cat api/loi.ts && approve Đủ rồi\ncheck: approve Có CORS rồi', 'Bot Tuấn', 'nhom-a/du-an-a'), s('Tài liệu API', 'do: write docs/api.md POST /login', 'Bot Hưng', 'nhom-a/du-an-a', [1]), s('Màn hình', 'do: write web/login.tsx 1', 'Bot Hưng', 'nhom-a/giao-dien', [1])], 'report: run cat web/login.tsx && back API đăng nhập (Bot Tuấn) | Trình duyệt bị chặn CORS\\ndo: write api/cors.ts 1\nreport: end Đăng nhập chạy được.\\n\\n- API: xong\\n- Màn hình: xong');
  const [a, b, c] = g.kids, r = await g.find('report'); await is(r.id, 'review'); assert.equal(clicks, 1, 'chỉ mới duyệt kế hoạch');
  const L = (await logs(a.id)).filter(e => e.kind === 'mate').map(e => e.detail); assert.deepEqual(L, ['Bot Mai nhờ sửa lần 1', 'Bot Mai đã duyệt', 'Bot Mai nhờ sửa sau khi ghép', 'Bot Mai đã duyệt']);
  const ca = await g.find('check', a.id); await heard(ca.id, /^Kết quả: export const login = 1$/); await heard(ca.id, /^Kết quả: export const loi = 401$/); assert.ok(saw(/Bot Tuấn changed the work after your review \(fix 1 of 2/)); assert.ok(saw(/the leader of a team of bots/)); assert.ok(!(await logs(r.id)).some(e => e.kind === 'ask')); ok('duyệt, nhờ sửa, ghép, trả về, ghép lại');
  /* nhánh ghép của từng repo có đủ code của mọi việc; nhánh gốc không bị đụng */
  const j = await g.find('join'); assert.equal(j.status, 'done'); for (const f of ['api/login.ts', 'api/loi.ts', 'api/cors.ts', 'docs/api.md']) assert.ok(remote('du-an-a', 'show', `${j.branch}:${f}`), f); assert.match(remote('giao-dien', 'show', `${(await task(r.id)).branch}:web/login.tsx`), /1/); assert.throws(() => remote('du-an-a', 'show', 'main:api/login.ts'));
  const d = await w.web('GET', `/tasks/${r.id}`); assert.ok(d.diff.includes('api/cors.ts') && d.diff.includes('web/login.tsx')); assert.match((await task(r.id)).summary, /^Đăng nhập chạy được/); assert.ok(!existsSync(join(w.home, 'x')) && (await logs(r.id)).some(e => e.text === 'Mở code của việc trước để chạy thử'));
  await act(r.id, 'approve'); await is(r.id, 'done'); assert.equal(clicks, 2);
  /* lượt duyệt xong thì app của trưởng nhóm tự dọn, không để lại worktree hay nhánh tạm */
  await until('dọn lượt duyệt', () => !readdirSync(join(m.pick, 'du-an-a-worktrees')).some(f => f.startsWith('duyet-'))); assert.equal(w.git(join(m.pick, 'du-an-a'), 'branch', '--list', 'mai/duyet-*'), ''); assert.equal(remote('du-an-a', 'branch', '--list', 'mai/duyet-*'), ''); ok('chủ dự án bấm đúng hai lần');

  }
  if (part === 2) {
  /* hai việc cùng sửa một dòng: trưởng nhóm gỡ chỗ đụng nhau khi ghép. Ghép thiếu thì không nộp được */
  const g2 = await goal('Sửa README', [s('Một', 'do: write README.md một', 'Bot Tuấn', 'nhom-a/du-an-a'), s('Hai', 'do: write README.md hai\ndo: write hai.txt 2', 'Bot Hưng', 'nhom-a/du-an-a')], 'report: skip'), r2 = await g2.find('report'); await is(r2.id, 'failed'); await heard(r2.id, /chưa ghép được nhánh \w+\/(mot|hai)/); assert.equal((await tasks()).filter(x => x.goal === g2.id && x.kind === 'join').length, 0);
  await rest(300); assert.equal((await task(r2.id)).status, 'failed'); const key = readdirSync(join(w.dir, 'fake')).find(f => !f.endsWith('.luot') && readFileSync(join(w.dir, 'fake', f), 'utf8').includes('report: skip') && readFileSync(join(w.dir, 'fake', f), 'utf8').includes('Merge these first')); w.write(join(w.dir, 'fake', key + '.luot'), '5');
  await m.call('start', { id: r2.id }); await is(r2.id, 'review'); assert.equal(remote('du-an-a', 'show', `${(await task(r2.id)).branch}:hai.txt`), '2'); assert.ok(!remote('du-an-a', 'show', `${(await task(r2.id)).branch}:README.md`).includes('<<<')); ok('gỡ chỗ đụng nhau');
  /* chủ dự án xem kết quả rồi nhờ sửa thêm: trưởng nhóm giao lại cho đúng bot */
  w.write(join(w.dir, 'fake', key + '.luot'), '1'); w.append(join(w.dir, 'fake', key), 'report: back Hai (Bot Hưng) | Thêm file ba\\ndo: write ba.txt 3\nreport: ok\n'); await act(r2.id, 'changes', { note: 'Thêm file ba' }); await is(r2.id, 'waiting'); await is(r2.id, 'review'); assert.equal(remote('du-an-a', 'show', `${(await task(r2.id)).branch}:ba.txt`), '3'); assert.ok(saw(/The project owner looked at the result and asks for changes:\n\nThêm file ba/)); await act(r2.id, 'approve'); ok('chủ dự án nhờ sửa ở báo cáo');

  }
  if (part === 3) {
  /* cần chủ dự án: trưởng nhóm hỏi thẳng, hoặc sửa hai lần chưa đạt */
  const g3 = await goal('Thanh toán', [s('Chọn cổng', 'do: write pay.ts 1\ncheck: ask_owner Dùng cổng A hay B?\ncheck: approve Đúng ý', 'Bot Tuấn', 'nhom-a/du-an-a'), s('Khó', 'do: write kho.ts 1\ncheck: changes một\\ndo: write kho.ts 2\ncheck: changes hai\\ndo: write kho.ts 3\ncheck: changes ba', 'Bot Hưng', 'nhom-a/du-an-a')]), [p, k] = g3.kids;
  await until('hỏi chủ dự án', async () => (await task(p.id)).held); assert.equal((await task(p.id)).held, 'Dùng cổng A hay B?'); await until('hết lượt sửa', async () => (await task(k.id)).held, 30000); assert.match((await task(k.id)).held, /^Đã sửa 2 lần mà chưa đạt\. ba$/); assert.equal((await task(k.id)).status, 'review');
  await act(p.id, 'changes', { note: 'Cổng A\ndo: write pay.ts A' }); await is(p.id, 'done'); await act(k.id, 'approve'); await (async () => is((await g3.find('report')).id, 'review'))(); ok('chỉ gọi chủ dự án khi cần');

  }
  if (part === 4) {
  /* chưa kết luận thì không qua; chủ dự án duyệt trước thì trưởng nhóm dừng; tắt tự làm thì chờ bấm */
  const g4 = await goal('Bốn', [s('Quên', 'do: write quen.txt 1\ncheck: none', 'Bot Tuấn', 'nhom-a/du-an-a'), s('Lâu', 'do: write lau.txt 1\ncheck: sleep 60000', 'Bot Hưng', 'nhom-a/du-an-a', [1]), s('Tay', 'do: write tay.txt 1', 'Bot Hưng', 'nhom-a/du-an-a', [2])]), [q, l, y] = g4.kids, cq = await g4.find('check', q.id); await is(cq.id, 'failed'); await heard(cq.id, /chưa kết luận/); assert.equal((await task(q.id)).status, 'review'); w.append(join(w.dir, 'fake', (await m.session(cq.id))), 'check: approve\n'); w.write(join(w.dir, 'fake', (await m.session(cq.id)) + '.luot'), '2'); await m.call('start', { id: cq.id }); await is(q.id, 'done');
  const cl = await g4.find('check', l.id); await until('đang duyệt', async () => (await m.view()).jobs[cl.id]?.running); await m.call('set_auto', { project: P, on: false }); await act(l.id, 'approve'); await is(cl.id, 'cancelled'); await until('dừng', async () => !(await m.view()).jobs[cl.id]?.running);
  const cy = await g4.find('check', y.id); await until('tới app', () => m.task(cy.id)); await rest(500); assert.equal((await task(cy.id)).status, 'new'); await m.call('start', { id: cy.id }); await is(y.id, 'done'); ok('quên kết luận, duyệt chen ngang, tắt tự làm');

  /* bot hỏi trưởng nhóm thì được trả lời từ phiên chia việc */
  await m.call('set_auto', { project: P, on: true }); const g5 = await goal('Năm', [s('Hỏi', 'do: ask Bot Mai | Cần test không?\ndo: write nam.txt 1', 'Bot Tuấn', 'nhom-a/du-an-a')]); await is(g5.kids[0].id, 'done'); await heard(g5.kids[0].id, /Nghe được: Trả lời cho "Cần test không\?"/); ok('hỏi trưởng nhóm');
  }
  for (const x of [m, t, h]) assert.ok(!readdirSync(x.data).some(f => /^(role|mcp|settings)-/.test(f)), 'còn file tạm');
} catch (e) { console.error(e); process.exitCode = 1; } finally { w.close(); }
