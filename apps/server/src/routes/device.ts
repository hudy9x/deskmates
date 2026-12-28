import { BotInput, JoinInput, OpBatch, SkillsInput } from '@vo/shared';
import { Hono } from 'hono';
import type { Ctx } from '../app.ts';
import { UserError } from '../services/errors.ts';
import { addBot, editBot, join, memberByToken, removeBot, setSkills } from '../services/members.ts';
import { settle } from '../services/lead.ts';
import { applyOps } from '../services/tasks.ts';
import { read } from './read.ts';

/** Nhập sai mã nhiều lần thì tạm khoá, để không ai dò được mã đội. */
let misses: number[] = [];

export const joinRoute = ({ db, hub }: Ctx) => new Hono().post('/', async c => {
  const now = Date.now(); misses = misses.filter(t => now - t < 60_000);
  if (misses.length >= 20) throw new UserError('Nhập sai quá nhiều lần. Thử lại sau một phút.', 429);
  const { code, name, device } = await read(c, JoinInput);
  try { const r = join(db, code, name, device); hub.changed(); return c.json(r); }
  catch (e) { if (e instanceof UserError && e.status === 401) misses.push(now); throw e; }
});

/** Các địa chỉ cho deskmate-client. Mỗi máy có mã kết nối riêng và chỉ thấy việc của người đó. */
export const deviceRoutes = ({ db, hub, deviceState }: Ctx) => new Hono<{ Variables: { me: { id: string; name: string } } }>()
  .use(async (c, next) => {
    const me = memberByToken(db, c.req.header('authorization')?.replace(/^Bearer /, '') ?? '');
    if (!me) throw new UserError('Máy này không còn nằm trong dự án', 401);
    c.set('me', me); await next();
  })
  .get('/state', c => c.json(deviceState(c.get('me').id)))
  .post('/ops', async c => { for (const e of applyOps(db, c.get('me').id, (await read(c, OpBatch)).ops)) hub.event(e); hub.changed(); /* bản trạng thái nào có số nhỏ hơn số này thì chưa gồm những gì vừa nhận, app sẽ bỏ qua */ return c.json({ ok: true, rev: deviceState(c.get('me').id)?.rev }); })
  .post('/bots', async c => { const id = addBot(db, c.get('me').id, await read(c, BotInput)); hub.changed(); return c.json({ id }); })
  .put('/bots/:id/skills', async c => { setSkills(db, c.get('me').id, c.req.param('id'), (await read(c, SkillsInput)).skills); hub.changed(); return c.json({ ok: true }); })
  .put('/bots/:id', async c => { editBot(db, c.get('me').id, c.req.param('id'), await read(c, BotInput)); hub.changed(); return c.json({ ok: true }); })
  .delete('/bots/:id', c => { removeBot(db, c.get('me').id, c.req.param('id')); settle(db); hub.changed(); return c.json({ ok: true }); });
