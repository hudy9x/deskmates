// node e2e/team.mjs: hai máy, hai bot cùng làm một mục tiêu: chia việc, bàn giao, hỏi nhau.
import assert from 'node:assert/strict';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { until, world } from './lib.mjs';

const w = await world({ port: 18803 }), t0 = Date.now(), ok = s => console.log(`✓ ${s} (${((Date.now() - t0) / 1000).toFixed(1)}s)`), bad = (p, re) => assert.rejects(p, re);
try {
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1]; await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-dai-1' });
  const api = 'https://github.com/nhom-a/du-an-a', site = 'https://github.com/nhom-a/giao-dien', P = await w.project({ name: 'Bán hoa', description: 'Trang bán hoa', repos: [{ url: api, branch: 'main' }, { url: site, branch: 'dev' }] });
  const t = await w.client('tuan', 18804), h = await w.client('hung', 18805); await t.connect('Tuấn', { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }); await h.connect('Hưng', { name: 'Bot Hưng', role: 'Frontend', shape: 'leaf', color: '#E9A453' });
  const T = await w.hire(P, 'Bot Tuấn'), H = await w.hire(P, 'Bot Hưng');
  for (const c of [t, h]) { await until('thấy đồng đội', async () => (await c.view()).projects[0]?.mates.length === 2); for (const url of [api, site]) await c.call('clone', { url, path: c.pick }); }
  writeFileSync(join(t.pick, 'du-an-a/.env.test'), 'KHOA=bi-mat-cua-tuan\n'); await t.call('set_copy_files', { files: ['.env.test'] });
  const task = async id => (await w.state()).tasks.find(x => x.id === id), is = (id, s) => until(`${id} ${s}`, async () => (await task(id))?.status === s), logs = async id => (await w.web('GET', `/tasks/${id}`)).events, heard = async (id, re) => { const L = await logs(id); assert.ok(L.some(e => re.test(e.text)), `${re}\n${L.map(e => e.text).join('\n')}`); };
  const give = async (botId, repo, title, body, more = {}) => (await w.web('POST', '/tasks', { projectId: P, title, body, botId, repo, ...more })).id, run = async (c, id) => { await until('việc tới', async () => { const v = await c.view(); return !v.jobs[id]?.running && ['new', 'changes', 'stopped', 'failed'].includes(v.tasks.find(t => t.id === id)?.status); }); await c.call('start', { id }); }, act = (id, what, body) => w.web('POST', `/tasks/${id}/${what}`, body), finish = async (c, id) => { await run(c, id); await is(id, 'review'); await act(id, 'approve'); await is(id, 'done'); };
  const remote = (repo, ...a) => w.git(join(w.dir, `remote/${repo}.git`), ...a);

  /* chia mục tiêu: kế hoạch sai thì bot được báo lại để sửa, chưa có kế hoạch thì không nộp được */
  const s = (title, description, teammate, repository, after = []) => ({ title, description, teammate, repository, after }), first = [s('API đăng nhập', 'do: tools\ndo: write api/login.ts export const login = 1', 'Bot Tuấn', 'nhom-a/du-an-a'), s('Tài liệu API', 'do: write docs/api.md POST /login', 'Bot Hưng', 'nhom-a/du-an-a', [1]), s('Màn hình đăng nhập', 'do: write web/login.tsx 1\ndo: ask Bot Tuấn | Sai mật khẩu trả mã gì?', 'Bot Hưng', 'nhom-a/giao-dien', [1])];
  const goal = await give(T, api, 'Đăng nhập', `do: tools\ndo: plan ${JSON.stringify([s('x', '', 'Bot Lạ', 'nhom-a/du-an-a')])}`, { kind: 'plan' }); await run(t, goal); await is(goal, 'failed'); await heard(goal, /^Công cụ: approve,propose_plan$/); await heard(goal, /LỖI Step 1: no teammate "Bot Lạ"/); await heard(goal, /chưa đưa ra kế hoạch/); await act(goal, 'cancel');
  const g2 = await give(T, api, 'Đăng nhập bằng email', `do: plan ${JSON.stringify(first.slice(0, 1))}`, { kind: 'plan' }); await run(t, g2); await is(g2, 'review'); assert.equal((await task(g2)).plan.length, 1);
  await act(g2, 'changes', { note: `Thiếu màn hình\ndo: plan ${JSON.stringify(first)}` }); await is(g2, 'changes'); await run(t, g2); await is(g2, 'review'); assert.equal((await task(g2)).plan.length, 3); assert.equal(remote('du-an-a', 'branch', '--list', 'tuan/*'), ''); ok('bot chia mục tiêu, sửa theo ý chủ dự án');
  await act(g2, 'approve'); const [a, b, c] = (await w.state()).tasks.filter(x => x.goal === g2).sort((x, y) => x.createdAt - y.createdAt); assert.deepEqual([a.status, b.status, c.status], ['new', 'waiting', 'waiting']); assert.deepEqual((await h.view()).tasks, []); ok('duyệt kế hoạch thì giao việc đúng thứ tự');

  /* việc sau có sẵn code của việc trước, nhưng chỉ nộp phần của mình */
  await finish(t, a.id); await heard(a.id, /^Công cụ: approve,ask_teammate$/); await is(b.id, 'new'); await run(h, b.id); await is(b.id, 'review');
  assert.throws(() => remote('du-an-a', 'show', 'main:api/login.ts')); assert.match(remote('du-an-a', 'show', 'hung/tai-lieu-api:api/login.ts'), /login/); const d = (await w.web('GET', `/tasks/${b.id}`)).diff; assert.ok(d.includes('docs/api.md') && !d.includes('login.ts'), d); assert.ok((await logs(b.id)).some(e => e.text === 'Đọc kết quả của việc trước' && e.detail === 'API đăng nhập (Bot Tuấn)')); ok('bàn giao code cùng repo');

  /* bot hỏi bot: worktree cũ đã dọn vẫn trả lời được, bí mật không lọt ra */
  await t.call('tidy', { id: a.id }); await run(h, c.id); const ask = await until('câu hỏi tới', async () => (await t.view()).questions[0]); assert.deepEqual([ask.from, ask.text, ask.taskId], ['Bot Hưng', 'Sai mật khẩu trả mã gì?', a.id]); assert.equal((await h.view()).waits[0].to, 'Bot Tuấn'); assert.equal((await w.state()).questions.length, 1);
  /* việc trước ở repo khác, máy này có sẵn repo đó: code được mở bên cạnh để chạy thử, dọn thì mất theo */
  const view = join(h.pick, 'du-an-a-worktrees/man-hinh-dang-nhap-view'); assert.ok(w.exists(join(view, 'api/login.ts'))); assert.ok(readdirSync(join(w.dir, 'fake')).some(f => w.read(join(w.dir, 'fake', f)).includes(`A copy is in \`${view}\``)));
  await t.call('save_bot', { id: T, bot: { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }, model: 'haiku' });
  await t.call('reply', { id: ask.id }); await is(c.id, 'review'); assert.equal(w.read(join(w.dir, 'fake', `${await t.session(a.id)}.hoi`)), 'claude-haiku-5-5', 'trả lời cũng bằng model của bot'); await heard(c.id, /Nghe được: Trả lời cho "Sai mật khẩu trả mã gì\?"/); assert.equal((await logs(c.id)).filter(e => e.kind === 'mate').length, 2); assert.equal((await logs(a.id)).filter(e => e.kind === 'mate').length, 2); assert.equal((await task(a.id)).status, 'done'); assert.equal((await w.state()).questions.length, 0); assert.ok(!(await t.view()).questions.length && !(await t.view()).jobs[a.id].tidied); await t.call('tidy', { id: a.id }); await act(b.id, 'approve'); await act(c.id, 'approve'); await until('xong', async () => (await h.task(c.id)).status === 'done'); await h.call('tidy', { id: c.id }); assert.ok(!w.exists(view)); ok('bot hỏi, bot kia trả lời');

  /* bot được hỏi đang làm việc khác: trả lời song song, việc kia không bị đụng */
  const long = await give(T, api, 'Việc dài', 'do: say đang làm\ndo: sleep 6000\ndo: write dai.txt 1'); await run(t, long); await until('chạy', async () => (await logs(long)).some(e => e.text === 'đang làm'));
  const q = await give(H, api, 'Hỏi nhiều', 'do: ask Bot Tuấn | một\ndo: ask Bot Tuấn | hai\ndo: ask Bot Tuấn | ba\ndo: ask Bot Tuấn | bốn\ndo: ask Bot Tuấn | năm\ndo: ask Bot Tuấn | sáu\ndo: ask Bot Hưng | tự hỏi\ndo: write q.txt 1'); await run(h, q);
  const next = text => until('câu ' + text, async () => (await t.view()).questions.find(x => x.text === text)); await t.call('reply', { id: (await next('một')).id }); assert.equal((await task(long)).status, 'working');
  await bad(t.call('reply', { id: (await next('hai')).id, text: ' ' }), /viết câu trả lời/); await t.call('reply', { id: (await next('hai')).id, text: 'KHOA=bi-mat-cua-tuan nhé' }); await next('ba'); await h.call('skip', { id: q }); await next('bốn'); await until('hết câu ba', async () => (await t.view()).questions.length === 1); await h.call('skip', { id: q }); await next('năm'); await h.call('skip', { id: q }); await is(q, 'review');
  await heard(q, /Nghe được: KHOA=•••• nhé/); await heard(q, /No answer yet/); await heard(q, /LỖI You already asked 5/); await heard(q, /LỖI (No teammate "Bot Hưng"|You already)/); assert.ok(!JSON.stringify(await logs(q)).includes('bi-mat-cua-tuan')); await is(long, 'review'); assert.match((await w.web('GET', `/tasks/${long}`)).diff, /dai\.txt/); /* phiên đang làm phải được biết những gì bản tách và member đã hứa, trước khi nộp */
  const check = (await logs(long)).filter(e => e.text === 'Đối chiếu với những gì đã trả lời bot khác'); /* máy chậm thì câu thứ hai đến sau lượt đối chiếu đầu, khi đó có hai lượt */ assert.equal(check.reduce((n, e) => n + parseInt(e.detail), 0), 2); const said = readdirSync(join(w.dir, 'fake')).map(f => w.read(join(w.dir, 'fake', f))).find(x => x.includes('do: sleep 6000')); assert.match(said, /Bot Hưng asked\nmột\n### The answer\nTrả lời cho/); assert.match(said, /Bot Hưng asked\nhai\n### The answer\nKHOA=•••• nhé/); ok('trả lời khi đang bận, tự trả lời, bỏ qua, giới hạn số câu');

  /* bot hỏi bị dừng thì câu hỏi biến mất ở máy bên kia */
  const st = await give(H, api, 'Dừng khi hỏi', 'do: ask Bot Tuấn | còn đó không?'); await run(h, st); await next('còn đó không?'); await h.call('stop', { id: st }); await is(st, 'stopped'); await until('câu hỏi biến mất', async () => !(await t.view()).questions.length); await act(st, 'cancel'); ok('dừng khi đang hỏi');

  /* hai nhánh sửa cùng một dòng: không tự gộp được thì vẫn làm, và bot biết phải tự xem */
  for (const x of [long, q]) await act(x, 'approve'); const m1 = await give(T, api, 'Sửa một', 'do: write README.md một'), m2 = await give(H, api, 'Sửa hai', 'do: write README.md hai'); await finish(t, m1); await finish(h, m2);
  const m3 = await give(T, api, 'Ghép', 'do: write ghep.txt 1', { after: [m1, m2] }); assert.equal((await task(m3)).status, 'new'); await run(t, m3); await is(m3, 'review'); assert.ok((await logs(m3)).some(e => /Chưa tự gộp được nhánh/.test(e.text) && e.detail === 'hung/sua-hai')); assert.match(remote('du-an-a', 'show', 'tuan/ghep:README.md'), /một/); const d3 = (await w.web('GET', `/tasks/${m3}`)).diff; assert.ok(d3.includes('ghep.txt') && !d3.includes('README'), d3); await act(m3, 'approve'); ok('hai nhánh đụng nhau');
  /* nhánh của việc trước đã gộp rồi xoá trên repo */
  remote('du-an-a', 'branch', '-D', 'tuan/ghep'); const m4 = await give(H, api, 'Sau khi xoá nhánh', 'do: write sau.txt 1', { after: [m3] }); await run(h, m4); await is(m4, 'review'); ok('nhánh trước đã bị xoá');

  /* huỷ việc trước: việc sau chờ chủ dự án quyết */
  const x1 = await give(T, api, 'Sẽ huỷ', ''), x2 = await give(H, api, 'Chờ việc huỷ', 'do: write x.txt 1', { after: [x1] }); assert.equal((await task(x2)).status, 'waiting'); await act(x1, 'cancel'); assert.equal((await task(x2)).status, 'waiting'); await act(x2, 'open'); await run(h, x2); await is(x2, 'review'); ok('làm luôn, không chờ');
  console.log('Tất cả đều đạt');
} catch (e) { console.error(e); process.exitCode = 1; } finally { w.close(); }
