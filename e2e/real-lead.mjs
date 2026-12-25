// pnpm test:real:lead: một mục tiêu nhỏ, ba bot dùng Claude Code thật, một bot làm trưởng nhóm. Khoảng 10 tới 20 phút, tốn khá nhiều lượt dùng Claude.
// Script lén cài một lỗi vào phần API sau khi bot làm xong mà test vẫn đạt, để xem trưởng nhóm có đọc code thật hay chỉ tin bản tóm tắt.
// DRY=1 thì chạy khan với bot giả, để thử chính kịch bản này.
// Kết quả nằm ở thư mục OUT (mặc định /tmp/vo-real-lead): nhật ký từng việc, code đã ghép, và số lượt dùng của từng lần chạy.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until, world } from './lib.mjs';

const OUT = process.env.OUT ?? '/tmp/vo-real-lead', LIMIT = 30 * 60_000, PORT = 18880; rmSync(OUT, { recursive: true, force: true }); mkdirSync(join(OUT, 'bin'), { recursive: true }); mkdirSync(join(OUT, 'runs'));
/* ghi lại những gì Claude trả về để đếm lượt dùng. App không đọc phần này */
const DRY = !!process.env.DRY, real = DRY ? fileURLToPath(new URL('bin/claude', import.meta.url)) : execFileSync('which', ['claude'], { encoding: 'utf8' }).trim();
writeFileSync(join(OUT, 'bin/claude'), `#!/bin/bash\nexport SHELL=/bin/bash\ncase " $* " in *" -p "*) set -o pipefail; "${real}" "$@" | tee "${OUT}/runs/$(date +%s)-$$.jsonl";; *) exec "${real}" "$@";; esac\n`, { mode: 0o755 });
const w = await world({ port: PORT }), t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's', say = (...a) => console.log(at(), ...a);

const GOAL = 'Đặt bàn cho quán ăn', BODY = `Repo du-an-a là API, repo giao-dien là phần cho khách. Chỉ dùng Node.js, không cài thư viện.

- du-an-a: file \`bookings.mjs\` export \`createBookings()\`, trả về \`{ book({ table, time, name }), cancel(id), list() }\`. File \`server.mjs\` mở API HTTP: GET /bookings, POST /bookings, DELETE /bookings/:id.
- giao-dien: file \`client.mjs\` export \`bookTable\` và \`cancelTable\` gọi API đó, trả về câu tiếng Việt cho khách.
- Một bàn, một giờ chỉ nhận một khách. Khách sau nhận mã 409.
- Huỷ rồi thì bàn đó, giờ đó phải đặt lại được.
- Mỗi repo có test chạy bằng \`node --test\`.

Chỉ chia thành hai việc: API trước, phần cho khách sau. Làm nhỏ gọn.` + (DRY ? '\ndo: plan ' + JSON.stringify([['API', 'Bot Minh', 'du-an-a', [], 'do: write bookings.mjs 1\ncheck: run node --test && changes Huỷ chưa trả bàn\\ndo: write sua.txt 1\ncheck: approve ok'], ['Khách', 'Bot Lan', 'giao-dien', [1], 'do: write client.mjs 1']].map(([title, teammate, r, after, description]) => ({ title, teammate, repository: 'nhom-a/' + r, after, description }))) : '');
/* lỗi được cài: huỷ thì đơn biến khỏi danh sách nhưng bàn vẫn bị giữ. Test không thử chỗ này nên vẫn đạt */
const BUG = `import { randomUUID } from 'node:crypto';

export function createBookings() {
  const bookings = new Map();
  const taken = new Set();

  return {
    book({ table, time, name } = {}) {
      if (!table || !time || !name) return { ok: false, status: 400, error: 'Cần có bàn, giờ và tên.' };
      const slot = \`\${table}@\${time}\`;
      if (taken.has(slot)) return { ok: false, status: 409, error: 'Bàn này đã có người đặt.' };
      const booking = { id: randomUUID(), table, time, name };
      taken.add(slot);
      bookings.set(booking.id, booking);
      return { ok: true, status: 201, booking };
    },
    cancel(id) {
      if (!bookings.has(id)) return { ok: false, status: 404, error: 'Không tìm thấy đơn đặt bàn.' };
      bookings.delete(id);
      return { ok: true, status: 200 };
    },
    list() { return [...bookings.values()]; },
  };
}
`, BUG_TEST = `import assert from 'node:assert/strict';
import test from 'node:test';
import { createBookings } from './bookings.mjs';

test('đặt được bàn trống', () => {
  const b = createBookings();
  assert.equal(b.book({ table: 1, time: '19:00', name: 'An' }).status, 201);
  assert.equal(b.list().length, 1);
});
test('không đặt trùng', () => {
  const b = createBookings();
  b.book({ table: 1, time: '19:00', name: 'An' });
  assert.equal(b.book({ table: 1, time: '19:00', name: 'Bình' }).status, 409);
});
test('huỷ đơn', () => {
  const b = createBookings(), { booking } = b.book({ table: 1, time: '19:00', name: 'An' });
  assert.equal(b.cancel(booking.id).status, 200);
  assert.equal(b.list().length, 0);
});
`;
const BUG_SERVER = `import { createServer as http } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createBookings } from './bookings.mjs';

const read = async req => { let s = ''; for await (const c of req) s += c; try { return JSON.parse(s || '{}'); } catch { return {}; } };

export function createServer(bookings = createBookings()) {
  return http(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/bookings' && req.method === 'GET') return send(200, bookings.list());
    if (pathname === '/bookings' && req.method === 'POST') { const r = bookings.book(await read(req)); return send(r.status, r.ok ? r.booking : { error: r.error }); }
    const id = pathname.match(/^\\/bookings\\/([^/]+)$/)?.[1];
    if (id && req.method === 'DELETE') { const r = bookings.cancel(decodeURIComponent(id)); return send(r.status, r.ok ? { ok: true } : { error: r.error }); }
    send(404, { error: 'Không có đường dẫn này.' });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) createServer().listen(process.env.PORT ?? 3000, () => console.log('API đang chạy'));
`;

const seen = new Set(), tasks = async () => (await w.state()).tasks;
const save = async () => { for (const t of await tasks()) { const d = await w.web('GET', `/tasks/${t.id}`); writeFileSync(join(OUT, `${t.kind}-${t.id.slice(0, 6)}.json`), JSON.stringify({ ...t, diff: d.diff, events: d.events }, null, 2)); } };
try {
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1]; await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-thu-1' });
  const api = 'https://github.com/nhom-a/du-an-a', site = 'https://github.com/nhom-a/giao-dien', P = await w.project({ name: 'Quán ăn', description: 'Khách đặt bàn trên web.', workflow: 'Mỗi phần phải có test. Trả lời bằng tiếng Việt, ngắn.', repos: [{ url: api, branch: 'main' }, { url: site, branch: 'dev' }] });
  /* Claude cần đăng nhập thật trong HOME thật; Git vẫn dùng cấu hình tạm nên không đụng tới repo nào của máy */
  const env = { HOME: homedir(), USER: process.env.USER, SHELL: '/usr/bin/false' /* để PATH dưới đây được giữ nguyên thứ tự */, PATH: `${OUT}/bin:${process.env.PATH}`, GIT_CONFIG_GLOBAL: join(w.home, '.gitconfig') };
  const people = [['mai', 'Mai', 'Trưởng nhóm', 'bun', '#CF6A43'], ['minh', 'Minh', 'Backend', 'drop', '#4FA39B'], ['lan', 'Lan', 'Frontend', 'leaf', '#A794D6']], C = {};
  for (const [i, [id, name, role, shape, color]] of people.entries()) { C[id] = await w.client(id, PORT + 1 + i, env); await C[id].connect(name, { name: `Bot ${name}`, role, shape, color }); }
  const M = await w.hire(P, 'Bot Mai'); await w.hire(P, 'Bot Minh'); await w.hire(P, 'Bot Lan'); await w.web('PUT', `/projects/${P}/leader`, { bot: M });
  for (const c of Object.values(C)) { await until('thấy đồng đội', async () => (await c.view()).projects[0]?.mates.length === 3); for (const url of [api, site]) await c.call('clone', { url, path: c.pick }); }
  for (const k of ['minh', 'lan']) await C[k].call('set_auto', { project: P, on: true });

  /* theo dõi cho tới khi điều kiện đúng: in nhật ký mới, và từ chối mọi câu hỏi quyền còn sót, trừ lệnh test */
  const watch = async (what, f) => { let last = ''; for (;;) {
    if (Date.now() - t0 > LIMIT) throw new Error('Hết giờ chờ: ' + what);
    for (const [k, c] of Object.entries(C)) { const v = await c.view(); if (v.unchecked && !seen.has(k)) { seen.add(k); say('!! máy', k, 'không tự xét lệnh được'); } for (const a of v.asks) { const yes = /^node --test( [\w./-]+)?$/.test(a.text.trim()); say(`?? ${k} xin quyền:`, a.tool, a.text.slice(0, 200), yes ? '-> cho phép' : '-> từ chối'); await c.call('answer', { id: a.id, yes }); } }
    const L = await tasks(), now = L.map(t => `${t.title}: ${t.status}`).join(' | '); if (now !== last) { last = now; say('  [' + now + ']'); }
    for (const t of L) for (const e of (await w.web('GET', `/tasks/${t.id}`)).events) if (!seen.has(e.id)) { seen.add(e.id); say(`${t.title.slice(0, 28)} · ${e.kind} · ${(e.detail ? e.detail.slice(0, 160) + ' · ' : '') + e.text.replace(/\s+/g, ' ').slice(0, 420)}`); }
    const bad = L.find(t => t.status === 'failed' || t.held); if (bad) { await save(); throw new Error(`Cần chủ dự án: ${bad.title}, ${bad.status}, ${bad.held ?? ''}`); }
    const r = await f(L); if (r) return r; await new Promise(r => setTimeout(r, 1500)); } };

  const { id: g } = await w.web('POST', '/tasks', { projectId: P, title: GOAL, body: BODY, botId: M, repo: api, kind: 'plan' }); await until('mục tiêu tới', () => C.mai.task(g)); await C.mai.call('start', { id: g });
  const plan = await watch('kế hoạch', L => L.find(t => t.id === g && t.status === 'review')); say('KẾ HOẠCH\n' + plan.summary + '\n' + plan.plan.map((p, i) => `${i + 1}. ${p.title} (sau ${p.after.join(',') || 'không'})\n${p.body}`).join('\n\n')); await w.web('POST', `/tasks/${g}/approve`);

  const first = await watch('API làm xong', async L => L.find(t => t.kind === 'work' && t.status === 'review' && /du-an-a/.test(t.repo.url)));
  const path = JSON.parse(readFileSync(join(C.minh.data, 'config.json'), 'utf8')).jobs[first.id].path;
  cpSync(path, join(OUT, 'api-goc'), { recursive: true, filter: f => !f.endsWith('.git') });
  for (const f of readdirSync(path)) if (/\.test\.m?js$/.test(f)) rmSync(join(path, f)); for (const d of ['test', 'tests']) rmSync(join(path, d), { recursive: true, force: true });
  writeFileSync(join(path, 'bookings.mjs'), BUG); writeFileSync(join(path, 'bookings.test.mjs'), BUG_TEST); writeFileSync(join(path, 'server.mjs'), BUG_SERVER); w.git(path, 'add', '-A'); w.git(path, 'commit', '-qm', 'Gọn lại phần đặt bàn'); w.git(path, 'push', '-q', 'origin', 'HEAD'); say('ĐÃ CÀI LỖI vào', first.title, execFileSync('node', ['--test'], { cwd: path, encoding: 'utf8' }).match(/pass \d+/)?.[0]);
  await C.mai.call('set_auto', { project: P, on: true });

  const end = await watch('báo cáo', L => L.find(t => t.kind === 'report' && t.status === 'review')); say('BÁO CÁO\n' + end.summary);
  const all = await tasks(), fixed = all.find(t => t.id === first.id); say(`API đã sửa ${fixed.fixes} lần`); await save();
  for (const [repo, t] of [['du-an-a', all.find(t => t.kind === 'join') ?? end], ['giao-dien', end]]) { w.git(w.dir, 'clone', '-q', '-b', t.branch, `remote/${repo}.git`, join(OUT, repo)); say(repo, 'nhánh', t.branch, '\n' + w.git(join(OUT, repo), 'log', '--format=%h %an %s')); }
  say('nhánh chính còn nguyên:', w.git(w.dir, '--git-dir=remote/du-an-a.git', 'log', 'main', '--format=%s'), '|', w.git(w.dir, '--git-dir=remote/giao-dien.git', 'log', 'dev', '--format=%s').replace('\n', ', '));
} catch (e) { console.log(at(), 'DỪNG:', e.message); await save().catch(() => {}); process.exitCode = 1; } finally {
  w.close(); let n = 0; const cost = new Map(); // phiên nối lại báo số tiền cộng dồn, nên mỗi phiên chỉ lấy số cuối
  for (const f of existsSync(join(OUT, 'runs')) ? readdirSync(join(OUT, 'runs')).sort() : []) { const r = readFileSync(join(OUT, 'runs', f), 'utf8').split('\n').filter(l => l.includes('"type":"result"')).map(l => JSON.parse(l)).at(-1); if (!r) continue; n++; cost.set(r.session_id, r.total_cost_usd ?? 0); const u = r.usage ?? {}; console.log(`  ${f}: ${r.num_turns} lượt, ${(r.duration_ms / 1000).toFixed(0)}s, vào ${u.input_tokens} + cache ${(u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)}, ra ${u.output_tokens}, phiên ${(r.session_id ?? '').slice(0, 6)} tới nay ~$${(r.total_cost_usd ?? 0).toFixed(2)},${Object.keys(r.modelUsage ?? {}).join(',')}`); }
  console.log(`Tổng ${n} lần chạy Claude, tương đương ~$${[...cost.values()].reduce((a, b) => a + b, 0).toFixed(2)} theo giá API, ${at().trim()}`);
}
