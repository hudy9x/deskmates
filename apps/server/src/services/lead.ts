import { randomUUID } from 'node:crypto';
import { byLeader, isOpen, type Kind, MAX_FIXES, type Op, repoKey, type Task, type TaskEvent } from '@vo/shared';
import { eq, getTableColumns } from 'drizzle-orm';
import type { Db } from '../db/index.ts';
import { bots, projects, tasks } from '../db/schema.ts';
import { UserError } from './errors.ts';
import { listBots } from './members.ts';
import { getProject, listProjects } from './projects.ts';
import { move, openNext } from './tasks.ts';

/* Trưởng nhóm là một vai trò gán cho một bot trong dự án. Nó không viết code: chia mục tiêu, duyệt từng việc của mục tiêu, ghép lại rồi báo cáo.
   Server tự tạo việc cho nó (check, join, report). Bot vẫn chỉ chạy khi member bấm hoặc đã bật tự làm trên máy của họ. */
const { diff: _, ...light } = getTableColumns(tasks);
const cut = (s: string, n = 120) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const nameOf = (db: Db, id: string) => db.select({ n: bots.name }).from(bots).where(eq(bots.id, id)).get()?.n ?? 'Trưởng nhóm';

export function setLeader(db: Db, projectId: string, bot: string | null) {
  getProject(db, projectId);
  if (bot) {
    const team = listBots(db).filter(b => b.projects.includes(projectId));
    if (!team.some(b => b.id === bot)) throw new UserError('Bot này không ở trong dự án', 404);
    if (team.length < 2) throw new UserError('Trưởng nhóm không viết code, nên dự án cần thêm ít nhất một bot nữa');
  }
  db.update(projects).set({ leader: bot }).where(eq(projects.id, projectId)).run(); settle(db);
}

/** Xem lại mọi việc sau mỗi thay đổi: mở việc tới lượt, giao trưởng nhóm duyệt, ghép khi đã đủ. Gọi lại bao nhiêu lần cũng ra cùng kết quả. */
export function settle(db: Db) { db.transaction(() => { openNext(db); for (const p of listProjects(db)) lead(db, p.id, p.leader); openNext(db); }); }

function lead(db: Db, projectId: string, leader: string | null) {
  const all: Task[] = db.select(light).from(tasks).where(eq(tasks.projectId, projectId)).orderBy(tasks.createdAt).all(), now = Date.now(); let n = 0;
  const put = (t: Task, set: Partial<Task>) => { move(db, t.id, set); Object.assign(t, set); };
  const add = (kind: Kind, title: string, like: Task, after: string[], target?: string) => { const id = randomUUID(); db.insert(tasks).values({ id, projectId, title: cut(title), body: '', botId: leader!, repo: like.repo, kind, goal: like.goal, after, target, status: 'new', createdAt: now + n, updatedAt: now + n++ }).run(); return id; };

  /* đổi trưởng nhóm, hoặc chủ dự án đã tự quyết, thì lượt duyệt đang mở không còn cần nữa */
  for (const c of all) {
    if (c.kind !== 'check' || !isOpen(c.status)) continue;
    const t = all.find(x => x.id === c.target);
    if (!t || c.botId !== leader || !byLeader(t, leader) || t.status === 'cancelled' || (t.status !== 'review' && c.status !== 'waiting')) put(c, { status: 'cancelled' });
  }
  for (const t of all) {
    if (t.status !== 'review' || !byLeader(t, leader)) continue;
    /* sửa xong thì mở lại đúng lượt duyệt cũ, để trưởng nhóm còn nhớ mình đã nhờ sửa gì */
    const c = all.find(x => x.kind === 'check' && x.target === t.id && x.botId === leader && x.status !== 'cancelled');
    if (!c) add('check', `Duyệt: ${t.title}`, t, [], t.id); else if (c.status === 'waiting' || c.status === 'done') put(c, { status: 'changes' });
  }

  for (const g of all) {
    if (g.kind !== 'plan' || g.status !== 'done') continue;
    const kids = all.filter(t => t.goal === g.id && t.kind === 'work'), ends = all.filter(t => t.goal === g.id && (t.kind === 'join' || t.kind === 'report'));
    if (ends.some(e => isOpen(e.status) && e.status !== 'review' && e.botId !== leader)) for (const e of ends) if (isOpen(e.status) && e.status !== 'review') put(e, { status: 'cancelled' });
    /* việc bị huỷ giữa chừng thì lượt ghép không chờ nó nữa */
    for (const e of ends) if (e.status === 'waiting') { const left = e.after.filter(id => all.find(x => x.id === id)?.status !== 'cancelled'); if (left.length < e.after.length) put(e, left.length ? { after: left } : { status: 'cancelled' }); }
    const good = kids.filter(t => t.status === 'done' && t.branch);
    if (!leader || !good.length || kids.some(t => isOpen(t.status))) continue;
    /* chỉ ghép những mục tiêu trưởng nhóm đã tham gia, để vừa chọn trưởng nhóm thì mục tiêu cũ không chạy lại. Chủ dự án đã huỷ thì thôi */
    if (!all.some(c => c.kind === 'check' && kids.some(k => k.id === c.target)) || ends.some(e => e.kind === 'report' && (e.status !== 'cancelled' || e.botId === leader))) continue;
    /* mỗi repo một nhánh ghép. Repo làm sau cùng thì ghép cuối, vì khi đó chạy thử được với phần của các repo kia */
    const repos = [...new Set(good.map(t => repoKey(t.repo.url)).reverse())].reverse().map(k => good.filter(t => repoKey(t.repo.url) === k)), last = repos.pop()!;
    const joins = repos.map(L => add('join', `Ghép ${L[0]!.repo.url.replace(/\.git$/, '').split('/').at(-1)}: ${g.title}`, L[0]!, L.map(t => t.id)));
    const id = add('report', `Kết quả: ${g.title}`, last[0]!, [...joins, ...good.map(t => t.id)]); if (joins.length) move(db, id, { status: 'waiting' });
  }
}

/* ---------- trưởng nhóm báo về ---------- */
type Say = (e: TaskEvent) => void;
const mate = (taskId: string, detail: string, text: string): TaskEvent => ({ id: randomUUID(), taskId, kind: 'mate', text, detail, at: Date.now() });
const get = (db: Db, id: string) => db.select(light).from(tasks).where(eq(tasks.id, id)).get() as Task | undefined;

export function verdict(db: Db, me: Task, o: Extract<Op, { op: 'verdict' }>, say: Say) {
  const t = me.target ? get(db, me.target) : undefined, who = nameOf(db, me.botId), note = o.note.trim() || o.summary.trim() || 'Trưởng nhóm không ghi lý do.';
  /* chủ dự án đã tự quyết trong lúc trưởng nhóm đang xem */
  if (!t || t.status !== 'review' || !byLeader(t, getProject(db, t.projectId).leader)) return move(db, me.id, { status: 'cancelled', summary: o.summary });
  if (o.decision === 'approve') { move(db, t.id, { status: 'done', note: null }); say(mate(t.id, `${who} đã duyệt`, note)); }
  else if (o.decision === 'changes' && t.fixes < MAX_FIXES) { move(db, t.id, { status: 'changes', note, fixes: t.fixes + 1 }); say(mate(t.id, `${who} nhờ sửa lần ${t.fixes + 1}`, note)); return move(db, me.id, { status: 'waiting', summary: o.summary }); }
  else { move(db, t.id, { held: o.decision === 'changes' ? `Đã sửa ${MAX_FIXES} lần mà chưa đạt. ${note}` : note }); say(mate(t.id, `${who} để chủ dự án quyết`, note)); }
  move(db, me.id, { status: 'done', summary: o.summary });
}

/** Ghép lại thấy lỗi thì trả đúng việc về cho bot đã làm. Làm xong, duyệt lại rồi mới ghép tiếp. */
export function sendBack(db: Db, me: Task, o: Extract<Op, { op: 'back' }>, say: Say) {
  const who = nameOf(db, me.botId), items = o.items.flatMap(x => { const t = get(db, x.task); return t && t.goal === me.goal && t.kind === 'work' && t.status === 'done' ? [{ t, note: x.note }] : []; });
  if (!items.length || me.fixes >= MAX_FIXES) { move(db, me.id, { status: 'failed' }); return say({ ...mate(me.id, '', 'Không trả việc về được nữa. Bấm thử lại để trưởng nhóm báo cáo.'), kind: 'error' }); }
  for (const { t, note } of items) {
    move(db, t.id, { status: 'changes', note, fixes: 0, held: null }); say(mate(t.id, `${who} nhờ sửa sau khi ghép`, note));
    for (const j of db.select(light).from(tasks).where(eq(tasks.goal, me.goal!)).all()) if (j.kind === 'join' && j.status === 'done' && j.after.includes(t.id)) move(db, j.id, { status: 'waiting' });
  }
  move(db, me.id, { status: 'waiting', summary: o.summary, fixes: me.fixes + 1, note: null, after: [...new Set([...me.after, ...items.map(x => x.t.id)])] });
}
