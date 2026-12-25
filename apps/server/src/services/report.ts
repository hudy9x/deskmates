import type { Report, Sum } from '@vo/shared';
import { and, eq, getTableColumns, inArray, notExists, or, sql } from 'drizzle-orm';
import type { Db } from '../db/index.ts';
import { bots, runs, tasks } from '../db/schema.ts';
import { getProject } from './projects.ts';

/* Server tự cộng số liệu mà các máy gửi về, không nhờ bot. */
type Run = Omit<typeof runs.$inferSelect, 'id' | 'at' | 'answer'>;
const none = (): Sum => ({ runs: 0, partial: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, usd: 0, ms: 0 });
function add(s: Sum, r: Run) { s.runs++; if (r.usd === null) s.partial++; for (const k of ['input', 'output', 'cacheRead', 'cacheWrite', 'ms'] as const) s[k] += r[k]; s.usd += r.usd ?? 0; }

/** Một mục tiêu và báo cáo của nó thì tính cả đội, việc khác thì chỉ tính việc đó. Chưa có số thì trả về null. */
export function costOf(db: Db, id: string): Sum | null {
  const t = db.select({ kind: tasks.kind, goal: tasks.goal }).from(tasks).where(eq(tasks.id, id)).get(), goal = t?.kind === 'plan' ? id : t?.kind === 'report' ? t.goal : null, sum = none();
  for (const { r } of db.select({ r: getTableColumns(runs) }).from(runs).innerJoin(tasks, eq(tasks.id, runs.taskId)).where(goal ? or(eq(tasks.id, goal), eq(tasks.goal, goal)) : eq(tasks.id, id)).all()) add(sum, r);
  return sum.runs ? sum : null;
}

export function projectReport(db: Db, projectId: string): Report {
  getProject(db, projectId);
  const all = db.select({ r: getTableColumns(runs), root: sql<string | null>`case when ${tasks.kind} = 'plan' then ${tasks.id} else ${tasks.goal} end`, bot: bots.id, name: bots.name, born: bots.createdAt })
    .from(runs).innerJoin(tasks, eq(tasks.id, runs.taskId)).innerJoin(bots, eq(bots.id, tasks.botId)).where(eq(tasks.projectId, projectId)).orderBy(runs.at).all();
  /* thứ tự theo lúc tạo bot, để màu của mỗi bot trong biểu đồ không đổi khi có thêm số liệu */
  const team = [...new Map(all.map(x => [x.bot, x])).values()].sort((a, b) => a.born - b.born || a.bot.localeCompare(b.bot)).map(x => ({ id: x.bot, name: x.name, models: [] as string[], ...none() }));
  const roots = db.select({ id: tasks.id, title: tasks.title }).from(tasks).where(inArray(tasks.id, [...new Set(all.flatMap(x => x.root ?? []))])).orderBy(tasks.createdAt).all();
  const goals = [...roots, { id: null, title: 'Việc giao thẳng cho bot' }].map(g => ({ ...g, by: team.map(() => 0), ...none() })), models = new Map<string, Sum & { id: string }>(), total = none();
  for (const { r, root, bot } of all) {
    const i = team.findIndex(b => b.id === bot), b = team[i]!, g = goals.find(g => g.id === root) ?? goals.at(-1)!, m = models.get(r.model) ?? { id: r.model, ...none() };
    models.set(r.model, m); if (!b.models.includes(r.model)) b.models.push(r.model);
    for (const s of [total, b, g, m]) add(s, r); g.by[i]! += r.usd ?? 0;
  }
  const blank = db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.projectId, projectId), inArray(tasks.status, ['review', 'done']), notExists(db.select({ id: runs.id }).from(runs).where(eq(runs.taskId, tasks.id))))).all().length;
  return { total, blank, bots: team, goals: goals.filter(g => g.runs), models: [...models.values()].sort((a, b) => b.usd - a.usd || b.runs - a.runs) };
}
