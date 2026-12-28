import { randomUUID } from 'node:crypto';
import { type DeviceTask, type Doc, type Handoff, isOpen, type Op, type Question, repoKey, type Status, type Sum, type Task, type TaskEvent, type TaskInput } from '@vo/shared';
import { and, desc, eq, getTableColumns, isNull } from 'drizzle-orm';
import type { Db } from '../db/index.ts';
import { bots, events, questions, receivedOps, runs, tasks } from '../db/schema.ts';
import { UserError } from './errors.ts';
import { sendBack, settle, verdict } from './lead.ts';
import { listBots } from './members.ts';
import { getProject } from './projects.ts';
import { costOf } from './report.ts';

const { diff: _, docs: _docs, ...light } = getTableColumns(tasks);
export function listTasks(db: Db, memberId?: string): Task[] {
  return db.select(light).from(tasks).innerJoin(bots, eq(bots.id, tasks.botId)).where(memberId ? eq(bots.memberId, memberId) : undefined).orderBy(desc(tasks.createdAt)).limit(500).all();
}
/** Việc cho một máy: chưa tới lượt thì chưa gửi, tới lượt thì kèm kết quả của việc trước. */
export function deviceTasks(db: Db, memberId: string): DeviceTask[] {
  const all = listTasks(db), names = new Map(db.select({ id: bots.id, name: bots.name }).from(bots).all().map(b => [b.id, b.name])), who = (t: Task) => names.get(t.botId) ?? '';
  const hand = (p: Task): Handoff => ({ id: p.id, kind: p.kind, title: p.title, body: p.body, bot: who(p), repo: p.repo, branch: p.branch, summary: p.summary ?? '' }), prior = (t: Task) => t.after.flatMap(id => { const p = all.find(x => x.id === id); return p?.status === 'done' ? [hand(p)] : []; });
  return listTasks(db, memberId).filter(t => t.status !== 'waiting').map(t => {
    const open = isOpen(t.status), goal = t.kind === 'work' || t.kind === 'plan' ? undefined : all.find(x => x.id === t.goal), target = all.find(x => x.id === t.target);
    return { ...t, before: !open ? [] : t.kind === 'check' ? (target ? [...prior(target), hand(target)] : []) : prior(t), about: goal ? { title: goal.title, body: goal.body } : null,
      next: open ? all.filter(x => x.status === 'waiting' && x.kind === 'work' && x.after.includes(t.id)).map(x => `${x.title} (${who(x)})`).reverse() : [] };
  });
}
export function taskDetail(db: Db, id: string): { diff: string; docs: Doc[]; events: TaskEvent[]; cost: Sum | null } {
  const t = db.select({ diff: tasks.diff, docs: tasks.docs, kind: tasks.kind, goal: tasks.goal }).from(tasks).where(eq(tasks.id, id)).get();
  if (!t) throw new UserError('Không tìm thấy việc này', 404);
  /* bản báo cáo gồm code của mọi repo trong mục tiêu */
  const rest = t.kind === 'report' && t.goal ? db.select({ d: tasks.diff, docs: tasks.docs }).from(tasks).where(and(eq(tasks.goal, t.goal), eq(tasks.kind, 'join'), eq(tasks.status, 'done'))).all() : [];
  return { cost: costOf(db, id), diff: [...rest.map(x => x.d), t.diff].filter(Boolean).join('\n'), docs: [...rest.flatMap(x => x.docs), ...t.docs], events: db.select({ id: events.id, taskId: events.taskId, kind: events.kind, text: events.text, detail: events.detail, at: events.at }).from(events).where(eq(events.taskId, id)).orderBy(events.seq).all() };
}
type Placed = { goal?: string; at?: number };
export function addTask(db: Db, { repo: want, after = [], ...input }: TaskInput, { goal, at = Date.now() }: Placed = {}) {
  const { repos, leader } = getProject(db, input.projectId), repo = want ? repos.find(r => repoKey(r.url) === repoKey(want)) : repos.length === 1 ? repos[0] : undefined;
  if (!repos.length) throw new UserError('Hãy thêm repo cho dự án trước');
  if (!repo) throw new UserError(want ? 'Repo này không còn trong dự án' : 'Hãy chọn repo cho việc này');
  if (!listBots(db).some(b => b.id === input.botId && b.projects.includes(input.projectId))) throw new UserError('Bot này không ở trong dự án', 404);
  if (input.botId === leader && input.kind !== 'plan') throw new UserError('Bot này là trưởng nhóm nên không viết code. Hãy chọn bot khác.');
  const prior = [...new Set(after)].map(id => db.select({ id: tasks.id, s: tasks.status, p: tasks.projectId }).from(tasks).where(eq(tasks.id, id)).get());
  if (prior.some(p => p?.p !== input.projectId || p.s === 'cancelled')) throw new UserError('Việc phải chờ không còn nữa. Hãy chọn lại.');
  const id = randomUUID();
  db.insert(tasks).values({ id, ...input, repo, after: prior.map(p => p!.id), goal, status: prior.every(p => p!.s === 'done') ? 'new' : 'waiting', createdAt: at, updatedAt: at }).run();
  return id;
}
/** Duyệt kế hoạch: giao mọi việc trong đó. Hỏng một việc thì không giao việc nào. */
function givePlan(db: Db, id: string) {
  const t = db.select().from(tasks).where(eq(tasks.id, id)).get()!, ids: string[] = [], now = Date.now();
  if (!t.plan?.length) throw new UserError('Bot chưa đưa ra kế hoạch', 409);
  for (const [i, s] of t.plan.entries()) {
    try { ids.push(addTask(db, { projectId: t.projectId, title: s.title, body: s.body, botId: s.botId, repo: s.repo, after: s.after.map(n => ids[n - 1] ?? '') }, { goal: id, at: now + i })); }
    catch (e) { throw e instanceof UserError ? new UserError(`Việc ${i + 1}: ${e.message}`, 409) : e; }
  }
}
/** Mở những việc đã đủ điều kiện. */
export function openNext(db: Db) {
  const all = db.select({ id: tasks.id, status: tasks.status, after: tasks.after, kind: tasks.kind, branch: tasks.branch }).from(tasks).all(), done = new Set(all.filter(t => t.status === 'done').map(t => t.id));
  for (const t of all) if (t.status === 'waiting' && t.kind !== 'check' && t.after.every(id => done.has(id))) { move(db, t.id, { status: t.branch ? 'changes' : 'new' }); /* lượt ghép chạy lần hai thì đã có nhánh, chỉ cần làm tiếp */ }
}

export function move(db: Pick<Db, 'update'>, id: string, set: Partial<typeof tasks.$inferInsert>) {
  db.update(tasks).set({ ...set, updatedAt: Date.now() }).where(eq(tasks.id, id)).run();
  /* bot dừng thì câu nó đang hỏi cũng hết chờ */
  if (set.status && set.status !== 'working' && set.status !== 'asking') db.update(questions).set({ closedAt: Date.now() }).where(and(eq(questions.taskId, id), isNull(questions.closedAt))).run();
}
const statusOf = (db: Pick<Db, 'select'>, id: string) => db.select({ s: tasks.status }).from(tasks).where(eq(tasks.id, id)).get()?.s;

/* ---------- chủ dự án quyết định trên web ---------- */
export type Decision = 'approve' | 'changes' | 'cancel' | 'open';
export function decide(db: Db, id: string, what: Decision, note = ''): TaskEvent | null {
  const t = db.select(light).from(tasks).where(eq(tasks.id, id)).get(), s = t?.status;
  if (!t || !s) throw new UserError('Không tìm thấy việc này', 404);
  if (t.kind === 'join') throw new UserError('Việc này do trưởng nhóm tự lo', 409);
  if (what === 'cancel') { if (s === 'done' || s === 'cancelled') throw new UserError('Việc này đã kết thúc', 409); move(db, id, { status: 'cancelled' }); /* không muốn trưởng nhóm duyệt nữa thì chủ dự án tự duyệt */ if (t.kind === 'check' && t.target) move(db, t.target, { held: 'Bạn chọn tự duyệt việc này.' }); settle(db); return null; }
  if (t.kind === 'check') throw new UserError('Việc này do trưởng nhóm tự lo', 409);
  if (what === 'open') { if (s !== 'waiting' || t.kind !== 'work') throw new UserError('Việc này không chờ việc nào nữa', 409); move(db, id, { status: 'new' }); return null; }
  if (s !== 'review') throw new UserError('Việc này chưa tới lúc duyệt', 409);
  if (what === 'approve') {
    db.transaction(() => { if (t.kind === 'plan') givePlan(db, id); move(db, id, { status: 'done', note: null }); settle(db); });
    return null;
  }
  const event: TaskEvent = { id: randomUUID(), taskId: id, kind: 'owner', text: note, detail: '', at: Date.now() };
  db.transaction(tx => { /* chủ dự án đã xem rồi thì trưởng nhóm được nhờ sửa lại từ đầu */ move(tx, id, { status: 'changes', note, fixes: 0, held: null }); tx.insert(events).values(event).run(); settle(db); });
  return event;
}

/* ---------- deskmate-client báo về ----------
   Mục đến trễ hoặc không còn hợp lệ thì bỏ qua, không báo lỗi, để hàng đợi trên máy member không bị kẹt. */
const RUNNING: Status[] = ['working', 'asking', 'stopped', 'failed', 'changes'];
export function applyOps(db: Db, memberId: string, ops: Op[]): TaskEvent[] {
  const mine = new Set(db.select({ id: tasks.id }).from(tasks).innerJoin(bots, eq(bots.id, tasks.botId)).where(eq(bots.memberId, memberId)).all().map(t => t.id)), out: TaskEvent[] = [];
  const kind = (id: string) => db.select({ k: tasks.kind }).from(tasks).where(eq(tasks.id, id)).get()!.k, full = (id: string) => db.select(light).from(tasks).where(eq(tasks.id, id)).get()!;
  db.transaction(tx => {
    const log = (e: TaskEvent) => { tx.insert(events).values(e).run(); out.push(e); };
    for (const o of ops) {
      if (!mine.has(o.taskId) || !tx.insert(receivedOps).values({ id: o.id }).onConflictDoNothing().run().changes) continue;
      const s = statusOf(tx, o.taskId)!;
      if (o.op === 'accept') { if (s === 'new') move(tx, o.taskId, { status: 'working', branch: o.branch }); }
      else if (o.op === 'status') { if (RUNNING.includes(s)) move(tx, o.taskId, { status: o.status }); }
      else if (o.op === 'plan') { if (RUNNING.includes(s) && kind(o.taskId) === 'plan') move(tx, o.taskId, { status: 'review', summary: o.summary, plan: o.steps, note: null }); }
      else if (o.op === 'ask') { if (s === 'working' || s === 'asking') ask(db, o); }
      else if (o.op === 'usage') { const { op: _op, ...run } = o; tx.insert(runs).values(run).run(); }
      else if (o.op === 'drop') tx.update(questions).set({ closedAt: Date.now() }).where(and(eq(questions.id, o.question), eq(questions.taskId, o.taskId))).run();
      else if (o.op === 'reply') tx.update(questions).set({ answer: o.text }).where(and(eq(questions.id, o.question), eq(questions.toTask, o.taskId), isNull(questions.answer), isNull(questions.closedAt))).run();
      else if (o.op === 'verdict') { if (RUNNING.includes(s) && kind(o.taskId) === 'check') verdict(db, full(o.taskId), o, log); }
      else if (o.op === 'back') { if (RUNNING.includes(s) && ['join', 'report'].includes(kind(o.taskId))) sendBack(db, full(o.taskId), o, log); }
      else if (o.op === 'submit' && ['plan', 'check'].includes(kind(o.taskId))) {
        /* app bản cũ không biết việc chia mục tiêu và việc duyệt, nên làm như việc thường */
        if (RUNNING.includes(s)) { move(tx, o.taskId, { status: 'failed' }); log({ id: randomUUID(), taskId: o.taskId, kind: 'error', text: 'deskmate-client trên máy này là bản cũ nên chưa biết làm loại việc này. Hãy cài bản mới rồi thử lại.', detail: '', at: Date.now() }); }
      }
      else if (o.op === 'submit') { if (RUNNING.includes(s)) /* nhánh ghép của một repo thì xong luôn, chủ dự án chỉ xem bản báo cáo cuối */ move(tx, o.taskId, { status: kind(o.taskId) === 'join' ? 'done' : 'review', summary: o.summary, diff: o.diff, docs: o.docs, note: null }); }
      else log({ id: o.id, taskId: o.taskId, kind: o.kind, text: o.text, detail: o.detail, at: o.at });
    }
    if (ops.some(o => o.op !== 'event' && o.op !== 'usage')) settle(db);
  });
  return out;
}

/* ---------- bot hỏi bot ---------- */
const NOBODY = 'This teammate has not worked on this project yet, so there is nothing to ask them. Continue with a safe assumption and mention it in your summary.';
/** Tìm việc mà bot được hỏi hiểu rõ nhất: việc mình đang nối tiếp, rồi việc cùng mục tiêu, rồi việc gần nhất. */
function ask(db: Db, o: Extract<Op, { op: 'ask' }>) {
  const me = db.select().from(tasks).where(eq(tasks.id, o.taskId)).get()!;
  if (o.toBot === me.botId || !listBots(db).some(b => b.id === o.toBot && b.projects.includes(me.projectId))) return;
  const theirs = db.select(light).from(tasks).where(and(eq(tasks.projectId, me.projectId), eq(tasks.botId, o.toBot), eq(tasks.kind, 'work'))).orderBy(desc(tasks.createdAt)).all().filter(t => t.branch && t.status !== 'cancelled');
  /* trưởng nhóm không có việc viết code: hỏi nó thì hỏi về mục tiêu và kế hoạch nó đã chia */
  const goal = me.goal && o.toBot === getProject(db, me.projectId).leader ? db.select(light).from(tasks).where(and(eq(tasks.id, me.goal), eq(tasks.botId, o.toBot))).get() : undefined;
  const to = theirs.find(t => t.id === me.target) ?? theirs.find(t => me.after.includes(t.id)) ?? theirs.find(t => me.goal && t.goal === me.goal) ?? goal ?? theirs[0];
  db.insert(questions).values({ id: o.question, taskId: o.taskId, toBot: o.toBot, toTask: to?.id, text: o.text, answer: to ? null : NOBODY, createdAt: Date.now() }).onConflictDoNothing().run();
}
/** Những câu còn đang chờ. Máy member chỉ thấy câu hỏi bot của mình, và câu trả lời cho bot của mình. */
export function listQuestions(db: Db, memberId?: string): Question[] {
  const all = listBots(db), bot = (id: string) => all.find(b => b.id === id);
  return db.select({ q: questions, by: tasks.botId }).from(questions).innerJoin(tasks, eq(tasks.id, questions.taskId)).where(isNull(questions.closedAt)).orderBy(questions.createdAt).all()
    .filter(({ q, by }) => memberId ? bot(by)?.memberId === memberId || (bot(q.toBot)?.memberId === memberId && q.answer === null) : q.answer === null && !!bot(by))
    .map(({ q, by }) => ({ id: q.id, taskId: q.taskId, fromBot: bot(by)?.name ?? 'Bot', toBot: q.toBot, toTask: q.toTask, text: q.text, answer: q.answer }));
}
