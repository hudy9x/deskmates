import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DeviceState, Report, WebPush, WebState } from '@vo/shared';
import Database from 'better-sqlite3';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { createServer } from '../src/app.ts';
import { openDb } from '../src/db/index.ts';
import { loadEnv } from '../src/env.ts';
import { installers } from '../src/services/installers.ts';
import { listBots, listMembers, teamCode } from '../src/services/members.ts';
import { listProjects } from '../src/services/projects.ts';
import { listTasks } from '../src/services/tasks.ts';

const dir = mkdtempSync(join(tmpdir(), 'vo-')), PORT = 18787, URL = `http://localhost:${PORT}`;
const env = loadEnv({ DATA_DIR: dir, PORT: String(PORT), APP_URL: URL, NODE_ENV: 'production' });
let server: Awaited<ReturnType<typeof createServer>>, stop: () => Promise<void>, cookie = '';

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const r = await fetch(URL + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), origin: URL, cookie, ...headers }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: (await r.json().catch(() => null)) as any, cookie: r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') };
};
const open = (path: string, headers: Record<string, string>) => new Promise<{ ws: WebSocket; got: any[] }>((ok, no) => { const ws = new WebSocket(URL.replace('http', 'ws') + path, { headers }), got: any[] = []; ws.on('message', m => got.push(JSON.parse(String(m)))); ws.on('open', () => ok({ ws, got })); ws.on('error', no); ws.on('unexpected-response', (_, r) => no(new Error(String(r.statusCode)))); });
const until = async <T>(f: () => T | undefined | false) => { for (let i = 0; i < 100; i++) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 20)); } throw new Error('hết giờ chờ'); };
const op = (taskId: string, o: object) => ({ id: randomUUID(), taskId, at: Date.now(), ...o });

beforeAll(async () => { server = await createServer(env); stop = (await server.listen()).close; });
afterAll(async () => { await stop(); rmSync(dir, { recursive: true }); });

test('người đầu tiên đăng ký bằng mã cài đặt, người sau bằng mã đội', async () => {
  const me = { email: 'owner@example.test', password: 'mat-khau-thu-1' }, reg = (o: object) => call('POST', '/api/register', { ...me, ...o }, { cookie: '' });
  expect((await reg({ code: 'sai' })).status).toBe(401);
  /* mở ngay trên máy chạy server thì được đưa mã; qua proxy, hoặc trang lạ trỏ tên miền về máy này, thì không */
  const setup = (headers: Record<string, string> = {}) => new Promise<object>((ok, no) => { get({ host: '127.0.0.1', port: PORT, path: '/api/setup', headers: { host: `localhost:${PORT}`, ...headers } }, r => { let t = ''; r.on('data', d => { t += d; }).on('end', () => ok(JSON.parse(t))); }).on('error', no); });
  expect(await setup()).toEqual({ needed: true, code: server.setupCode });
  for (const [k, v] of [['x-forwarded-for', '1.2.3.4'], ['host', `trang-la.test:${PORT}`], ['via', '1.1 x']] as const) expect(await setup({ [k]: v })).toEqual({ needed: true });
  expect((await call('POST', '/api/auth/sign-up/email', { ...me, name: 'x' })).status).toBe(404);
  const r = await reg({ code: server.setupCode }); expect(r.status).toBe(200); cookie = r.cookie; expect(cookie).toBeTruthy();
  expect((await call('GET', '/api/setup')).body).toEqual({ needed: false });
  /* mã cài đặt chỉ dùng một lần */
  expect((await reg({ email: 'b@example.test', code: server.setupCode })).status).toBe(401);
  const { ws, got } = await open('/live/web', { origin: URL, cookie }), code = (await until(() => got.find(m => m.type === 'state') as WebState | undefined)).team.code; ws.close();
  expect((await reg({ code, email: 'OWNER@example.test' })).status).toBe(409);
  expect((await reg({ code, email: 'b@example.test', password: 'nga' })).status).toBe(400);
  const b = await reg({ code: code.toLowerCase(), email: 'b@example.test' }); expect(b.status).toBe(200);
  const two = await open('/live/web', { origin: URL, cookie: b.cookie }); two.ws.close();
  expect((await call('POST', '/api/auth/sign-in/email', { email: 'b@example.test', password: me.password }, { cookie: '' })).status).toBe(200);
});

test('không đăng nhập thì không làm được gì', async () => {
  for (const [m, p] of [['POST', '/api/tasks'], ['POST', '/api/projects'], ['PUT', '/api/projects/x'], ['PUT', '/api/projects/x/bots/y'], ['POST', '/api/team/code'], ['DELETE', '/api/members/x'], ['GET', '/api/tasks/x']] as const) expect((await call(m, p, m === 'GET' || m === 'DELETE' ? undefined : {}, { cookie: '' })).status, p).toBe(401);
  await expect(open('/live/web', { origin: URL })).rejects.toThrow('401');
  await expect(open('/live/web', { origin: 'https://ke-xau.test', cookie })).rejects.toThrow('403');
  await expect(open('/live/device', { authorization: 'Bearer sai' })).rejects.toThrow('401');
  const r = await fetch(URL + '/api/team/code', { method: 'POST', headers: { origin: 'https://ke-xau.test', cookie, 'content-type': 'text/plain' }, body: '{"name":"x"}' }); expect(r.status).toBe(403);
});

test('một việc từ lúc giao tới lúc duyệt', async () => {
  const project = { name: 'Dự án A', description: 'Trang bán hàng', workflow: 'Viết test trước', repos: [{ url: 'https://github.com/nhom-a/du-an-a', branch: 'main' }] };
  /* tạo từ mẫu, chỉ cần tên */
  expect((await call('POST', '/api/projects', { name: 'x', template: 'la' })).status).toBe(400);
  const A = (await call('POST', '/api/projects', { name: 'Dự án A', template: 'studio' })).body.id as string, B = (await call('POST', '/api/projects', { name: 'Dự án B', template: 'garden' })).body.id as string, save = (p: object) => call('PUT', `/api/projects/${A}`, p), bare = { ...project, repos: [] };
  expect((await save({ ...project, repos: [{ url: 'https://tok@github.com/a/b', branch: '' }] })).body.error).toMatch('mật khẩu'); expect((await save(bare)).status).toBe(200); expect((await call('PUT', '/api/projects/la', bare)).status).toBe(404);
  const web = await open('/live/web', { origin: URL, cookie }), last = () => web.got.filter(m => m.type === 'state').at(-1) as WebState;

  /* máy mới tự đăng ký bằng mã đội, gõ thường hay thiếu gạch đều được */
  const team = (await until(() => last()?.projects.length === 2 && last())).team, join = (code: string, name: string, device = 'MacBook') => call('POST', '/api/join', { code, name, device }); expect(team).toMatchObject({ address: URL, code: expect.stringMatching(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/) });
  expect((await join('AAAA-AAAA', 'Tuấn')).status).toBe(401); expect((await call('POST', '/api/join', { code: team.code, device: 'x' })).body.error).toMatch('bản cũ'); expect((await join(team.code, ' ')).status).toBe(400);
  const t = (await join(` ${team.code.toLowerCase().replace('-', '')}`, 'Tuấn')).body; expect((await join(team.code, 'TUẤN')).status).toBe(409);
  await call('POST', '/api/team/code'); await until(() => last().team.code !== team.code); expect((await join(team.code, 'Hưng')).status).toBe(401); const h = (await join(last().team.code, 'Hưng')).body;
  const T = { authorization: `Bearer ${t.token}`, cookie: '' }, H = { authorization: `Bearer ${h.token}`, cookie: '' };

  const bot = (await call('POST', '/api/device/bots', { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }, T)).body.id;
  expect((await call('PUT', `/api/device/bots/${bot}`, { name: 'Trộm', role: '', shape: 'drop', color: '#A794D6' }, H)).status).toBe(404);
  const dev = await open('/live/device', T), state = () => dev.got.at(-1) as DeviceState; await until(() => last().members[0]!.online);

  /* bot mới chỉ nằm chờ: không thấy dự án, không nhận được việc, cho tới khi chủ dự án thêm */
  const put = (p: string, b: string, h = {}) => call('PUT', `/api/projects/${p}/bots/${b}`, undefined, h);
  await until(() => last().bots.length === 1); expect(state()).toMatchObject({ projects: [], bots: [{ id: bot, projects: [] }] });
  await save(project); expect((await call('POST', '/api/tasks', { projectId: A, title: 'x', body: '', botId: bot })).body.error).toMatch('không ở trong dự án'); await save(bare);
  expect((await put(A, bot, T)).status).toBe(401); expect((await put(A, 'la')).status).toBe(404); expect((await put('la', bot)).status).toBe(404); expect((await put(A, bot)).status).toBe(200); expect((await put(A, bot)).status).toBe(200);
  /* chỉ thấy dự án mình đang ở, kèm mô tả và quy trình */
  await until(() => state().projects.length === 1); expect(state().projects[0]).toMatchObject({ id: A, name: 'Dự án A', workflow: 'Viết test trước', template: 'studio' }); expect(last().bots[0]!.projects).toEqual([A]); expect((await call('GET', '/api/device/state', undefined, H)).body.projects).toEqual([]);

  /* chưa có repo thì chưa giao được việc; một repo thì tự chọn; nhiều repo thì phải chọn */
  const task = { projectId: A, title: 'Thêm đăng nhập', body: 'Bằng email', botId: bot }, two = { ...project, repos: [...project.repos, { url: 'https://gitlab.com/nhom-a/web', branch: 'dev' }] };
  expect((await call('POST', '/api/tasks', task)).body.error).toMatch('thêm repo');
  await save(two); expect((await call('POST', '/api/tasks', task)).body.error).toMatch('chọn repo'); expect((await call('POST', '/api/tasks', { ...task, repo: 'https://github.com/la/la' })).body.error).toMatch('không còn');
  const web2 = (await call('POST', '/api/tasks', { ...task, repo: 'git@gitlab.com:nhom-a/web.git' })).body.id; await until(() => state().tasks.some(x => x.id === web2 && x.repo.branch === 'dev')); await call('POST', `/api/tasks/${web2}/cancel`);
  await save(project); expect(state().tasks.find(x => x.id === web2)?.repo.url).toBe('https://gitlab.com/nhom-a/web');
  const id = (await call('POST', '/api/tasks', task)).body.id;
  await until(() => state().tasks.some(x => x.id === id)); expect((await call('GET', '/api/device/state', undefined, H)).body.tasks).toEqual([]);

  const ev = op(id, { op: 'event', kind: 'tool', text: 'Sửa', detail: 'api/login.ts' });
  /* máy của người khác không ghi được vào việc này */
  await call('POST', '/api/device/ops', { ops: [op(id, { op: 'submit', summary: 'giả', diff: '' })] }, H);
  expect((await call('POST', '/api/device/ops', { ops: [op(id, { op: 'accept', branch: '--force' })] }, T)).status).toBe(400);
  await call('POST', '/api/device/ops', { ops: [op(id, { op: 'accept', branch: 'tuan/them-dang-nhap' }), ev, op(id, { op: 'status', status: 'asking' })] }, T);
  await call('POST', '/api/device/ops', { ops: [ev] }, T);
  await until(() => last().tasks[0]!.status === 'asking'); expect(web.got.filter((m: WebPush) => m.type === 'event')).toHaveLength(1);
  expect((await call('POST', `/api/tasks/${id}/approve`)).status).toBe(409);
  expect((await call('DELETE', `/api/device/bots/${bot}`, undefined, T)).status).toBe(409); expect((await call('DELETE', `/api/projects/${A}/bots/${bot}`)).status).toBe(409);
  /* bận ở dự án A không cản bot vào rồi ra dự án B */
  await put(B, bot); await until(() => state().projects.length === 2); expect((await call('POST', '/api/tasks', { ...task, projectId: B })).body.error).toMatch('thêm repo'); expect((await call('DELETE', `/api/projects/${B}/bots/${bot}`)).status).toBe(200);

  await call('POST', '/api/device/ops', { ops: [op(id, { op: 'submit', summary: 'Đã xong', diff: '+a' }), op(id, { op: 'status', status: 'working' })] }, T);
  await until(() => last().tasks[0]!.status === 'review'); expect(last().tasks[0]).not.toHaveProperty('diff');
  expect((await call('POST', `/api/tasks/${id}/changes`, { note: ' ' })).status).toBe(400);
  await call('POST', `/api/tasks/${id}/changes`, { note: 'Đổi 401 thành 423' }); await until(() => state().tasks[0]!.status === 'changes'); expect(state().tasks[0]!.note).toBe('Đổi 401 thành 423'); { const x = (await call('GET', '/api/device/state', undefined, T)).body.rev; expect((await call('GET', '/api/device/state', undefined, T)).body.rev).toBeGreaterThan(x); }
  await call('POST', '/api/device/ops', { ops: [op(id, { op: 'status', status: 'working' }), op(id, { op: 'submit', summary: 'Đã sửa', diff: '+b' })] }, T);
  await call('POST', `/api/tasks/${id}/approve`); const d = (await call('GET', `/api/tasks/${id}`)).body;
  expect(d.diff).toBe('+b'); expect(d.events.map((e: any) => e.kind)).toEqual(['tool', 'owner']); await until(() => last().tasks[0]!.status === 'done');
  await call('POST', '/api/device/ops', { ops: [op(id, { op: 'status', status: 'failed' })] }, T); expect((await call('GET', '/api/device/state', undefined, T)).body.tasks[0].status).toBe('done');

  /* đưa bot ra rồi thêm lại: việc đã xong vẫn còn */
  await call('DELETE', `/api/projects/${A}/bots/${bot}`); await until(() => !last().bots[0]!.projects.length && !state().projects.length); expect(state().tasks.length).toBe(2); await put(A, bot); await until(() => last().bots[0]!.projects.length === 1);

  /* gỡ member: máy mất quyền ngay, kết nối bị đóng */
  const closed = new Promise<number>(r => dev.ws.on('close', r)); await call('DELETE', `/api/members/${t.memberId}`); expect(await closed).toBe(4001);
  expect((await call('GET', '/api/device/state', undefined, T)).status).toBe(401); web.ws.close();
});

test('mục tiêu, việc nối tiếp và bot hỏi bot', async () => {
  const api = 'https://github.com/nhom-c/api', site = 'https://github.com/nhom-c/web', P = (await call('POST', '/api/projects', { name: 'Đội hình', template: 'cafe' })).body.id as string;
  await call('PUT', `/api/projects/${P}`, { name: 'Đội hình', description: '', workflow: '', repos: [{ url: api, branch: '' }, { url: site, branch: 'dev' }] });
  const web = await open('/live/web', { origin: URL, cookie }), last = () => web.got.filter(m => m.type === 'state').at(-1) as WebState, { code } = (await until(() => last())).team;
  const machine = async (name: string) => { const { token } = (await call('POST', '/api/join', { code, name, device: 'x' })).body, h = { authorization: `Bearer ${token}`, cookie: '' }, bot = (await call('POST', '/api/device/bots', { name: `Bot ${name}`, role: name, shape: 'drop', color: '#A794D6' }, h)).body.id as string; await call('PUT', `/api/projects/${P}/bots/${bot}`); return { bot, ops: (...ops: object[]) => call('POST', '/api/device/ops', { ops }, h), state: async () => (await call('GET', '/api/device/state', undefined, h)).body as DeviceState }; };
  const lan = await machine('Lan'), nam = await machine('Nam'); expect((await lan.state()).projects[0]!.mates.map(m => m.name)).toEqual(['Bot Lan', 'Bot Nam']);
  const get = (id: string) => until(() => last().tasks.find(t => t.id === id)), is = (id: string, s: string) => until(() => last().tasks.find(t => t.id === id)?.status === s), act = (id: string, what: string) => call('POST', `/api/tasks/${id}/${what}`);

  /* bot đề xuất kế hoạch, duyệt xong mới giao việc */
  const goal = (await call('POST', '/api/tasks', { projectId: P, title: 'Đăng nhập', body: '', botId: lan.bot, repo: api, kind: 'plan' })).body.id as string, step = (title: string, botId: string, repo: string, after: number[]) => ({ title, body: '', botId, repo, after });
  await lan.ops(op(goal, { op: 'accept', branch: 'lan/dang-nhap' }), op(goal, { op: 'submit', summary: 'x', diff: '' })); await is(goal, 'failed');
  await lan.ops(op(goal, { op: 'status', status: 'working' }), op(goal, { op: 'plan', summary: 'Hai việc', steps: [step('API', lan.bot, api, []), step('Màn hình', 'la', site, [1])] })); await is(goal, 'review');
  expect((await act(goal, 'approve')).body.error).toMatch('Việc 2'); expect(last().tasks.filter(t => t.goal === goal)).toEqual([]); expect((await get(goal)).status).toBe('review');
  await call('POST', `/api/tasks/${goal}/changes`, { note: 'Sai bot' }); await lan.ops(op(goal, { op: 'plan', summary: 'Ba việc', steps: [step('API', lan.bot, api, []), step('Màn hình', nam.bot, site, [1]), step('Ghép', nam.bot, site, [1, 2])] })); await is(goal, 'review');
  expect((await act(goal, 'approve')).status).toBe(200); await is(goal, 'done'); const [a, b, c] = last().tasks.filter(t => t.goal === goal).sort((x, y) => x.createdAt - y.createdAt) as [WebState['tasks'][0], WebState['tasks'][0], WebState['tasks'][0]];
  expect([a.status, b.status, c.status]).toEqual(['new', 'waiting', 'waiting']); expect(b.after).toEqual([a.id]); expect(b.repo.branch).toBe('dev');
  /* chưa tới lượt thì máy member chưa thấy, còn bot làm trước thì biết ai đang chờ */
  expect((await nam.state()).tasks).toEqual([]); expect((await lan.state()).tasks.find(t => t.id === a.id)!.next).toEqual(['Màn hình (Bot Nam)', 'Ghép (Bot Nam)']);

  /* duyệt việc trước thì mở đúng việc đã đủ điều kiện, kèm kết quả */
  await lan.ops(op(a.id, { op: 'accept', branch: 'lan/api' }), op(a.id, { op: 'submit', summary: 'POST /login', diff: '+a' })); await is(a.id, 'review'); expect((await get(b.id)).status).toBe('waiting');
  await act(a.id, 'approve'); await is(b.id, 'new'); expect((await get(c.id)).status).toBe('waiting'); expect((await nam.state()).tasks[0]!.before).toEqual([{ id: a.id, kind: 'work', body: '', title: 'API', bot: 'Bot Lan', repo: { url: api, branch: 'main' }, branch: 'lan/api', summary: 'POST /login' }]);

  /* câu hỏi tới đúng việc của bot kia; người ngoài không trả lời thay được */
  const q = (question: string, text = 'Sai mật khẩu trả mã gì?') => op(b.id, { op: 'ask', question, toBot: lan.bot, text }), q1 = randomUUID(), q2 = randomUUID();
  await nam.ops(op(b.id, { op: 'accept', branch: 'nam/man-hinh' }), q(q1)); await until(() => last().questions[0]?.id === q1); expect((await lan.state()).questions).toMatchObject([{ id: q1, toTask: a.id, fromBot: 'Bot Nam', answer: null }]);
  await nam.ops(op(b.id, { op: 'reply', question: q1, text: 'tự trả lời' })); expect((await nam.state()).questions[0]!.answer).toBeNull();
  await lan.ops(op(a.id, { op: 'reply', question: q1, text: '401' })); expect((await nam.state()).questions).toMatchObject([{ id: q1, answer: '401' }]); expect((await lan.state()).questions).toEqual([]); await until(() => !last().questions.length);
  /* bot dừng thì câu hỏi hết chờ, trả lời muộn bị bỏ qua */
  await nam.ops(op(b.id, { op: 'drop', question: q1 }), q(q2), op(b.id, { op: 'status', status: 'stopped' })); await lan.ops(op(a.id, { op: 'reply', question: q2, text: 'muộn' })); expect((await nam.state()).questions).toEqual([]); expect((await lan.state()).questions).toEqual([]);

  /* huỷ việc trước thì việc sau vẫn chờ, chủ dự án có thể cho làm luôn */
  await act(b.id, 'cancel'); await is(b.id, 'cancelled'); expect((await get(c.id)).status).toBe('waiting'); expect((await act(c.id, 'open')).status).toBe(200); await is(c.id, 'new'); expect((await act(c.id, 'open')).status).toBe(409); expect((await nam.state()).tasks.find(t => t.id === c.id)!.before.map(x => x.title)).toEqual(['API']);
  expect((await call('POST', '/api/tasks', { projectId: P, title: 'x', body: '', botId: lan.bot, repo: api, after: [b.id] })).body.error).toMatch('không còn'); web.ws.close();
});

test('kỹ năng của bot: chỉ máy của bot đó đặt được, cả đội thấy tên và mô tả', async () => {
  const P = (await call('POST', '/api/projects', { name: 'Kỹ năng', template: 'cafe' })).body.id as string, web = await open('/live/web', { origin: URL, cookie }), last = () => web.got.filter(m => m.type === 'state').at(-1) as WebState, { code } = (await until(() => last())).team;
  const machine = async (name: string) => { const { token } = (await call('POST', '/api/join', { code, name, device: 'x' })).body, h = { authorization: `Bearer ${token}`, cookie: '' }, bot = (await call('POST', '/api/device/bots', { name: `Bot ${name}`, role: name, shape: 'drop', color: '#A794D6' }, h)).body.id as string; await call('PUT', `/api/projects/${P}/bots/${bot}`); return { h, bot, put: (skills: unknown) => call('PUT', `/api/device/bots/${bot}/skills`, { skills }, h), state: async () => (await call('GET', '/api/device/state', undefined, h)).body as DeviceState }; };
  const a = await machine('Kha'), b = await machine('Vy'), mine = [{ name: 'viet-api', about: 'Cách viết API' }, { name: 'don-gian', about: '' }]; expect((await a.state()).bots[0]!.skills).toEqual([]);
  expect((await a.put(mine)).status).toBe(200); expect((await a.state()).bots[0]!.skills).toEqual(mine); await until(() => last().bots.find(x => x.id === a.bot)?.skills.length === 2);
  expect((await b.state()).projects[0]!.mates.find(m => m.id === a.bot)!.skills).toEqual(mine); expect((await b.state()).bots[0]!.skills).toEqual([]);
  /* máy khác, tài khoản web, hoặc dữ liệu quá cỡ đều bị từ chối. Trường lạ bị bỏ, nên nội dung skill không lọt lên */
  expect((await call('PUT', `/api/device/bots/${a.bot}/skills`, { skills: [] }, b.h)).status).toBe(404); expect((await call('PUT', `/api/device/bots/${a.bot}/skills`, { skills: [] })).status).toBe(401);
  for (const bad of [Array.from({ length: 21 }, (_, i) => ({ name: `s${i}`, about: '' })), [{ name: '', about: '' }], [{ name: 'x', about: 'a'.repeat(301) }], 'x']) expect((await a.put(bad)).status).toBe(400);
  await a.put([{ name: 'viet-api', about: 'Mới', text: 'NOI DUNG' }]); expect((await a.state()).bots[0]!.skills).toEqual([{ name: 'viet-api', about: 'Mới' }]);
  /* sửa bot không làm mất kỹ năng */
  await call('PUT', `/api/device/bots/${a.bot}`, { name: 'Tên mới', role: '', shape: 'drop', color: '#A794D6' }, a.h); expect((await a.state()).bots[0]).toMatchObject({ name: 'Tên mới', skills: [{ name: 'viet-api', about: 'Mới' }] }); web.ws.close();
});

test('trưởng nhóm duyệt từng việc, nhờ sửa, ghép và báo cáo', async () => {
  const api = 'https://github.com/nhom-l/api', site = 'https://github.com/nhom-l/web', P = (await call('POST', '/api/projects', { name: 'Có trưởng nhóm', template: 'studio' })).body.id as string;
  await call('PUT', `/api/projects/${P}`, { name: 'Có trưởng nhóm', description: '', workflow: '', repos: [{ url: api, branch: '' }, { url: site, branch: '' }] });
  const web = await open('/live/web', { origin: URL, cookie }), last = () => web.got.filter(m => m.type === 'state').at(-1) as WebState, { code } = (await until(() => last())).team;
  const machine = async (name: string) => { const { token } = (await call('POST', '/api/join', { code, name, device: 'x' })).body, h = { authorization: `Bearer ${token}`, cookie: '' }, bot = (await call('POST', '/api/device/bots', { name: `Bot ${name}`, role: name, shape: 'drop', color: '#A794D6' }, h)).body.id as string; await call('PUT', `/api/projects/${P}/bots/${bot}`); return { bot, ops: (...ops: object[]) => call('POST', '/api/device/ops', { ops }, h), state: async () => (await call('GET', '/api/device/state', undefined, h)).body as DeviceState }; };
  const lead = (bot: string | null) => call('PUT', `/api/projects/${P}/leader`, { bot }), mai = await machine('Mai'); expect((await lead(mai.bot)).body.error).toMatch('thêm ít nhất một bot'); expect((await lead('la')).status).toBe(404);
  const an = await machine('An'), bi = await machine('Bi'), all = () => last().tasks.filter(t => t.projectId === P), find = (kind: string, target?: string) => all().find(t => t.kind === kind && t.status !== 'cancelled' && (!target || t.target === target));
  const is = (id: string, s: string) => until(() => all().find(t => t.id === id)?.status === s), get = (id: string) => all().find(t => t.id === id)!, act = (id: string, what: string, body?: object) => call('POST', `/api/tasks/${id}/${what}`, body), step = (title: string, botId: string, repo: string, after: number[]) => ({ title, body: `Mô tả ${title}`, botId, repo, after });
  const goalOf = async (steps: object[]) => { const id = (await call('POST', '/api/tasks', { projectId: P, title: 'Đăng nhập', body: 'Bằng email', botId: mai.bot, repo: api, kind: 'plan' })).body.id as string; await mai.ops(op(id, { op: 'accept', branch: 'mai/dang-nhap' }), op(id, { op: 'plan', summary: 'Kế hoạch', steps })); await act(id, 'approve'); await is(id, 'done'); return { id, kids: all().filter(t => t.goal === id && t.kind === 'work').sort((x, y) => x.createdAt - y.createdAt) }; };
  const hand = (m: typeof an, id: string, branch: string) => m.ops(op(id, { op: 'accept', branch }), op(id, { op: 'submit', summary: `Xong ${branch}`, diff: `+${branch}` })), say = (id: string, decision: string, note = '') => mai.ops(op(id, { op: 'verdict', decision, note, summary: 'Đã xem' }));

  /* chưa có trưởng nhóm thì chủ dự án vẫn duyệt, chọn giữa chừng thì trưởng nhóm nhận phần còn lại */
  const g = await goalOf([step('API', an.bot, api, []), step('Màn hình', bi.bot, site, [1])]), [a, b] = g.kids as [WebState['tasks'][0], WebState['tasks'][0]];
  await hand(an, a.id, 'an/api'); await is(a.id, 'review'); expect(find('check')).toBeUndefined();
  expect((await lead(mai.bot)).status).toBe(200); const c = await until(() => find('check', a.id)); expect(c).toMatchObject({ botId: mai.bot, title: 'Duyệt: API', status: 'new', goal: g.id });
  expect((await call('POST', '/api/tasks', { projectId: P, title: 'x', body: '', botId: mai.bot, repo: api })).body.error).toMatch('trưởng nhóm');
  const sent = (await mai.state()).tasks.find(t => t.id === c.id)!; expect(sent.about).toEqual({ title: 'Đăng nhập', body: 'Bằng email' }); expect(sent.before).toMatchObject([{ id: a.id, body: 'Mô tả API', branch: 'an/api', summary: 'Xong an/api' }]); expect((await mai.state()).projects[0]!.leader).toBe(mai.bot);

  /* bot khác không duyệt thay được; nhờ sửa hai lần vẫn chưa đạt thì tới chủ dự án */
  await an.ops(op(c.id, { op: 'verdict', decision: 'approve', note: '', summary: '' })); expect((await mai.state()).tasks.find(t => t.id === c.id)!.status).toBe('new');
  await mai.ops(op(c.id, { op: 'accept', branch: 'mai/duyet-api' }));
  for (const n of [1, 2]) { await say(c.id, 'changes', `Lỗi ${n}`); await is(a.id, 'changes'); expect(get(a.id)).toMatchObject({ note: `Lỗi ${n}`, fixes: n }); expect(get(c.id).status).toBe('waiting'); expect((await mai.state()).tasks.some(t => t.id === c.id)).toBe(false); await an.ops(op(a.id, { op: 'submit', summary: 'Đã sửa', diff: '+a' })); await is(a.id, 'review'); await is(c.id, 'changes'); }
  await say(c.id, 'changes', 'Lỗi 3'); await until(() => get(a.id).held); expect(get(a.id)).toMatchObject({ status: 'review', held: 'Đã sửa 2 lần mà chưa đạt. Lỗi 3' }); expect(get(c.id).status).toBe('done');
  /* chủ dự án nói thêm thì trưởng nhóm duyệt lại, đạt thì việc sau tự mở */
  await act(a.id, 'changes', { note: 'Dùng 401' }); await an.ops(op(a.id, { op: 'submit', summary: 'Đã sửa', diff: '+a' })); await is(c.id, 'changes'); expect(get(a.id)).toMatchObject({ held: null, fixes: 0 });
  await say(c.id, 'approve', 'Tốt'); await is(a.id, 'done'); await is(b.id, 'new'); expect((await call('GET', `/api/tasks/${a.id}`)).body.events.filter((e: any) => e.kind === 'mate').map((e: any) => e.detail)).toEqual(['Bot Mai nhờ sửa lần 1', 'Bot Mai nhờ sửa lần 2', 'Bot Mai để chủ dự án quyết', 'Bot Mai đã duyệt']);

  /* chủ dự án tự duyệt trước: lượt duyệt đang mở được rút lại, kết luận đến muộn bị bỏ qua */
  await hand(bi, b.id, 'bi/man-hinh'); const c2 = await until(() => find('check', b.id)); expect(find('report')).toBeUndefined(); await act(b.id, 'approve'); await is(c2.id, 'cancelled'); await say(c2.id, 'changes', 'muộn'); expect(get(b.id).status).toBe('done');

  /* ghép từng repo, repo làm sau cùng thì ghép cuối và báo cáo */
  const j = await until(() => find('join')), r = await until(() => find('report')); expect([j.repo.url, j.status, r.repo.url, r.status, r.title]).toEqual([api, 'new', site, 'waiting', 'Kết quả: Đăng nhập']); expect(r.after).toEqual([j.id, a.id, b.id]); expect((await act(j.id, 'cancel')).status).toBe(409);
  await hand(mai, j.id, 'mai/ghep-api'); await is(j.id, 'done'); await is(r.id, 'new'); expect((await mai.state()).tasks.find(t => t.id === r.id)!.before.map(x => x.branch)).toEqual(['mai/ghep-api', 'an/api', 'bi/man-hinh']);
  /* ghép thấy lỗi: trả việc về, duyệt lại, ghép lại cả hai repo */
  await mai.ops(op(r.id, { op: 'accept', branch: 'mai/ket-qua' }), op(r.id, { op: 'back', items: [{ task: a.id, note: 'Thiếu CORS' }, { task: 'la', note: 'x' }], summary: 'Trả về' })); await is(a.id, 'changes'); expect([get(j.id).status, get(r.id).status, get(r.id).fixes]).toEqual(['waiting', 'waiting', 1]);
  await an.ops(op(a.id, { op: 'submit', summary: 'Có CORS', diff: '+a' })); await is(c.id, 'changes'); await say(c.id, 'approve'); await is(j.id, 'changes'); expect(get(r.id).status).toBe('waiting'); await mai.ops(op(j.id, { op: 'submit', summary: 'Ghép', diff: 'diff api' })); await is(r.id, 'changes');
  await mai.ops(op(r.id, { op: 'submit', summary: 'Báo cáo', diff: 'diff web' })); await is(r.id, 'review'); expect((await call('GET', `/api/tasks/${r.id}`)).body.diff).toBe('diff api\ndiff web'); await act(r.id, 'approve'); await is(r.id, 'done'); expect(all().filter(t => t.kind === 'report')).toHaveLength(1);

  /* đổi trưởng nhóm thì người mới nhận lượt duyệt đang mở; mục tiêu cũ đã xong không bị ghép lại. Không ai tự duyệt việc của mình */
  const g2 = await goalOf([step('Một', an.bot, api, []), step('Hai', bi.bot, api, [])]), [x, y] = g2.kids as [WebState['tasks'][0], WebState['tasks'][0]]; await hand(bi, y.id, 'bi/hai'); const old = await until(() => find('check', y.id));
  await lead(an.bot); await is(old.id, 'cancelled'); await until(() => find('check', y.id)?.botId === an.bot); await hand(an, x.id, 'an/mot'); await is(x.id, 'review'); expect(find('check', x.id)).toBeUndefined(); expect(all().filter(t => t.kind === 'report')).toHaveLength(1);
  /* huỷ lượt duyệt là chủ dự án tự duyệt; trưởng nhóm rời dự án thì mọi thứ về như cũ */
  await act(find('check', y.id)!.id, 'cancel'); await until(() => get(y.id).held); expect(find('check', y.id)).toBeUndefined();
  await act(x.id, 'cancel'); expect((await call('DELETE', `/api/projects/${P}/bots/${an.bot}`)).status).toBe(200); await until(() => last().projects.find(p => p.id === P)!.leader === null); await act(y.id, 'approve'); await is(y.id, 'done'); expect(all().filter(t => t.goal === g2.id && t.kind === 'report')).toHaveLength(0); web.ws.close();
});

test('báo cáo chi phí: server tự cộng, không đếm trùng, không nhận số của việc người khác', async () => {
  const repo = 'https://github.com/nhom-r/api', make = async (name: string) => { const id = (await call('POST', '/api/projects', { name, template: 'studio' })).body.id as string; await call('PUT', `/api/projects/${id}`, { name, description: '', workflow: '', repos: [{ url: repo, branch: '' }] }); return id; }, P = await make('Có báo cáo');
  const web = await open('/live/web', { origin: URL, cookie }), { code } = (await until(() => web.got.find(m => m.type === 'state') as WebState | undefined)).team; web.ws.close();
  const machine = async (name: string) => { const { token } = (await call('POST', '/api/join', { code, name, device: 'x' })).body, h = { authorization: `Bearer ${token}`, cookie: '' }, bot = (await call('POST', '/api/device/bots', { name: `Bot ${name}`, role: '', shape: 'drop', color: '#A794D6' }, h)).body.id as string; await call('PUT', `/api/projects/${P}/bots/${bot}`); return { bot, ops: (...ops: object[]) => call('POST', '/api/device/ops', { ops }, h) }; };
  const an = await machine('Ân'), bi = await machine('Bích'), give = async (botId: string, title: string) => (await call('POST', '/api/tasks', { projectId: P, title, body: '', botId })).body.id as string, report = async () => (await call('GET', `/api/projects/${P}/report`)).body as Report;
  const run = (id: string, o: object = {}) => op(id, { op: 'usage', answer: false, model: 'claude-opus-5-5', input: 10, output: 5, cacheRead: 100, cacheWrite: 20, usd: .5, ms: 1000, ...o });
  expect(await report()).toMatchObject({ total: { runs: 0, usd: 0 }, blank: 0, bots: [], goals: [], models: [] }); expect((await call('GET', '/api/projects/la/report')).status).toBe(404); expect((await call('GET', `/api/projects/${P}/report`, undefined, { cookie: '' })).status).toBe(401);

  const a = await give(an.bot, 'Một'), b = await give(bi.bot, 'Hai'), one = run(a); await an.ops(one, run(a, { model: 'claude-haiku-5-5', usd: .25, answer: true })); await an.ops(one); await bi.ops(run(b, { usd: null, output: 0 }));
  /* máy của Ân không ghi được vào việc của Bích */
  await an.ops(run(b, { usd: 99 }));
  const r = await report(); expect(r.total).toEqual({ runs: 3, partial: 1, input: 30, output: 10, cacheRead: 300, cacheWrite: 60, usd: .75, ms: 3000 });
  expect(r.bots.map(x => [x.name, x.usd, x.runs, x.partial, x.models])).toEqual([['Bot Ân', .75, 2, 0, ['claude-opus-5-5', 'claude-haiku-5-5']], ['Bot Bích', 0, 1, 1, ['claude-opus-5-5']]]); expect(r.goals).toMatchObject([{ id: null, by: [.75, 0], runs: 3 }]);
  expect((await call('GET', `/api/tasks/${a}`)).body.cost).toMatchObject({ runs: 2, usd: .75 });
  /* gửi số không làm đổi trạng thái việc, và số vô lý thì bị từ chối */
  for (const o of [{ usd: -1 }, { input: -5 }, { input: 1.5 }, { model: 'x'.repeat(101) }, { usd: 'nhiều' }]) expect((await an.ops(run(a, o))).status).toBe(400);
  const st = await open('/live/web', { origin: URL, cookie }), tasks = (await until(() => st.got.find(m => m.type === 'state') as WebState | undefined)).tasks; st.ws.close(); expect(tasks.find(t => t.id === a)!.status).toBe('new');
  /* việc làm bằng app bản cũ: xong mà không có số */
  const old = await give(an.bot, 'Ba'); await an.ops(op(old, { op: 'accept', branch: 'an/ba' }), op(old, { op: 'submit', summary: 'Xong', diff: '' })); expect((await report()).blank).toBe(1); expect((await call('GET', `/api/tasks/${old}`)).body.cost).toBeNull();
});
test('server có tên miền thật thì không bao giờ đưa mã cài đặt', async () => {
  const d = mkdtempSync(join(tmpdir(), 'vo-')), s = await createServer(loadEnv({ DATA_DIR: d, PORT: '18788', APP_URL: 'https://office.example.test', NODE_ENV: 'production' })), { close } = await s.listen();
  const ask = (host: string) => new Promise<object>((ok, no) => { get({ host: '127.0.0.1', port: 18788, path: '/api/setup', headers: { host } }, r => { let t = ''; r.on('data', x => { t += x; }).on('end', () => ok(JSON.parse(t))); }).on('error', no); });
  for (const h of ['office.example.test', 'localhost:18788']) expect(await ask(h)).toEqual({ needed: true }); await close(); rmSync(d, { recursive: true });
});

test('bộ cài: lấy bản mới nhất cho từng loại máy, đường dẫn lạ không mở được file nào', async () => {
  const d = mkdtempSync(join(tmpdir(), 'vo-dl-')); for (const f of ['deskmate-client_0.9.0_aarch64.dmg', 'deskmate-client_0.10.0_aarch64.dmg', 'deskmate-client_0.9.0_x64-setup.exe', 'ghi-chu.txt']) writeFileSync(join(d, f), f);
  expect(installers(d).map(x => [x.id, x.version, x.file])).toEqual([['mac-arm64', '0.10.0', 'deskmate-client_0.10.0_aarch64.dmg'], ['windows', '0.9.0', 'deskmate-client_0.9.0_x64-setup.exe']]); expect(installers(join(d, 'khong-co'))).toEqual([]); rmSync(d, { recursive: true });
  expect((await call('GET', '/api/installers', undefined, { cookie: '' })).status).toBe(401); const have = (await call('GET', '/api/installers')).body as { id: string; size: number }[]; expect(have).toEqual(installers().map(({ id, version, size }) => ({ id, version, size })));
  for (const x of have) { const r = await fetch(`${URL}/download/${x.id}`); expect(r.headers.get('content-disposition')).toContain(`filename="${installers().find(i => i.id === x.id)!.file}"`); expect((await r.arrayBuffer()).byteLength).toBe(x.size); }
  for (const x of ['linux', '..%2F..%2Fpackage.json', 'mac']) expect((await fetch(`${URL}/download/${x}`)).status).toBe(404);
});

test('dữ liệu bản cũ vẫn dùng được', () => {
  const d = mkdtempSync(join(tmpdir(), 'vo-old-')), file = join(d, 'office.db'), at = new globalThis.URL('../drizzle/', import.meta.url), old = new Database(file); old.pragma('foreign_keys = ON');
  const first = readFileSync(new globalThis.URL('0000_init.sql', at), 'utf8'), { when } = JSON.parse(readFileSync(new globalThis.URL('meta/_journal.json', at), 'utf8')).entries[0];
  old.exec(first); old.exec('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash text NOT NULL, created_at numeric)'); old.prepare('INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)').run('x', when);
  old.exec(`INSERT INTO members (id, name, token_hash, invite_code, created_at) VALUES ('a', 'Tuấn', 'h', NULL, 1), ('b', 'Chưa vào', NULL, 'B-1', 1); INSERT INTO bots (id, member_id, name, role, shape, color, created_at) VALUES ('x', 'a', 'Bot Tuấn', '', 'drop', '#A794D6', 5); INSERT INTO projects (id, name) VALUES ('main', 'Cũ'); INSERT INTO tasks (id, title, body, bot_id, repo, status, created_at, updated_at) VALUES ('t', 'Việc cũ', '', 'x', '{}', 'done', 1, 1)`); old.close();
  const { db, sqlite } = openDb(file); expect(listMembers(db, () => false).map(m => m.name)).toEqual(['Tuấn']); expect(listBots(db)).toMatchObject([{ id: 'x', projects: ['main'] }]); expect(listProjects(db)).toMatchObject([{ id: 'main', name: 'Cũ', template: 'studio', workflow: '' }]); expect(listTasks(db)[0]!.projectId).toBe('main'); expect(teamCode(db)).toBe(teamCode(db)); sqlite.close(); rmSync(d, { recursive: true });
});

test('dò mã đội thì bị khoá', async () => {
  let s = 0; for (let i = 0; i < 25; i++) s = (await call('POST', '/api/join', { code: `A-${i}`, name: 'x', device: 'x' })).status; expect(s).toBe(429);
});
