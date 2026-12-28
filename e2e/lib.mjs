// Dựng một môi trường thử hoàn toàn trong thư mục tạm: repo Git, server, và phần lõi deskmate-client.
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..');
export const until = async (what, f, ms = 15000, step = 60) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await f(); if (v) return v; await new Promise(r => setTimeout(r, step)); } throw new Error('Hết giờ chờ: ' + what); };

export async function world({ port = 18800, origin, db } = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'vo-e2e-'))), home = join(dir, 'home'), kids = [], URL_ = `http://localhost:${port}`;
  for (const d of ['home', 'fake', 'remote']) mkdirSync(join(dir, d));
  /* nhom-ssh: https bị từ chối, chỉ vào được bằng SSH, như repo riêng tư trên máy dùng khoá SSH */
  /* link GitHub giả được git đổi sang một repo trên đĩa, nên app không cần cửa sau nào để thử */
  writeFileSync(join(home, '.gitconfig'), `[user]\n\tname = Tuan\n\temail = tuan@example.test\n[init]\n\tdefaultBranch = main\n[url "file://${dir}/remote/"]\n\tinsteadOf = https://github.com/nhom-a/\n\tinsteadOf = git@github.com:nhom-ssh/\n[url "file://${dir}/khong-co/"]\n\tinsteadOf = https://github.com/nhom-ssh/\n`);
  const env = { HOME: home, SHELL: '/bin/sh', PATH: `${HERE}/bin:${dirname(process.execPath)}:/usr/bin:/bin`, FAKE_DIR: join(dir, 'fake'), TMPDIR: tmpdir() };
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  /* hai repo: du-an-a có nhánh main, giao-dien có nhánh dev */
  git(dir, 'init', '--bare', '-q', 'remote/du-an-a.git'); git(dir, 'init', '--bare', '-q', 'remote/giao-dien.git'); git(home, 'clone', '-q', 'https://github.com/nhom-a/du-an-a', 'seed');
  const seed = join(home, 'seed'); writeFileSync(join(seed, 'README.md'), '# Dự án A\n'); writeFileSync(join(seed, '.gitignore'), 'node_modules\n'); git(seed, 'add', '-A'); git(seed, 'commit', '-qm', 'init'); git(seed, 'push', '-q', 'origin', 'main'); writeFileSync(join(seed, 'README.md'), '# Giao diện\n'); git(seed, 'commit', '-qam', 'giao dien'); git(seed, 'push', '-q', 'https://github.com/nhom-a/giao-dien', 'main', 'main:dev');

  /* bắt đầu từ một database có sẵn, để thử nâng cấp dữ liệu thật */
  if (db) { mkdirSync(join(dir, 'data'), { mode: 0o700 }); copyFileSync(db, join(dir, 'data/office.db')); }
  const start = (cmd, args, e, ready) => new Promise((ok, no) => { const p = spawn(cmd, args, { env: { ...env, ...e }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; kids.push(p); const on = d => { log += d; if (ready.test(log)) ok({ p, log: () => log }); }; p.stdout.on('data', on); p.stderr.on('data', on); p.on('exit', c => no(new Error(`${cmd} dừng (${c}): ${log}`))); });
  const server = () => start(process.execPath, [join(ROOT, 'apps/server/src/index.ts')], { PORT: String(port), APP_URL: origin ?? URL_, DATA_DIR: join(dir, 'data'), NODE_ENV: 'production' }, /đang chạy tại[^\n]*\n(.*mã cài đặt: \w+)?/);
  let cookie = '';
  const web = async (method, path, body) => { const r = await fetch(URL_ + '/api' + path, { method, headers: { origin: origin ?? URL_, cookie, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); const c = r.headers.getSetCookie(); if (c.length) cookie = c.map(x => x.split(';')[0]).join('; '); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.error ?? r.status); return j; };
  const state = () => new Promise((ok, no) => { const ws = new WebSocket(URL_.replace('http', 'ws') + '/live/web', { headers: { origin: origin ?? URL_, cookie } }); ws.onmessage = m => { ok(JSON.parse(m.data)); ws.close(); }; ws.onerror = no; });
  const client = async (name, p, extra = {}) => {
    const data = join(dir, 'client-' + name), pick = join(home, name); mkdirSync(data, { recursive: true }); mkdirSync(pick, { recursive: true });
    const run = () => start(join(ROOT, 'apps/desktop-client/src-tauri/target/debug/examples/bridge'), [data, String(p)], { BRIDGE_PICK: pick, ...extra }, /bridge \d+/);
    let proc = await run();
    const call = async (cmd, args = {}) => { const r = await (await fetch(`http://127.0.0.1:${p}/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cmd, args }) })).json(); if (r.error) throw new Error(r.error); return r.ok; };
    const view = () => call('view'), task = async id => (await view()).tasks.find(t => t.id === id);
    /* đăng ký bằng mã đội rồi tạo bot, như member làm trong app */
    const connect = async (who, bot) => { const { address, code } = (await state()).team; await call('join', { server: address, code, name: who }); await until('nối trực tiếp', async () => (await view()).online); if (bot) await call('save_bot', { bot }); };
    return { call, view, task, session: async id => JSON.parse(readFileSync(join(data, 'config.json'), 'utf8')).jobs[id].session, connect, pick, data, restart: async hard => { await new Promise(r => { proc.p.on('exit', r); proc.p.kill(hard ? 'SIGKILL' : 'SIGINT'); }); proc = await run(); }, kill: () => proc.p.kill('SIGKILL') };
  };
  /* chủ dự án bấm Thêm cạnh bot đang chờ */
  const hire = async (pid, name) => { const b = await until(`bot ${name} chờ`, async () => (await state()).bots.find(x => x.name === name && !x.projects.includes(pid))); await web('PUT', `/projects/${pid}/bots/${b.id}`); return b.id; };
  /* tạo dự án từ mẫu rồi điền phần còn lại */
  const project = async ({ template = 'studio', ...p }) => { const { id } = await web('POST', '/projects', { name: p.name, template }); await web('PUT', `/projects/${id}`, { description: '', workflow: '', repos: [], ...p }); return id; };
  return { dir, home, git, server, web, state, hire, project, client, URL: URL_, read: f => readFileSync(f, 'utf8'), write: writeFileSync, append: appendFileSync, exists: existsSync, close: () => { for (const k of kids) { k.removeAllListeners('exit'); k.kill('SIGKILL'); } rmSync(dir, { recursive: true, force: true }); } };
}
