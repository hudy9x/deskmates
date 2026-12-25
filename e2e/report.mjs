// node e2e/report.mjs: báo cáo chi phí. Bot giả báo số như bản thật: tiền cộng dồn cả phiên, mỗi lượt opus $1, sonnet $0,5, haiku $0,25.
import assert from 'node:assert/strict';
import { until, world } from './lib.mjs';

const w = await world({ port: 18854 }), t0 = Date.now(), ok = s => console.log(`✓ ${s} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
try {
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1]; await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-dai-1' });
  const api = 'https://github.com/nhom-a/du-an-a', P = await w.project({ name: 'Bán hoa', repos: [{ url: api, branch: 'main' }] }), other = await w.project({ name: 'Dự án khác', repos: [{ url: api, branch: 'main' }] });
  const [t, h] = await Promise.all([w.client('tuan', 18855), w.client('hung', 18856)]), look = { shape: 'drop', color: '#A794D6' }; await t.connect('Tuấn', { name: 'Bot Tuấn', role: 'Backend', ...look }); await h.connect('Hưng', { name: 'Bot Hưng', role: 'Frontend', ...look });
  const T = await w.hire(P, 'Bot Tuấn'), H = await w.hire(P, 'Bot Hưng'); for (const c of [t, h]) { await until('repo', async () => (await c.view()).projects[0]?.mates.length === 2); await c.call('clone', { url: api, path: c.pick }); }
  await h.call('save_bot', { id: H, bot: { name: 'Bot Hưng', role: 'Frontend', ...look }, model: 'sonnet' });
  const task = async id => (await w.state()).tasks.find(x => x.id === id), is = (id, s) => until(`${id} ${s}`, async () => (await task(id))?.status === s), report = (p = P) => w.web('GET', `/projects/${p}/report`), cost = async id => (await w.web('GET', `/tasks/${id}`)).cost;
  const give = async (botId, title, body, more = {}) => (await w.web('POST', '/tasks', { projectId: P, title, body, botId, repo: api, ...more })).id, act = (id, what, body) => w.web('POST', `/tasks/${id}/${what}`, body);
  const run = async (c, id) => { await until('việc tới', async () => { const v = await c.view(); return !v.jobs[id]?.running && ['new', 'changes', 'stopped', 'failed'].includes(v.tasks.find(t => t.id === id)?.status); }); await c.call('start', { id }); };
  assert.equal((await report()).total.runs, 0);

  /* mục tiêu: một lượt chia việc, rồi hai việc của hai bot */
  const step = (title, description, teammate) => ({ title, description, teammate, repository: 'nhom-a/du-an-a', after: [] });
  const goal = await give(T, 'Đăng nhập', `do: plan ${JSON.stringify([step('API', 'do: write a.txt 1', 'Bot Tuấn'), step('Màn hình', 'do: write b.txt 1\ndo: ask Bot Tuấn | Trả mã gì?', 'Bot Hưng')])}`, { kind: 'plan' });
  await run(t, goal); await is(goal, 'review'); assert.deepEqual([(await cost(goal)).usd, (await cost(goal)).runs], [1, 1]); await act(goal, 'approve');
  const kids = (await w.state()).tasks.filter(x => x.goal === goal), A = kids.find(x => x.title === 'API').id, B = kids.find(x => x.title === 'Màn hình').id;
  await run(t, A); await is(A, 'review'); assert.equal((await cost(A)).usd, 1); ok('một lượt chạy có số ngay khi nộp');

  /* sửa hai lần: Claude báo tiền cộng dồn 2 rồi 3, app chỉ được gửi phần tăng thêm */
  for (const n of [2, 3]) { await act(A, 'changes', { note: `Sửa\ndo: write a.txt ${n}` }); await is(A, 'changes'); await run(t, A); await is(A, 'review'); const c = await cost(A); assert.deepEqual([c.runs, c.usd, c.output], [n, n, 50 * n]); } ok('phiên nối tiếp không bị tính tiền hai lần');

  /* bot trả lời bot khác: tính cho bot được hỏi, ở phiên tách ra nên cũng không cộng cả tiền của phiên gốc */
  await run(h, B); const q = await until('câu hỏi', async () => (await t.view()).questions[0]); await t.call('reply', { id: q.id }); await is(B, 'review'); assert.deepEqual([(await cost(A)).usd, (await cost(A)).runs, (await cost(B)).usd], [4, 4, .5]);
  await act(A, 'changes', { note: 'Sửa\ndo: write a.txt 4' }); await is(A, 'changes'); await run(t, A); await is(A, 'review'); { const c = await cost(A); assert.ok(c.usd === c.runs && c.runs >= 5, JSON.stringify(c)); } ok('lượt trả lời tính cho bot được hỏi');

  /* bị dừng giữa chừng và bị chết: còn token vào, thiếu tiền, rồi làm tiếp thì chỉ thêm tiền của lượt mới */
  const S = await give(H, 'Dừng rồi làm tiếp', 'do: say đang làm\ndo: sleep 30000'); await run(h, S); await until('chạy', async () => (await w.web('GET', `/tasks/${S}`)).events.some(e => e.text === 'đang làm')); await h.call('stop', { id: S }); await is(S, 'stopped');
  { const c = await until('số của lượt bị dừng', () => cost(S)); assert.deepEqual([c.runs, c.partial, c.usd, c.output, c.input, c.cacheRead], [1, 1, 0, 0, 100, 1000]); }
  await run(h, S); await is(S, 'review'); assert.deepEqual([(await cost(S)).runs, (await cost(S)).partial, (await cost(S)).usd], [2, 1, .5]);
  const X = await give(H, 'Chết giữa chừng', 'do: crash'); await run(h, X); await is(X, 'failed'); assert.deepEqual([(await cost(X)).partial, (await cost(X)).usd], [1, 0]); ok('lượt bị ngắt được đánh dấu là thiếu số');

  /* cộng theo bot, mục tiêu, model đều khớp với tổng */
  const r = await report(), sum = (L, k) => L.reduce((n, x) => n + x[k], 0), a = (await cost(A)).usd; assert.equal(r.total.usd, 1 + a + .5 + .5); assert.equal(r.total.partial, 2); assert.equal(r.blank, 0);
  for (const L of [r.bots, r.goals, r.models]) for (const k of ['runs', 'partial', 'usd', 'input', 'output', 'cacheRead', 'cacheWrite', 'ms']) assert.equal(sum(L, k), r.total[k], k);
  assert.deepEqual(r.bots.map(b => [b.name, b.usd, b.models]), [['Bot Tuấn', 1 + a, ['claude-opus-5-5']], ['Bot Hưng', 1, ['claude-sonnet-5-5']]]); assert.deepEqual(r.goals.map(g => [g.id, g.usd, g.by]), [[goal, 1.5 + a, [1 + a, .5]], [null, .5, [0, .5]]]); assert.deepEqual(r.models.map(m => m.id), ['claude-opus-5-5', 'claude-sonnet-5-5']);
  assert.equal((await cost(goal)).usd, 1.5 + a); assert.equal((await report(other)).total.runs, 0); await assert.rejects(report('la'), /Không tìm thấy dự án/); ok('cộng theo bot, mục tiêu, model');

  /* rớt mạng: số nằm trong hàng đợi, nối lại thì gửi đúng một lần */
  const O = await give(T, 'Lúc mất mạng', 'do: say bắt đầu\ndo: sleep 1500\ndo: write c.txt 1'); await run(t, O); await until('chạy', async () => (await w.web('GET', `/tasks/${O}`)).events.some(e => e.text === 'bắt đầu')); await new Promise(r => { srv.p.removeAllListeners('exit'); srv.p.on('exit', r); srv.p.kill('SIGKILL'); });
  await until('bot xong', async () => !(await t.view()).jobs[O].running); await w.server(); await is(O, 'review'); assert.deepEqual([(await cost(O)).runs, (await cost(O)).usd], [1, 1]); assert.equal((await report()).total.usd, r.total.usd + 1); ok('mất mạng không mất số, không đếm trùng');
  console.log('Tất cả đều đạt');
} catch (e) { console.error(e); process.exitCode = 1; } finally { w.close(); }
