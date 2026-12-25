import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { Bot, BotInput, Member, Skill } from '@vo/shared';
import { and, eq, inArray, isNull, notInArray } from 'drizzle-orm';
import type { Db } from '../db/index.ts';
import { bots, members, projectBots, projects, tasks, team } from '../db/schema.ts';
import { UserError } from './errors.ts';
import { getProject } from './projects.ts';

const TEAM = 'main', ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
/** Mã dạng 7K4M-9QXP, không có ký tự dễ nhầm như 0 và O. */
const newCode = () => Array.from({ length: 8 }, (_, i) => (i === 4 ? '-' : '') + ALPHABET[randomInt(ALPHABET.length)]).join('');
/** Gõ thường, thiếu gạch hay thừa dấu cách đều được. */
const plain = (code: string) => code.toUpperCase().replace(/[^0-9A-Z]/g, '');
const same = (a: string, b: string) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();

/* ---------- mã đội ---------- */
export const teamCode = (db: Db) => db.select({ code: team.code }).from(team).get()?.code ?? changeCode(db);
export const isTeamCode = (db: Db, code: string) => hash(plain(code)) === hash(plain(teamCode(db)));
/** Mã cũ hết tác dụng ngay. Máy đã kết nối thì không bị ảnh hưởng. */
export function changeCode(db: Db) { const code = newCode(); db.insert(team).values({ id: TEAM, code }).onConflictDoUpdate({ target: team.id, set: { code } }).run(); return code; }

/* ---------- member và máy ---------- */
export function listMembers(db: Db, online: (id: string) => boolean): Member[] {
  return db.select().from(members).where(isNull(members.removedAt)).orderBy(members.createdAt).all().map(m => ({ id: m.id, name: m.name, online: online(m.id), device: m.device ?? 'Máy tính' }));
}
/** Máy mới tự đăng ký bằng mã đội. Trùng tên thì từ chối, để không ai thế chỗ một máy đã ở trong dự án. */
export function join(db: Db, code: string, name: string, device: string) {
  if (!isTeamCode(db, code)) throw new UserError('Mã đội chưa đúng. Hỏi chủ dự án mã đang dùng.', 401);
  if (listMembers(db, () => false).some(m => same(m.name, name))) throw new UserError(`Tên ${name} đã có máy khác dùng. Dùng tên khác, hoặc nhờ chủ dự án gỡ máy cũ.`, 409);
  const id = randomUUID(), token = randomBytes(32).toString('base64url');
  db.insert(members).values({ id, name, tokenHash: hash(token), device, createdAt: Date.now() }).run();
  return { token, memberId: id, name };
}
export function removeMember(db: Db, id: string) {
  const now = Date.now();
  db.transaction(tx => {
    const own = tx.select({ id: bots.id }).from(bots).where(eq(bots.memberId, id)).all().map(b => b.id);
    if (own.length) tx.update(tasks).set({ status: 'cancelled', updatedAt: now }).where(and(inArray(tasks.botId, own), notInArray(tasks.status, ['done', 'cancelled']))).run();
    if (own.length) tx.update(projects).set({ leader: null }).where(inArray(projects.leader, own)).run();
    tx.update(bots).set({ removedAt: now }).where(eq(bots.memberId, id)).run();
    tx.update(members).set({ removedAt: now, tokenHash: null }).where(eq(members.id, id)).run();
  });
}
export function memberByToken(db: Db, token: string) {
  return token ? db.select({ id: members.id, name: members.name }).from(members).where(and(eq(members.tokenHash, hash(token)), isNull(members.removedAt))).get() : undefined;
}

/* ---------- bot ---------- */
export function listBots(db: Db, memberId?: string): Bot[] {
  const at = db.select().from(projectBots).orderBy(projectBots.addedAt).all();
  return db.select().from(bots).where(and(isNull(bots.removedAt), memberId ? eq(bots.memberId, memberId) : undefined)).orderBy(bots.createdAt).all()
    .map(b => ({ id: b.id, memberId: b.memberId, name: b.name, role: b.role, shape: b.shape, color: b.color, skills: b.skills, projects: at.filter(x => x.botId === b.id).map(x => x.projectId) }));
}
export function addBot(db: Db, memberId: string, input: BotInput) {
  if (listBots(db, memberId).length >= 8) throw new UserError('Mỗi người có tối đa 8 bot');
  const id = randomUUID(); db.insert(bots).values({ id, memberId, ...input, createdAt: Date.now() }).run(); return id;
}
const busy = (db: Db, id: string, projectId?: string) => !!db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.botId, id), projectId ? eq(tasks.projectId, projectId) : undefined, /* việc của trưởng nhóm thì server tự rút lại được */ inArray(tasks.kind, ['work', 'plan']), notInArray(tasks.status, ['done', 'cancelled']))).get();
/** Chủ dự án thêm bot vào một dự án, hoặc đưa ra. Bot ngoài dự án không nhận được việc của dự án đó. */
export function placeBot(db: Db, projectId: string, id: string, inside: boolean) {
  getProject(db, projectId);
  if (!listBots(db).some(x => x.id === id)) throw new UserError('Không tìm thấy bot này', 404);
  if (inside) { db.insert(projectBots).values({ projectId, botId: id, addedAt: Date.now() }).onConflictDoNothing().run(); return; }
  if (busy(db, id, projectId)) throw new UserError('Bot đang có việc chưa xong. Hãy duyệt hoặc huỷ việc đó trước.', 409);
  db.delete(projectBots).where(and(eq(projectBots.projectId, projectId), eq(projectBots.botId, id))).run();
  db.update(projects).set({ leader: null }).where(and(eq(projects.id, projectId), eq(projects.leader, id))).run();
}
const ownBot = (db: Db, memberId: string, id: string) => { if (!listBots(db, memberId).some(b => b.id === id)) throw new UserError('Không tìm thấy bot này', 404); };
export function editBot(db: Db, memberId: string, id: string, input: BotInput) { ownBot(db, memberId, id); db.update(bots).set(input).where(eq(bots.id, id)).run(); }
/** Member chọn trong app. Web chỉ xem. */
export function setSkills(db: Db, memberId: string, id: string, skills: Skill[]) { ownBot(db, memberId, id); db.update(bots).set({ skills }).where(eq(bots.id, id)).run(); }
export function removeBot(db: Db, memberId: string, id: string) {
  ownBot(db, memberId, id);
  if (busy(db, id)) throw new UserError('Bot đang có việc chưa xong', 409);
  db.update(projects).set({ leader: null }).where(eq(projects.leader, id)).run();
  db.update(bots).set({ removedAt: Date.now() }).where(eq(bots.id, id)).run();
}
