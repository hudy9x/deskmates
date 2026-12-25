import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { join } from 'node:path';
import { type Duplex, Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { serveStatic } from '@hono/node-server/serve-static';
import { type DeviceState, MIN_PASSWORD, type WebState } from '@vo/shared';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { csrf } from 'hono/csrf';
import { secureHeaders } from 'hono/secure-headers';
import { WebSocketServer } from 'ws';
import { z } from 'zod';
import { createAuth, hasEmail, hasOwner } from './auth.ts';
import { type Db, openDb } from './db/index.ts';
import type { Env } from './env.ts';
import { Hub } from './live/hub.ts';
import { deviceRoutes, joinRoute } from './routes/device.ts';
import { read } from './routes/read.ts';
import { webRoutes } from './routes/web.ts';
import { UserError } from './services/errors.ts';
import { isTeamCode, listBots, listMembers, memberByToken, teamCode } from './services/members.ts';
import { installer } from './services/installers.ts';
import { listProjects } from './services/projects.ts';
import { deviceTasks, listQuestions, listTasks } from './services/tasks.ts';

export type Ctx = { db: Db; hub: Hub; deviceState: (memberId: string) => DeviceState | null };
const WEB = fileURLToPath(new URL('../../web/dist', import.meta.url));

export async function createServer(env: Env) {
  const { db, sqlite } = openDb(join(env.dataDir, 'office.db')), auth = await createAuth(sqlite, env);
  const webState = (): WebState => ({ type: 'state', team: { address: env.appUrl, code: teamCode(db) }, projects: listProjects(db), members: listMembers(db, id => hub.online(id)), bots: listBots(db), tasks: listTasks(db), questions: listQuestions(db) });
  /* bắt đầu từ giờ hiện tại để bật lại server thì số vẫn lớn hơn lần trước */
  let rev = Date.now();
  const deviceState = (id: string): DeviceState | null => {
    const m = listMembers(db, () => true).find(x => x.id === id), all = listBots(db), own = all.filter(b => b.memberId === id);
    /* máy chỉ thấy dự án mà bot của nó đang ở */
    return m ? { type: 'state', rev: ++rev, me: { id, name: m.name }, projects: listProjects(db).filter(p => own.some(b => b.projects.includes(p.id))).map(p => ({ ...p, mates: all.filter(b => b.projects.includes(p.id)).map(({ id, name, role, skills }) => ({ id, name, role, skills })) })), bots: own, tasks: deviceTasks(db, id), questions: listQuestions(db, id) } : null;
  };
  const hub = new Hub({ web: webState, device: deviceState }), ctx: Ctx = { db, hub, deviceState };
  /* người đầu tiên mở web phải có mã in trong cửa sổ chạy server, để người lạ không chiếm được */
  const setupCode = randomBytes(6).toString('hex'), origins = [env.appUrl, ...(env.dev ? ['http://localhost:5175'] : [])];

  /* Mở web ngay trên máy chạy server thì khỏi nhập mã. Phải đúng cả ba: địa chỉ của server là localhost, kết nối từ chính máy này,
     và không qua proxy. Kiểm tra Host để trang web lạ không mượn trình duyệt đọc được mã. */
  const onServer = (c: Context) => {
    const from = getConnInfo(c).remote.address ?? '', host = c.req.header('host');
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.appUrl).hostname) && origins.some(o => new URL(o).host === host) && /^(::1$|(::ffff:)?127\.)/.test(from) && !['x-forwarded-for', 'x-forwarded-host', 'x-real-ip', 'forwarded', 'via'].some(h => c.req.header(h));
  };

  const app = new Hono();
  app.use(secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], styleSrc: ["'self'", "'unsafe-inline'"], connectSrc: ["'self'", env.appUrl.replace(/^http/, 'ws')], frameAncestors: ["'none'"] } }));
  app.use('/api/*', bodyLimit({ maxSize: 4 * 1024 * 1024 }));
  app.onError((e, c) => {
    if (e instanceof UserError) return c.json({ error: e.message }, e.status);
    if ('getResponse' in e) return (e as { getResponse(): Response }).getResponse();
    console.error(e); return c.json({ error: 'Server gặp lỗi' }, 500);
  });
  app.get('/api/health', c => c.json({ ok: true }));
  app.route('/api/join', joinRoute(ctx));
  app.route('/api/device', deviceRoutes(ctx));

  app.use('/api/*', csrf({ origin: origins }));
  app.get('/api/setup', c => { const needed = !hasOwner(sqlite); return c.json({ needed, ...(needed && onServer(c) ? { code: setupCode } : {}) }); });
  /* người đầu tiên dùng mã cài đặt, người sau dùng mã đội. Mọi tài khoản có quyền như nhau. */
  app.post('/api/register', async c => {
    const b = await read(c, z.object({ code: z.string(), email: z.email('Email chưa đúng'), password: z.string().min(MIN_PASSWORD, `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự`).max(128) })), first = !hasOwner(sqlite);
    const a = Buffer.from(b.code.trim()), s = Buffer.from(setupCode);
    if (first ? a.length !== s.length || !timingSafeEqual(a, s) : !isTeamCode(db, b.code)) throw new UserError(first ? 'Mã cài đặt chưa đúng' : 'Mã đội chưa đúng. Hỏi người đang dùng web mã mới nhất.', 401);
    if (hasEmail(sqlite, b.email)) throw new UserError('Email này đã có tài khoản. Hãy đăng nhập.', 409);
    return auth.api.signUpEmail({ body: { name: b.email.split('@')[0]!, email: b.email, password: b.password }, headers: c.req.raw.headers, asResponse: true });
  });
  app.all('/api/auth/sign-up/*', () => { throw new UserError('Hãy đăng ký ở trang Đăng ký', 404); });
  app.on(['GET', 'POST'], '/api/auth/*', c => auth.handler(c.req.raw));

  app.use('/api/*', async (c, next) => { if (!await auth.api.getSession({ headers: c.req.raw.headers })) throw new UserError('Bạn cần đăng nhập', 401); await next(); });
  app.route('/api', webRoutes(ctx));
  app.all('/api/*', () => { throw new UserError('Không có địa chỉ này', 404); });

  /* không cần đăng nhập: member chỉ có link trong tin nhắn, và bộ cài không chứa gì bí mật */
  app.get('/download/:id', c => {
    const f = installer(c.req.param('id')); if (!f) return c.text('Chưa có bộ cài này. Hỏi người chạy server.', 404);
    return c.body(Readable.toWeb(createReadStream(f.path)) as ReadableStream, 200, { 'content-type': 'application/octet-stream', 'content-length': String(f.size), 'content-disposition': `attachment; filename="${f.file}"` });
  });

  if (existsSync(WEB)) {
    app.use('*', serveStatic({ root: WEB }));
    app.get('*', c => c.html(readFileSync(join(WEB, 'index.html'), 'utf8')));
  }

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const upgrade = async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy());
    const no = (s: string) => socket.end(`HTTP/1.1 ${s}\r\nConnection: close\r\n\r\n`), path = req.url?.split('?')[0];
    if (path === '/live/device') {
      const me = memberByToken(db, req.headers.authorization?.replace(/^Bearer /, '') ?? '');
      return me ? wss.handleUpgrade(req, socket, head, ws => hub.addDevice(me.id, ws)) : no('401 Unauthorized');
    }
    if (path !== '/live/web') return no('404 Not Found');
    if (!origins.includes(req.headers.origin ?? '')) return no('403 Forbidden');
    const ok = await auth.api.getSession({ headers: new Headers({ cookie: req.headers.cookie ?? '' }) });
    return ok ? wss.handleUpgrade(req, socket, head, ws => hub.addWeb(ws)) : no('401 Unauthorized');
  };

  return {
    setupCode, needsOwner: () => !hasOwner(sqlite),
    listen: (port = env.port) => new Promise<{ port: number; close: () => Promise<void> }>(done => {
      const s = serve({ fetch: app.fetch, port }, i => done({ port: i.port, close: () => new Promise(r => { hub.close(); s.close(() => { sqlite.close(); r(); }); if ('closeAllConnections' in s) s.closeAllConnections(); }) }));
      s.on('upgrade', (q: IncomingMessage, k: Duplex, h: Buffer) => { upgrade(q, k, h).catch(() => k.destroy()); });
    }),
  };
}
