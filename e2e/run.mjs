// node e2e/run.mjs: đi trọn một việc từ lúc cài đặt tới lúc duyệt, rồi thử các tình huống hỏng.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { until, world } from './lib.mjs';

const w = await world(), t0 = Date.now(), ok = s => console.log(`✓ ${s} (${((Date.now() - t0) / 1000).toFixed(1)}s)`), bad = (p, re) => assert.rejects(p, re);
try {
  let srv = await w.server(); const code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1];
  await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-dai-1' });
  const url = 'https://github.com/nhom-a/du-an-a', project = { name: 'Dự án A', description: '', workflow: '', repos: [{ url, branch: 'main' }] };
  const A = await w.project({ name: 'Dự án A' }), save = p => w.web('PUT', `/projects/${A}`, { ...project, ...p }), { team } = await w.state(), c = await w.client('tuan', 18801), hello = { server: team.address, code: team.code, name: 'Tuấn' };
  await bad(c.call('join', { ...hello, server: 'http://office.test' }), /https/); await bad(c.call('join', { ...hello, code: 'SAI2-SAI2' }), /Mã đội chưa đúng/); assert.equal((await c.view()).linked, false); await c.connect('Tuấn');
  assert.equal((await w.state()).members[0].online, true); assert.deepEqual(await c.call('check'), { git: true, claude: true, recent: true, loggedIn: true }); ok('kết nối bằng mã đội');
  await c.call('save_bot', { bot: { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' } }); let v = await c.view(); assert.deepEqual(v.bots[0].projects, []); assert.deepEqual(v.projects, []); await bad(w.web('POST', '/tasks', { projectId: A, title: 'x', body: '', botId: v.bots[0].id }), /./);
  const bot = await w.hire(A, 'Bot Tuấn'); await until('app biết đã vào dự án', async () => { const v = await c.view(); return v.bots[0].projects[0] === A && v.projects[0]?.name === 'Dự án A'; }); ok('bot chờ, chủ dự án thêm');
  await bad(c.call('clone', { url, path: c.pick }), /không còn trong dự án/); await save(); await until('repo tới máy', async () => (await c.view()).projects[0].repos.length === 1);
  const early = (await w.web('POST', '/tasks', { projectId: A, title: 'Việc đầu tiên', body: '', botId: bot })).id; await until('việc tới', () => c.task(early)); await bad(c.call('start', { id: early }), /chọn thư mục/); await w.web('POST', `/tasks/${early}/cancel`);

  const other = join(w.home, 'khac'); mkdirSync(other); w.git(other, 'init', '-q'); await bad(c.call('set_folder', { url, path: other }), /không phải repo/); await bad(c.call('set_folder', { url, path: w.home }), /không phải repo/);
  await c.call('clone', { url, path: c.pick }); const repo = join(c.pick, 'du-an-a'); await bad(c.call('clone', { url, path: c.pick }), /Đã có thư mục/); await c.call('set_folder', { url, path: repo });
  writeFileSync(join(repo, '.env.test'), 'API_KEY=bi-mat-khong-duoc-lo\n'); writeFileSync(join(repo, 'dang-do.txt'), 'việc Tuấn đang làm dở'); await bad(c.call('set_copy_files', { files: ['../x'] }), /nằm trong/); await c.call('set_copy_files', { files: ['.env.test'] });
  ok('chọn thư mục khi có việc');

  const give = async (title, body, repo) => { const { id } = await w.web('POST', '/tasks', { projectId: A, title, body, botId: bot, repo }); await until('việc tới máy', () => c.task(id)); return id; };
  const is = (id, s) => until(`${id} ${s}`, async () => (await c.task(id))?.status === s && (await w.state()).tasks.find(t => t.id === id).status === s), logs = async id => (await w.web('GET', `/tasks/${id}`)).events;
  const a = await give('Đăng nhập bằng email', 'do: write api/login.ts export const ok = 1\ndo: run cat .env.test\ndo: write /tmp/vo-ngoai.txt x\ndo: run echo thu-hai');
  await c.call('start', { id: a });
  await is(a, 'asking'); v = await c.view(); assert.equal(v.asks[0].text, 'cat .env.test'); const now = await c.call('diff', { id: a }); assert.match(now, /api\/login\.ts/); assert.ok(!now.includes('.env.test')); 
  /* bấm lần nữa khi đang chạy thì không lỗi, và bot cũng không chạy thêm lần nào */
  await c.call('start', { id: a }); assert.equal((await c.view()).asks[0].id, v.asks[0].id);
  await c.call('answer', { id: v.asks[0].id, yes: true }); await until('câu hỏi 2', async () => (v = await c.view()).asks[0]?.text === 'echo thu-hai'); await c.call('answer', { id: v.asks[0].id, yes: false }); await is(a, 'review'); assert.equal((await logs(a)).filter(e => e.text.startsWith('Tôi đọc yêu cầu')).length, 1); ok('chạy, hỏi quyền, nộp kết quả');

  const wt = join(c.pick, 'du-an-a-worktrees/dang-nhap-bang-email'), d = await w.web('GET', `/tasks/${a}`), all = JSON.stringify([d, await w.state()]);
  assert.equal((await c.task(a)).branch, 'tuan/dang-nhap-bang-email'); assert.match(d.diff, /api\/login\.ts/);
  assert.ok(!all.includes('bi-mat-khong-duoc-lo'), 'lộ bí mật'); assert.match(all, /API_KEY=••••/); assert.ok(!d.diff.includes('.env.test')); assert.ok(!w.exists('/tmp/vo-ngoai.txt'));
  assert.ok(d.events.some(e => e.text.includes('chặn sửa file ngoài'))); assert.ok(d.events.some(e => e.text === 'Đã từ chối'));
  const pushed = w.git(join(w.dir, 'remote/du-an-a.git'), 'ls-tree', '-r', '--name-only', 'tuan/dang-nhap-bang-email'); assert.ok(pushed.includes('api/login.ts') && !pushed.includes('.env.test'));
  assert.equal(w.git(repo, 'status', '--porcelain'), '?? .env.test\n?? dang-do.txt'); assert.equal(w.git(repo, 'branch', '--show-current'), 'main'); assert.ok(w.exists(join(wt, '.env.test'))); ok('bí mật được che, code gốc không bị đụng');

  await w.web('POST', `/tasks/${a}/changes`, { note: 'Thêm test\ndo: write api/login.test.ts test' }); await is(a, 'changes'); await c.call('start', { id: a }); await is(a, 'review');
  assert.match((await w.web('GET', `/tasks/${a}`)).diff, /login\.test\.ts/); await bad(c.call('tidy', { id: a }), /chưa xong/); await w.web('POST', `/tasks/${a}/approve`); await is(a, 'done'); await c.call('tidy', { id: a }); assert.ok(!w.exists(wt) && w.exists(repo)); ok('yêu cầu sửa, duyệt, dọn worktree');

  const b1 = await give('Đăng nhập bằng email', 'do: say bắt đầu\ndo: sleep 60000'); await c.call('start', { id: b1 }); await until('nhật ký', async () => (await logs(b1)).some(e => e.text === 'bắt đầu')); assert.equal((await c.view()).jobs[b1].branch, 'tuan/dang-nhap-bang-email-2');
  const b2 = await give('Việc khác', 'do: write b.txt b'); await bad(c.call('start', { id: b2 }), /đang làm việc khác/); await c.call('stop', { id: b1 }); await is(b1, 'stopped'); ok('tạm dừng, tên nhánh không trùng');
  await c.call('start', { id: b1 }); await is(b1, 'review'); ok('làm tiếp phiên cũ');

  const x = await give('Sẽ bị huỷ', 'do: run echo cho'); await c.call('start', { id: x }); await is(x, 'asking'); await w.web('POST', `/tasks/${x}/cancel`); await is(x, 'cancelled'); await until('hết câu hỏi', async () => { const v = await c.view(); return !v.asks.length && !v.jobs[x].running; }); ok('huỷ khi đang hỏi');

  const f = await give('Sẽ hỏng', 'do: write f.txt f\ndo: crash'); await c.call('start', { id: f }); await is(f, 'failed'); assert.match((await logs(f)).at(-1).text, /boom/); await c.call('start', { id: f }); await is(f, 'review'); ok('Claude dừng đột ngột rồi làm lại');

  /* mất mạng giữa chừng: tắt server, bot vẫn làm, mở lại thì mọi thứ tới đủ */
  const o = await give('Mất mạng', 'do: sleep 1200\ndo: write o.txt o\ndo: say khi mất mạng'); await c.call('start', { id: o }); await is(o, 'working'); await until('chạy', async () => (await logs(o)).some(e => e.text.startsWith('Tôi đọc')));
  srv.p.removeAllListeners('exit'); srv.p.kill('SIGTERM'); await until('ngoại tuyến', async () => !(await c.view()).online); await until('xong khi mất mạng', async () => (await c.task(o)).status === 'review');
  srv = await w.server(); await is(o, 'review'); const L = await logs(o); assert.equal(L.filter(e => e.text === 'khi mất mạng').length, 1); ok('mất mạng không mất nhật ký');

  /* app bị tắt ngang khi bot đang chạy */
  const k = await give('Tắt ngang', 'do: say chạy\ndo: sleep 3000'); await c.call('start', { id: k }); await until('chạy', async () => (await logs(k)).some(e => e.text === 'chạy')); await c.restart(true); await is(k, 'stopped'); await c.call('start', { id: k }); await is(k, 'review'); ok('tắt app rồi mở lại');

  /* rule và skill của repo tới được bot, mà file riêng thì không */
  const src = join(w.dir, 'nguon'); w.git(w.dir, 'clone', '-q', join(w.dir, 'remote/du-an-a.git'), src); for (const d of ['.claude/rules', '.claude/skills/phat-hanh', 'docs', 'web']) mkdirSync(join(src, d), { recursive: true });
  for (const [f, t] of [['CLAUDE.md', 'Luôn dùng tab. @docs/quy-uoc.md @.env.test'], ['docs/quy-uoc.md', 'Tên file viết thường'], ['.claude/rules/test.md', 'Phải có test'], ['web/CLAUDE.md', 'Chỉ cho web'], ['.claude/skills/phat-hanh/SKILL.md', '---\nname: phat-hanh\ndescription: Cách đưa bản mới lên\n---\nCác bước chi tiết'], ['.claude/settings.json', '{"hooks":{}}']]) writeFileSync(join(src, f), t);
  w.git(src, 'add', '-A'); w.git(src, 'commit', '-qm', 'rule'); w.git(src, 'push', '-q', 'origin', 'HEAD:main');
  const g = await give('Theo rule', 'do: write g.txt g'); await c.call('start', { id: g }); await is(g, 'review'); assert.equal((await logs(g)).find(e => e.text === 'Đọc rule và skill của repo').detail, 'CLAUDE.md, docs/quy-uoc.md, .claude/rules/test.md, web/CLAUDE.md, 1 skill');
  const told = readdirSync(join(w.dir, 'fake')).map(f => w.read(join(w.dir, 'fake', f))).find(x => x.includes('do: write g.txt g')).split('[hết lời dặn]')[0]; for (const x of ['Bot Tuấn', 'Luôn dùng tab', 'Tên file viết thường', 'Phải có test', '- `web/CLAUDE.md`', '`.claude/skills/phat-hanh/SKILL.md`: phat-hanh. Cách đưa bản mới lên']) assert.ok(told.includes(x), x);
  for (const x of ['bi-mat-khong-duoc-lo', 'Chỉ cho web', 'Các bước chi tiết', 'hooks']) assert.ok(!told.includes(x), x); assert.ok(!readdirSync(c.data).some(f => /^(role|mcp|settings)-/.test(f)), 'còn file tạm');
  await w.web('POST', `/tasks/${g}/changes`, { note: 'do: write g2.txt g' }); await is(g, 'changes'); await c.call('start', { id: g }); await is(g, 'review'); assert.equal((await logs(g)).filter(e => e.text === 'Đọc rule và skill của repo').length, 1); assert.ok(!(await logs(a)).some(e => e.text.startsWith('Đọc rule'))); ok('bot nhận rule và skill của repo');

  /* tài liệu bot viết được gửi kèm để web hiện, trừ code, link trỏ ra ngoài repo, và giá trị bí mật */
  const dx = await give('Thiết kế', 'do: write docs/a.md "# Bảng\\nbi-mat-khong-duoc-lo"\ndo: write ui/login.html "<h1>Vào</h1>"\ndo: write a.ts 1\ndo: run ln -s ../../../../.gitconfig ngoai.md'); await c.call('start', { id: dx }); await until('hỏi tạo link', async () => (v = await c.view()).asks[0]?.taskId === dx); await c.call('answer', { id: v.asks[0].id, yes: true }); await is(dx, 'review');
  { const { docs } = await w.web('GET', `/tasks/${dx}`), by = Object.fromEntries(docs.map(x => [x.path, x.text])); assert.deepEqual(Object.keys(by).filter(p => p !== 'ngoai.md').sort(), ['docs/a.md', 'ui/login.html']); assert.equal(by['docs/a.md'].trim(), '# Bảng\n••••'); assert.ok(!(by['ngoai.md'] ?? '').includes('[user]')); assert.ok(!(await w.state()).tasks.some(t => 'docs' in t)); } await w.web('POST', `/tasks/${dx}/approve`); ok('tài liệu gửi kèm');

  /* repo từ chối nhánh: không chạy lại bot, chỉ đẩy lại */
  const hook = join(w.dir, 'remote/du-an-a.git/hooks/pre-receive'); writeFileSync(hook, '#!/bin/sh\necho khong-co-quyen >&2; exit 1\n', { mode: 0o755 }); const p = await give('Đẩy lỗi', 'do: write p.txt p'); await c.call('start', { id: p }); await is(p, 'failed'); assert.match((await logs(p)).at(-1).text, /Chưa đẩy được nhánh/);
  writeFileSync(hook, '#!/bin/sh\nexit 0\n', { mode: 0o755 }); const n = (await logs(p)).filter(e => e.text.startsWith('Tôi đọc')).length; await c.call('start', { id: p }); await is(p, 'review'); assert.equal((await logs(p)).filter(e => e.text.startsWith('Tôi đọc')).length, n); ok('đẩy nhánh lỗi rồi thử lại');

  /* thêm repo thứ hai: giao việc phải chọn repo, nhận việc phải có thư mục, code về đúng repo và đúng nhánh gốc */
  const url2 = 'https://github.com/nhom-ssh/giao-dien'; await save({ repos: [...project.repos, { url: url2, branch: 'dev' }] }); await bad(w.web('POST', '/tasks', { projectId: A, title: 'x', body: '', botId: bot }), /chọn repo/);
  const q = await give('Trang chủ', 'do: write trang-chu.tsx export default 1\ndo: run cat .env.test', url2); await bad(c.call('start', { id: q }), /chọn thư mục/); await bad(c.call('set_folder', { url: url2, path: repo }), /không phải repo nhom-ssh\/giao-dien/);
  await c.call('clone', { url: url2, path: c.pick }); const repo2 = join(c.pick, 'giao-dien'); writeFileSync(join(repo2, '.env.test'), 'KHOA=bi-mat-cua-repo-hai\n'); assert.deepEqual(Object.keys((await c.view()).folders).sort(), [url, url2]);
  await c.call('start', { id: q }); await is(q, 'asking'); assert.ok(w.exists(join(c.pick, 'giao-dien-worktrees/trang-chu/.env.test'))); await c.call('answer', { id: (await c.view()).asks[0].id, yes: true }); await is(q, 'review');
  const D = await w.web('GET', `/tasks/${q}`); assert.match(D.diff, /trang-chu\.tsx/); assert.ok(!JSON.stringify(D).includes('bi-mat-cua-repo-hai')); assert.match(w.git(join(w.dir, 'remote/giao-dien.git'), 'show', 'tuan/trang-chu:README.md'), /Giao diện/); assert.throws(() => w.git(join(w.dir, 'remote/du-an-a.git'), 'rev-parse', '--verify', 'tuan/trang-chu'));
  /* bỏ repo khỏi dự án: việc cũ vẫn làm tiếp và dọn được */
  await save(); await w.web('POST', `/tasks/${q}/changes`, { note: 'do: write them.ts 1' }); await is(q, 'changes'); await c.call('start', { id: q }); await is(q, 'review'); await w.web('POST', `/tasks/${q}/approve`); await is(q, 'done'); await c.call('tidy', { id: q }); ok('nhiều repo, đổi repo giữa chừng');

  /* dự án thứ hai: cùng bot, repo riêng, và bot nhận mô tả cùng quy trình của đúng dự án đó */
  const B = await w.project({ name: 'Dự án B', template: 'garden', description: 'Trang bán hoa', workflow: 'do: say theo quy trình B', repos: [{ url: url2, branch: 'dev' }] }); assert.equal((await c.view()).projects.length, 1); await w.hire(B, 'Bot Tuấn'); await until('thấy hai dự án', async () => (await c.view()).projects.length === 2);
  const giveB = async (title, body) => { const { id } = await w.web('POST', '/tasks', { projectId: B, title, body, botId: bot }); await until('việc tới', () => c.task(id)); return id; }, says = async (id, t) => (await logs(id)).filter(e => e.text === t).length;
  const b = await giveB('Trang hoa', 'do: write hoa.tsx 1'); assert.equal((await c.task(b)).projectId, B); await c.call('start', { id: b }); await is(b, 'review'); assert.equal(await says(b, 'theo quy trình B'), 1); assert.equal((await logs(b)).find(e => e.text === 'Đọc mô tả và quy trình dự án').detail, 'Dự án B');
  /* làm tiếp thì không đưa lại, đổi quy trình thì đưa bản mới */
  const redo = async note => { await w.web('POST', `/tasks/${b}/changes`, { note }); await is(b, 'changes'); await c.call('start', { id: b }); await is(b, 'review'); }; await redo('do: write hoa2.tsx 1'); assert.equal(await says(b, 'theo quy trình B'), 1);
  await w.web('PUT', `/projects/${B}`, { name: 'Dự án B', description: '', workflow: 'do: say quy trình mới', repos: [{ url: url2, branch: 'dev' }] }); await until('quy trình tới máy', async () => (await c.view()).projects.find(p => p.id === B).workflow.includes('mới')); await redo('do: write hoa3.tsx 1'); assert.equal(await says(b, 'quy trình mới'), 1);
  /* việc ở dự án B không cản đưa bot khỏi dự án A */
  await bad(w.web('DELETE', `/projects/${A}/bots/${bot}`), /chưa xong/); for (const t of (await w.state()).tasks.filter(t => t.projectId === A && !['done', 'cancelled'].includes(t.status))) await w.web('POST', `/tasks/${t.id}/cancel`);
  await w.web('DELETE', `/projects/${A}/bots/${bot}`); await bad(w.web('DELETE', `/projects/${B}/bots/${bot}`), /chưa xong/); await until('chỉ còn dự án B', async () => (await c.view()).projects.map(p => p.id).join() === B); ok('hai dự án, quy trình riêng');

  /* Claude Code cũ thì app chặn và nói rõ, thiếu chức năng thì chỉ nhắc, cập nhật xong tự hết */
  const ver = join(w.dir, 'fake/version'), cv = await giveB('Bản cũ', 'do: write cu.txt 1'); writeFileSync(ver, '2.1.100'); await bad(c.call('start', { id: cv }), /cần cập nhật/); assert.deepEqual((await c.view()).cli, { state: 'old', now: '2.1.100' }); assert.equal((await c.task(cv)).status, 'new');
  writeFileSync(ver, '2.1.300'); await c.call('start', { id: cv }); await is(cv, 'review'); assert.deepEqual((await c.view()).cli, { state: 'partial', now: '2.1.300' });
  writeFileSync(ver, '2.1.345'); await redo('do: write hoa4.tsx 1'); assert.equal((await c.view()).cli, null); ok('nhắc cập nhật Claude Code');

  /* web khác phiên bản: app phải nói rõ, không đứng im */
  const odd = createServer((q, s) => { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(q.url === '/api/join' ? { token: 't', memberId: 'm', name: 'Cam' } : { type: 'state', member: 'dạng khác' })); }); await new Promise(r => odd.listen(18809, r));
  const c2 = await w.client('cam', 18802); await c2.call('join', { server: 'localhost:18809', code: 'AAAA-AAAA', name: 'Cam' }); v = await c2.view(); assert.ok(v.linked && v.outdated && !v.online); odd.close(); odd.closeAllConnections(); ok('báo khi app và web khác phiên bản');

  await w.web('DELETE', `/members/${(await w.state()).members[0].id}`); await until('bị gỡ', async () => !(await c.view()).linked); assert.match((await c.view()).notice, /đã bị gỡ/); assert.ok(!w.exists(join(c.data, 'token'))); ok('gỡ member thì máy mất quyền');

  /* đổi mã thì mã cũ hết dùng; máy vào lại phải chờ thêm như mới, nhưng vẫn nhớ thư mục code */
  await w.web('POST', '/team/code'); await bad(c.call('join', hello), /Mã đội chưa đúng/); await c.connect('Tuấn', { name: 'Bot Tuấn 2', role: '', shape: 'leaf', color: '#E9A453' }); v = await c.view(); assert.deepEqual(v.projects, []); assert.equal(v.tasks.length, 0); await w.hire(A, 'Bot Tuấn 2'); await until('nhớ thư mục', async () => (await c.view()).folders[url]); ok('đổi mã đội, máy kết nối lại');
  console.log('Tất cả đều đạt');
} catch (e) { console.error(e); process.exitCode = 1; } finally { w.close(); }
