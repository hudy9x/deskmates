import type { BotInput, Doc, EventKind, Kind, PlanStep, RepoLink, Skill, Status, Template } from '@vo/shared';
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/* Mỗi dự án có một văn phòng riêng, dựng từ mẫu. */
export const projects = sqliteTable('projects', {
  id: text().primaryKey(), name: text().notNull(), repos: text({ mode: 'json' }).$type<RepoLink[]>().notNull().default([]),
  description: text().notNull().default(''), workflow: text().notNull().default(''), template: text().$type<Template>().notNull().default('studio'), /* bot trưởng nhóm. Bot rời dự án thì cột này được xoá trắng */ leader: text(),
  createdAt: integer('created_at').notNull().default(0),
});
/* Mã đội: cả đội dùng chung để máy mới kết nối được. Phải đọc lại được để hiện trên web, nên không băm. */
export const team = sqliteTable('team', { id: text().primaryKey(), code: text().notNull() });
/* Mỗi member có đúng một máy. Chỉ lưu mã băm của mã kết nối. */
export const members = sqliteTable('members', {
  id: text().primaryKey(), name: text().notNull(),
  tokenHash: text('token_hash').unique(), device: text(), createdAt: integer('created_at').notNull(), removedAt: integer('removed_at'),
});
export const bots = sqliteTable('bots', {
  id: text().primaryKey(), memberId: text('member_id').notNull().references(() => members.id), name: text().notNull(), role: text().notNull(),
  shape: text().$type<BotInput['shape']>().notNull(), color: text().$type<BotInput['color']>().notNull(),
  skills: text({ mode: 'json' }).$type<Skill[]>().notNull().default([]),
  createdAt: integer('created_at').notNull(), removedAt: integer('removed_at'),
});
/* bot nào ở dự án nào. Một bot làm được cho nhiều dự án, nhưng mỗi lúc chỉ chạy một việc. */
export const projectBots = sqliteTable('project_bots', {
  projectId: text('project_id').notNull().references(() => projects.id), botId: text('bot_id').notNull().references(() => bots.id), addedAt: integer('added_at').notNull(),
}, t => [primaryKey({ columns: [t.projectId, t.botId] })]);
/* việc giữ bản chép của repo lúc được giao, nên sau này đổi hay bỏ repo khỏi dự án cũng không ảnh hưởng việc đang làm */
export const tasks = sqliteTable('tasks', {
  /* main là dự án duy nhất ở bản cũ */
  id: text().primaryKey(), projectId: text('project_id').notNull().default('main'), title: text().notNull(), body: text().notNull(), botId: text('bot_id').notNull().references(() => bots.id),
  repo: text({ mode: 'json' }).$type<RepoLink>().notNull(),
  status: text().$type<Status>().notNull(), branch: text(), summary: text(), note: text(), diff: text().notNull().default(''), docs: text({ mode: 'json' }).$type<Doc[]>().notNull().default([]),
  kind: text().$type<Kind>().notNull().default('work'), after: text({ mode: 'json' }).$type<string[]>().notNull().default([]), goal: text(), plan: text({ mode: 'json' }).$type<PlanStep[]>(),
  target: text(), fixes: integer().notNull().default(0), held: text(),
  createdAt: integer('created_at').notNull(), updatedAt: integer('updated_at').notNull(),
}, t => [index('tasks_bot').on(t.botId)]);
export const events = sqliteTable('events', {
  seq: integer().primaryKey({ autoIncrement: true }), id: text().notNull().unique(), taskId: text('task_id').notNull().references(() => tasks.id),
  kind: text().$type<EventKind>().notNull(), text: text().notNull(), detail: text().notNull(), at: integer().notNull(),
}, t => [index('events_task').on(t.taskId)]);
/* bot hỏi bot. closedAt có nghĩa là bot hỏi không còn chờ: đã nhận trả lời rồi đi tiếp, bị dừng, hoặc member bấm bỏ qua */
export const questions = sqliteTable('questions', {
  id: text().primaryKey(), taskId: text('task_id').notNull().references(() => tasks.id), toBot: text('to_bot').notNull().references(() => bots.id), toTask: text('to_task').references(() => tasks.id),
  text: text().notNull(), answer: text(), createdAt: integer('created_at').notNull(), closedAt: integer('closed_at'),
}, t => [index('questions_task').on(t.taskId)]);
/* mỗi lượt chạy Claude là một dòng. Chỉ có số, không có nội dung. usd trống là lượt bị ngắt giữa chừng */
export const runs = sqliteTable('runs', {
  id: text().primaryKey(), taskId: text('task_id').notNull().references(() => tasks.id), answer: integer({ mode: 'boolean' }).notNull(), model: text().notNull(),
  input: integer().notNull(), output: integer().notNull(), cacheRead: integer('cache_read').notNull(), cacheWrite: integer('cache_write').notNull(), usd: real(), ms: integer().notNull(), at: integer().notNull(),
}, t => [index('runs_task').on(t.taskId)]);
/* id của những mục đã nhận từ deskmate-client, để gửi lại không bị tính hai lần */
export const receivedOps = sqliteTable('received_ops', { id: text().primaryKey() });
