import { NewProject, ProjectInput, TaskInput } from '@vo/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Ctx } from '../app.ts';
import { read } from './read.ts';
import { setLeader, settle } from '../services/lead.ts';
import { changeCode, placeBot, removeMember } from '../services/members.ts';
import { installers } from '../services/installers.ts';
import { projectReport } from '../services/report.ts';
import { addProject, saveProject } from '../services/projects.ts';
import { addTask, type Decision, decide, taskDetail } from '../services/tasks.ts';

/** Các địa chỉ cho web của chủ dự án. Mọi địa chỉ ở đây đều cần đăng nhập. */
export const webRoutes = ({ db, hub }: Ctx) => new Hono()
  .post('/projects', async c => { const id = addProject(db, await read(c, NewProject)); hub.changed(); return c.json({ id }); })
  .put('/projects/:id', async c => { saveProject(db, c.req.param('id'), await read(c, ProjectInput)); hub.changed(); return c.json({ ok: true }); })
  .get('/projects/:id/report', c => c.json(projectReport(db, c.req.param('id'))))
  .put('/projects/:id/bots/:bot', c => { placeBot(db, c.req.param('id'), c.req.param('bot'), true); hub.changed(); return c.json({ ok: true }); })
  .delete('/projects/:id/bots/:bot', c => { placeBot(db, c.req.param('id'), c.req.param('bot'), false); settle(db); hub.changed(); return c.json({ ok: true }); })
  .put('/projects/:id/leader', async c => { setLeader(db, c.req.param('id'), (await read(c, z.object({ bot: z.string().nullable() }))).bot); hub.changed(); return c.json({ ok: true }); })
  .get('/installers', c => c.json(installers().map(({ id, version, size }) => ({ id, version, size }))))
  .post('/team/code', c => { changeCode(db); hub.changed(); return c.json({ ok: true }); })
  .delete('/members/:id', c => { const id = c.req.param('id'); removeMember(db, id); settle(db); hub.kick(id, 'Máy này đã bị gỡ khỏi dự án'); hub.changed(); return c.json({ ok: true }); })
  .post('/tasks', async c => { const id = addTask(db, await read(c, TaskInput)); hub.changed(); return c.json({ id }); })
  .get('/tasks/:id', c => c.json(taskDetail(db, c.req.param('id'))))
  .post('/tasks/:id/:what{approve|changes|cancel|open}', async c => {
    const what = c.req.param('what') as Decision;
    const note = what === 'changes' ? (await read(c, z.object({ note: z.string().trim().min(1, 'Hãy viết điều cần sửa').max(4000) }))).note : '';
    const e = decide(db, c.req.param('id'), what, note); if (e) hub.event(e); hub.changed(); return c.json({ ok: true });
  });
