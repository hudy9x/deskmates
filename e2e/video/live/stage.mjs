// Phòng quay cho một dự án thật, kéo dài nhiều giờ: server riêng, một máy member dùng Claude Code thật, và repo thật.
// Tắt đi mở lại vẫn còn dữ liệu, vì mọi thứ nằm trong một thư mục cố định ngoài repo này.
//   node e2e/video/live/stage.mjs <thư mục>          mở phòng quay
//   node e2e/video/live/do.mjs '<lệnh>'              điều khiển: bấm, quay, chờ bot
// TỐN LƯỢT CLAUDE THẬT. Chỉ mở khi chủ dự án đã đồng ý.
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until } from '../../lib.mjs';
import { A, openTab, W } from '../studio.mjs';
import { costs } from './costs.mjs';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url)), DIR = process.argv[2], PORT = 18890, URL_ = `http://localhost:${PORT}`, UI = `http://127.0.0.1:${PORT + 2}`, sleep = ms => new Promise(r => setTimeout(r, ms));
if (!DIR?.startsWith('/')) throw new Error('Cần đường dẫn đầy đủ tới thư mục của phòng quay');
for (const d of ['bin', 'runs', 'frames', 'code', 'machine', 'chrome', 'shots']) mkdirSync(join(DIR, d), { recursive: true });
/* ghi lại những gì Claude trả về để tính chi phí. App không đọc phần này */
const claude = execFileSync('which', ['claude'], { encoding: 'utf8' }).trim(), gh = execFileSync('which', ['gh'], { encoding: 'utf8' }).trim();
writeFileSync(join(DIR, 'bin/claude'), `#!/bin/bash
export SHELL=/bin/bash
case " $* " in
  *" -p "*) set -o pipefail; f="${DIR}/runs/$(date +%s)-$$"; printf '%s\\0' "$PWD" "$@" > "$f.args"; "${claude}" "$@" | tee "$f.jsonl";;
  *) exec "${claude}" "$@";;
esac
`, { mode: 0o755 });
/* dùng cấu hình git của máy, thêm đăng nhập GitHub qua gh, không sửa file của người dùng */
writeFileSync(join(DIR, 'gitconfig'), `[include]\n\tpath = ${homedir()}/.gitconfig\n[credential "https://github.com"]\n\thelper =\n\thelper = !${gh} auth git-credential\n`);
const meta = join(DIR, 'stage.json'), S = existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')) : { login: { email: 'chu@example.test', password: randomBytes(9).toString('hex') }, steps: [], spans: [] }, save = () => writeFileSync(meta, JSON.stringify(S, null, 1), { mode: 0o600 });
save();

const kids = [], start = (cmd, args, env, ready) => new Promise((ok, no) => { const p = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; kids.push(p); const on = d => { log += d; appendFileSync(join(DIR, 'stage.log'), d); if (ready.test(log)) ok({ p, log: () => log }); }; p.stdout.on('data', on); p.stderr.on('data', on); p.on('exit', c => no(new Error(`${cmd} dừng (${c}): ${log.slice(-600)}`))); });
const srv = await start(process.execPath, [join(ROOT, 'apps/server/src/index.ts')], { PATH: process.env.PATH, HOME: homedir(), PORT: String(PORT), APP_URL: URL_, DATA_DIR: join(DIR, 'data'), NODE_ENV: 'production' }, /đang chạy tại/);
let cookie = '';
const api = async (method, path, body) => { const r = await fetch(URL_ + '/api' + path, { method, headers: { origin: URL_, cookie, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); const c = r.headers.getSetCookie(); if (c.length) cookie = c.map(x => x.split(';')[0]).join('; '); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.error ?? r.status); return j; };
const state = () => new Promise((ok, no) => { const ws = new WebSocket(URL_.replace('http', 'ws') + '/live/web', { headers: { origin: URL_, cookie } }); ws.onmessage = m => { ok(JSON.parse(m.data)); ws.close(); }; ws.onerror = no; });
const setup = await api('GET', '/setup'); if (!setup.needed) await api('POST', '/auth/sign-in/email', S.login);
const env = { ...process.env, SHELL: '/usr/bin/false' /* để PATH dưới đây được giữ nguyên thứ tự */, PATH: `${DIR}/bin:${process.env.PATH}`, GIT_CONFIG_GLOBAL: join(DIR, 'gitconfig'), BRIDGE_PICK: join(DIR, 'code'), BRIDGE_ORIGIN: UI };
for (const k of Object.keys(env)) if (/^(CLAUDE|ANTHROPIC)/.test(k)) delete env[k]; // phòng quay có thể được mở từ trong một phiên Claude khác
await start(join(ROOT, 'apps/desktop-client/src-tauri/target/debug/examples/bridge'), [join(DIR, 'machine'), String(PORT + 1)], env, /bridge \d+/);
const call = async (cmd, args = {}) => { const r = await (await fetch(`http://127.0.0.1:${PORT + 1}/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cmd, args }) })).json(); if (r.error) throw new Error(r.error); return r.ok; };
const ui = join(DIR, 'ui'); execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', 'development', '--outDir', ui, '--emptyOutDir', '--logLevel', 'error'], { cwd: join(ROOT, 'apps/desktop-client'), env: { ...process.env, NODE_ENV: 'development', VITE_BRIDGE: `http://127.0.0.1:${PORT + 1}` }, stdio: 'inherit' });
createServer((q, r) => { const f = join(ui, q.url === '/' ? 'index.html' : new URL(q.url, UI).pathname); try { r.setHeader('content-type', { html: 'text/html', js: 'text/javascript', css: 'text/css' }[f.split('.').at(-1)] ?? 'application/octet-stream'); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); } }).listen(PORT + 2, '127.0.0.1');

/* ---------- quay ----------
   live: quay liền mạch. fast: mỗi 3 giây một hình, lúc dựng thì cả đoạn được ép về vài giây. Tắt thì đoạn đó không có trong video. */
let mode = 'off', n = Date.now(); const tabs = {}, now = () => Date.now() / 1000;
const keep = name => x => { const f = `frames/${name}-${++n}.jpg`; writeFileSync(join(DIR, f), Buffer.from(x.data, 'base64')); appendFileSync(join(DIR, 'frames.jsonl'), JSON.stringify([name, x.metadata?.timestamp ?? now(), f]) + '\n'); };
const still = () => Promise.all(Object.entries(tabs).map(async ([k, t]) => keep(k)({ data: (await t.cdp('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).data })));
for (const [k, size] of [['web', W], ['app', A]]) { tabs[k] = await openTab(join(DIR, 'chrome'), k, size, keep(k)); kids.push(tabs[k].p); }
const { web, app } = tabs; await app.to(UI + '/'); await web.to(URL_);
const signIn = () => web.js(`fetch('/api/auth/sign-in/email',{method:'POST',headers:{'content-type':'application/json'},body:${JSON.stringify(JSON.stringify(S.login))}}).then(r=>r.status)`);
if (!setup.needed) { await signIn(); await web.to(URL_); }
setInterval(() => { if (mode === 'fast') void still().catch(() => {}); }, 3000);
const rec = {
  mode: () => mode,
  /** len: số giây trong video cho cả đoạn, chỉ dùng với fast. */
  async set(to, len) { if (mode === 'live') for (const t of [web, app]) await t.cdp('Page.stopScreencast'); if (mode !== 'off') S.spans.at(-1).to = now(); mode = to; if (to !== 'off') { S.spans.push({ mode: to, from: now(), len }); await still(); } if (to === 'live') for (const t of [web, app]) await t.cdp('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 }); save(); },
};
const cap = (title, sub, active, more = {}) => { S.steps.push({ t: now(), title, sub, active, right: 'nam', ...more }); save(); };
const shot = async (name, t = web) => { const f = join(DIR, 'shots', name + '.png'); writeFileSync(f, Buffer.from((await t.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); return f; };
const tasks = async () => (await state()).tasks, task = async title => (await tasks()).find(t => t.title === title || t.id === title), rest = sleep;
/** Chờ một việc tới trạng thái mong muốn, và báo ngay khi có chuyện cần người. */
const wait = async (id, want, max = 7200) => { const end = Date.now() + max * 1000; for (;;) {
  const L = await tasks(), t = L.find(x => x.id === id), v = await call('view');
  if ([].concat(want).includes(t?.status)) return { ok: t.status };
  const bad = L.filter(x => x.projectId === t?.projectId && (x.status === 'failed' || x.status === 'stopped' || x.held)); if (bad.length) return { need: bad.map(x => ({ id: x.id, title: x.title, status: x.status, held: x.held })) };
  if (v.asks.length) return { asks: v.asks }; if (Date.now() > end) return { late: t?.status }; await sleep(2000);
} };

const box = { S, save, DIR, URL: URL_, UI, api, state, call, web, app, rec, cap, shot, tasks, task, wait, until, rest, signIn, sleep, costs: () => costs(DIR), code: () => srv.log().match(/mã cài đặt: (\w+)/)?.[1] };
const AsyncFunction = (async () => {}).constructor;
createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', async () => { let out; try { out = { ok: await new AsyncFunction(...Object.keys(box), b)(...Object.values(box)) }; } catch (e) { out = { error: e.stack }; } r.end(JSON.stringify(out)); }); }).listen(PORT + 3, '127.0.0.1');
const close = async () => { if (mode !== 'off') await rec.set('off').catch(() => {}); for (const k of kids) { k.removeAllListeners('exit'); k.kill('SIGINT'); } await sleep(1500); process.exit(); };
process.on('SIGINT', close); process.on('SIGTERM', close); process.on('unhandledRejection', e => console.error('!!', e));
console.log(`Phòng quay đã mở: web ${URL_}, app ${UI}, dữ liệu ${DIR}`);
