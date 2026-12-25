// node e2e/auto.mjs: member bật tự làm cho một dự án thì bot tự nhận việc, tự trả lời, tự chạy lệnh. Dự án khác vẫn phải bấm.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { until, world } from './lib.mjs';

const w = await world({ port: 18806 }), t0 = Date.now(), ok = s => console.log(`✓ ${s} (${((Date.now() - t0) / 1000).toFixed(1)}s)`), bad = (p, re) => assert.rejects(p, re), rest = ms => new Promise(r => setTimeout(r, ms));
try {
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1]; await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-dai-1' });
  const api = 'https://github.com/nhom-a/du-an-a', site = 'https://github.com/nhom-a/giao-dien', repos = [{ url: api, branch: 'main' }, { url: site, branch: 'dev' }], P = await w.project({ name: 'Tự làm', repos }), Q = await w.project({ name: 'Phải hỏi', repos });
  const t = await w.client('tuan', 18807), h = await w.client('hung', 18808, { FAKE_NO_AUTO: 'check' }); await t.connect('Tuấn', { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }); await h.connect('Hưng', { name: 'Bot Hưng', role: 'Frontend', shape: 'leaf', color: '#E9A453' });
  const T = await w.hire(P, 'Bot Tuấn'), H = await w.hire(P, 'Bot Hưng'); await w.web('PUT', `/projects/${Q}/bots/${T}`);
  await until('thấy dự án', async () => (await t.view()).projects.length === 2 && (await h.view()).projects[0]?.mates.length === 2);
  const task = async id => (await w.state()).tasks.find(x => x.id === id), is = (id, s) => until(`${id} ${s}`, async () => (await task(id))?.status === s), logs = async id => (await w.web('GET', `/tasks/${id}`)).events, has = async (id, x) => (await logs(id)).some(e => e.text === x);
  const give = async (botId, title, body, more = {}) => (await w.web('POST', '/tasks', { projectId: P, title, body, botId, repo: api, ...more })).id, act = (id, what, body) => w.web('POST', `/tasks/${id}/${what}`, body);

  /* chưa bật thì không có gì tự chạy; server không có cách nào bật thay */
  const a = await give(T, 'Việc đầu', 'do: run echo mot\ndo: write a.txt a'); await until('việc tới', () => t.task(a)); await rest(400); assert.equal((await task(a)).status, 'new'); assert.deepEqual((await t.view()).auto, []);
  await bad(t.call('set_auto', { project: 'la', on: true }), /không còn ở dự án/); assert.deepEqual((await t.view()).asked, []); await t.call('set_auto', { project: 'la', on: false }); assert.deepEqual((await t.view()).asked, []);
  /* mỗi dự án chỉ hỏi một lần: trả lời có hay không đều được nhớ, kể cả sau khi mở lại app */
  await t.call('set_auto', { project: P, on: false }); await t.restart(); await until('nối lại', async () => (await t.view()).online); assert.deepEqual([(await t.view()).asked, (await t.view()).auto], [[P], []]); await rest(400); assert.equal((await task(a)).status, 'new');
  await bad(w.web('PUT', `/projects/${P}/auto`, { on: true }), /./); ok('chưa bật thì vẫn chờ member');

  /* bật rồi nhưng chưa biết code ở đâu thì chờ, chọn xong là tự chạy */
  await t.call('set_auto', { project: P, on: true }); await rest(400); assert.equal((await task(a)).status, 'new'); await t.call('clone', { url: api, path: t.pick }); await is(a, 'review');
  assert.ok(await has(a, 'Bot tự nhận việc') && await has(a, 'Kết quả: mot')); assert.ok(!(await logs(a)).some(e => e.kind === 'ask')); ok('tự nhận việc, chạy lệnh không cần hỏi');
  await act(a, 'changes', { note: 'do: write a2.txt a' }); await until('sửa xong', async () => (await w.web('GET', `/tasks/${a}`)).diff?.includes('a2.txt')); ok('chủ dự án nhờ sửa thì tự làm tiếp');

  /* lần lượt từng việc, dự án kia không bị đụng */
  const q = await give(T, 'Dự án kia', 'do: run echo hai', { projectId: Q }), b1 = await give(T, 'Hàng 1', 'do: sleep 700\ndo: write b1.txt 1'), b2 = await give(T, 'Hàng 2', 'do: write b2.txt 1'); await is(b1, 'working'); assert.equal((await task(b2)).status, 'new');
  /* bấm nhận đúng việc bot vừa tự nhận thì không phải lỗi, còn việc khác thì vẫn phải chờ */
  await t.call('start', { id: b1 }); await bad(t.call('start', { id: b2 }), /đang làm việc khác/); await is(b1, 'review'); await is(b2, 'review'); assert.equal((await task(q)).status, 'new');
  await t.call('start', { id: q }); await is(q, 'asking'); const ask = (await t.view()).asks[0]; assert.equal(ask.text, 'echo hai'); await t.call('answer', { id: ask.id, yes: true }); await is(q, 'review'); ok('làm lần lượt, dự án chưa bật vẫn hỏi');

  /* lệnh nguy hiểm: Claude chặn, chặn nhiều lần thì tới member, kể cả khi đã tắt mục hỏi */
  await t.call('set_rules', { rules: { install: false, command: false, each: false } }); const d = await give(T, 'Nguy hiểm', 'do: run git push origin main\ndo: run echo nguy-hiem 1\ndo: run echo nguy-hiem 2\ndo: run echo nguy-hiem 3'); await is(d, 'asking'); const k = (await t.view()).asks[0]; assert.equal(k.text, 'echo nguy-hiem 3'); await t.call('answer', { id: k.id, yes: false }); await is(d, 'review');
  assert.ok(!(await logs(d)).some(e => e.text.startsWith('Kết quả'))); ok('lệnh bị chặn nhiều lần thì hỏi member');
  await t.call('set_rules', { rules: { install: true, command: true, each: true } }); const e = await give(T, 'Vẫn hỏi', 'do: run echo ba'); await is(e, 'asking'); await t.call('answer', { id: (await t.view()).asks[0].id, yes: true }); await is(e, 'review'); await t.call('set_rules', { rules: { install: true, command: true, each: false } }); ok('vẫn hỏi từng lệnh nếu member chọn');

  /* bấm dừng là dừng thật: bot không nhảy sang việc khác. Lỗi cũng vậy */
  const s1 = await give(T, 'Đang chạy', 'do: sleep 60000'), s2 = await give(T, 'Xếp sau', 'do: write s2.txt 1'); await until('chạy', async () => (await t.view()).jobs[s1]?.running); await until('việc sau tới', () => t.task(s2)); await t.call('stop', { id: s1 }); await is(s1, 'stopped'); await rest(500); assert.equal((await task(s2)).status, 'new'); await act(s1, 'cancel'); await is(s2, 'review'); ok('dừng thì chờ member, huỷ thì đi tiếp');
  const f1 = await give(T, 'Sẽ hỏng', 'do: crash'), f2 = await give(T, 'Sau việc hỏng', 'do: write f2.txt 1'); await is(f1, 'failed'); await rest(500); assert.equal((await task(f2)).status, 'new'); await t.call('start', { id: f1 }); await is(f1, 'review'); await is(f2, 'review'); ok('lỗi thì không làm hỏng cả hàng việc');

  /* bot kia hỏi: tự trả lời. Máy Hưng có Claude Code không tự xét lệnh được: quay về hỏi, không bỏ dở */
  await h.call('set_auto', { project: P, on: true }); for (const url of [api, site]) await h.call('clone', { url, path: h.pick });
  const c = await give(H, 'Hỏi rồi làm', 'do: ask Bot Tuấn | Cổng nào?\ndo: run echo bon\ndo: write c.txt 1', { after: [] }); await is(c, 'asking'); assert.ok(await has(c, 'Claude Code không tự xét lệnh được, bot sẽ hỏi bạn từng lệnh')); assert.ok((await logs(c)).some(x => /^Nghe được: Trả lời cho "Cổng nào\?"/.test(x.text))); assert.equal((await t.view()).questions.length, 0); ok('tự trả lời bot khác');
  await h.call('answer', { id: (await h.view()).asks[0].id, yes: true }); await is(c, 'review'); assert.ok(await has(c, 'Kết quả: bon')); assert.equal((await h.view()).unchecked, true); assert.match((await w.web('GET', `/tasks/${c}`)).diff, /c\.txt/); ok('không tự xét được thì quay về hỏi');

  /* tổ chức tắt chế độ tự xét: biết ngay từ đầu, mở phiên mới rồi hỏi như thường */
  const m = await w.client('mai', 18809, { FAKE_NO_AUTO: 'off' }); await m.connect('Mai', { name: 'Bot Mai', role: '', shape: 'bun', color: '#4FA39B' }); const M = await w.hire(P, 'Bot Mai'); await until('thấy dự án', async () => (await m.view()).projects.length); await m.call('set_auto', { project: P, on: true }); await m.call('clone', { url: api, path: m.pick });
  const g = await give(M, 'Bị tắt', 'do: run echo nam'); await is(g, 'asking'); await m.call('answer', { id: (await m.view()).asks[0].id, yes: true }); await is(g, 'review'); assert.ok(await has(g, 'Kết quả: nam')); ok('tổ chức tắt thì vẫn chạy được');

  /* tắt công tắc thì trở lại như cũ; ngắt máy thì không tự làm nữa; không còn file tạm */
  await t.call('set_auto', { project: P, on: false }); const z = await give(T, 'Sau khi tắt', ''); await until('việc tới', () => t.task(z)); await rest(400); assert.equal((await task(z)).status, 'new');
  for (const x of [t, h, m]) assert.ok(!readdirSync(x.data).some(f => /^(role|mcp|settings)-/.test(f)), 'còn file tạm'); ok('tắt thì trở lại như cũ');
  console.log('Tất cả đều đạt');
}
catch (e) { console.error(e); process.exitCode = 1; } finally { w.close(); }
