import { type Bot, byLeader, isOpen, type Member, type Project, type Question, type Status, type Task, type TaskEvent, type WebPush, type WebState } from '@vo/shared';
import { attempt } from '@vo/ui';
import { createContext, useContext } from 'react';
import { type NavigateOptions, useNavigate } from 'react-router';
import { create } from 'zustand';
import { api } from './api.ts';

export type Who = 'wait' | 'setup' | 'login' | 'in';
export const useApp = create<{ who: Who; /** Mã cài đặt, chỉ có khi mở web ngay trên máy chạy server. */ code?: string; live: boolean; state: WebState | null }>(() => ({ who: 'wait', live: false, state: null }));
/** Mọi dự án. Trang bên trong một dự án thì dùng useData. */
export const useAll = () => useApp(s => s.state)!;

/* ---------- một dự án ---------- */
/** bots là bot trong dự án này, others là bot đã kết nối nhưng chưa ở trong dự án này. */
export type Scope = Pick<WebState, 'team' | 'members'> & { project: Project; bots: Bot[]; others: Bot[]; tasks: Task[]; questions: Question[] };
export function scope(s: WebState, id?: string): Scope | null {
  const project = s.projects.find(p => p.id === id); if (!project) return null;
  const tasks = s.tasks.filter(t => t.projectId === project.id);
  return { team: s.team, members: s.members, project, bots: s.bots.filter(b => b.projects.includes(project.id)), others: s.bots.filter(b => !b.projects.includes(project.id)), tasks, questions: s.questions.filter(q => tasks.some(t => t.id === q.taskId)) };
}
export const InProject = createContext<Scope | null>(null);
export const useData = () => useContext(InProject)!;
/** Chuyển trang trong dự án đang mở: go('/tasks'), hoặc go(-1) để lùi. */
export function useGo() {
  const nav = useNavigate(), at = `/p/${useData().project.id}`;
  return (to: string | -1, o?: NavigateOptions) => { void (to === -1 ? nav(-1) : nav(to === '/' ? at : at + to, o)); };
}

export async function signIn() {
  const { needed, code } = await api<{ needed: boolean; code?: string }>('GET', '/setup');
  if (needed) return useApp.setState({ who: 'setup', code });
  const me = await api<object | null>('GET', '/auth/get-session');
  if (!me) return useApp.setState({ who: 'login' });
  useApp.setState({ who: 'in' }); live();
}
export async function signOut() { await api('POST', '/auth/sign-out', {}); const w = ws; ws = undefined; w?.close(); useApp.setState({ who: 'login', live: false, state: null }); }

export const addBot = (p: Project, b: Bot) => attempt(() => api('PUT', `/projects/${p.id}/bots/${b.id}`), `${b.name} đã vào ${p.name}`);

/* ---------- kết nối trực tiếp ---------- */
let ws: WebSocket | undefined, wait = 500;
const hear = new Set<(e: TaskEvent) => void>();
export const onEvent = (f: (e: TaskEvent) => void) => { hear.add(f); return () => { hear.delete(f); }; };
function live() {
  if (ws) return;
  const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live/web`);
  w.onmessage = m => { const p = JSON.parse(m.data) as WebPush; if (p.type === 'state') { wait = 500; useApp.setState({ state: p, live: true }); } else hear.forEach(f => f(p.event)); };
  w.onclose = () => {
    if (ws !== w) return; ws = undefined; useApp.setState({ live: false });
    /* rớt mạng thì tự nối lại, hết phiên thì về trang đăng nhập */
    setTimeout(() => { signIn().catch(live); }, wait); wait = Math.min(wait * 2, 10_000);
  };
}

/* ---------- câu chữ theo trạng thái ---------- */
export type Seen = { bot: Bot; member?: Member; task?: Task; /** việc này do trưởng nhóm duyệt */ led?: boolean };
/** Việc cần để ý nhất đứng trước. */
export const RANK: Status[] = ['asking', 'working', 'failed', 'review', 'changes', 'stopped', 'new', 'waiting'];
export const seen = (s: Scope, bot: Bot): Seen => { const task = s.tasks.filter(t => t.botId === bot.id && RANK.includes(t.status)).sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status) || a.createdAt - b.createdAt)[0]; return { bot, member: s.members.find(m => m.id === bot.memberId), task, led: !!task && byLeader(task, s.project.leader) }; };
/** Việc đang chờ chính chủ dự án, không phải chờ trưởng nhóm. */
export const forYou = (s: Scope, t: Task) => t.status === 'review' && !byLeader(t, s.project.leader);
export const leaderOf = (s: Scope) => s.bots.find(b => b.id === s.project.leader);
/** Bot nhận việc viết code. Trưởng nhóm thì không. */
export const workers = (s: Scope) => s.bots.filter(b => b.id !== s.project.leader);
/** Lượt duyệt của trưởng nhóm cho một việc. */
export const checkOf = (s: Scope, t: Task) => s.tasks.find(x => x.kind === 'check' && x.target === t.id && x.status !== 'cancelled');
export const reportOf = (s: Scope, goal: Task) => s.tasks.find(x => x.kind === 'report' && x.goal === goal.id && x.status !== 'cancelled');
export const ownerOf = (s: Scope, t: Task) => { const bot = [...s.bots, ...s.others].find(b => b.id === t.botId); return { bot, member: s.members.find(m => m.id === bot?.memberId) }; };
/** Tên bot mà việc này đang chờ trả lời. */
export const askingWho = (s: Scope, t: Task | undefined) => { const q = t && s.questions.find(q => q.taskId === t.id); return q && ([...s.bots, ...s.others].find(b => b.id === q.toBot)?.name ?? 'bot khác'); };
/** Một câu ngắn về việc: đang làm gì, hoặc đang chờ ai. */
export function brief(s: Scope, t: Task): string {
  const { member } = ownerOf(s, t), who = askingWho(s, t);
  if (t.status === 'review' && t.held) return 'Cần bạn quyết';
  if (t.status === 'review' && byLeader(t, s.project.leader)) {
    const c = checkOf(s, t), lead = leaderOf(s)?.name ?? 'Trưởng nhóm', m = c && ownerOf(s, c).member;
    return c?.status === 'working' && m?.online ? `${lead} đang duyệt` : c?.status === 'failed' ? `${lead} gặp lỗi khi duyệt` : c && c.status !== 'working' && isOpen(c.status) && c.status !== 'waiting' ? phrase(c, m) : `Chờ ${lead} duyệt`;
  }
  if (t.kind === 'check' && t.status === 'waiting') return 'Chờ sửa xong';
  if (t.status === 'waiting') { const p = t.after.map(id => s.tasks.find(x => x.id === id)), off = p.find(x => x?.status === 'cancelled'), next = p.find(x => x && x.status !== 'done'); return off ? 'Việc trước đã huỷ' : next ? `Sau: ${next.title}` : 'Chờ việc trước'; }
  if (t.status === 'working' && member?.online) return who ? `Chờ ${who} trả lời` : t.kind === 'plan' ? 'Đang chia việc' : t.kind === 'check' ? 'Đang duyệt' : t.kind === 'work' ? 'Đang làm' : 'Đang ghép';
  if (t.kind === 'plan' && t.status === 'done') { const L = stepsOf(s, t), r = reportOf(s, t); if (r && isOpen(r.status) && L.every(x => !isOpen(x.status))) return r.status === 'review' ? 'Chờ bạn xem kết quả' : 'Trưởng nhóm đang ghép'; return `${L.filter(x => x.status === 'done').length}/${L.length} việc xong`; }
  return phrase(t, member);
}
/** Những việc sinh ra từ một mục tiêu, đúng thứ tự trong kế hoạch. */
export const stepsOf = (s: Scope, goal: Task) => s.tasks.filter(t => t.goal === goal.id && t.kind === 'work').sort((a, b) => a.createdAt - b.createdAt);
/** Bot nên chia mục tiêu: trưởng nhóm nếu có, không thì máy đang mở và đang rảnh thì đứng trước. */
export const planner = (s: Scope) => { const lead = leaderOf(s); if (lead) return lead; const cost = (b: Bot) => (s.members.find(m => m.id === b.memberId)?.online ? 0 : 2) + (s.tasks.some(t => t.botId === b.id && t.status !== 'waiting' && isOpen(t.status)) ? 1 : 0); return [...s.bots].sort((a, b) => cost(a) - cost(b))[0]; };
export function phrase(t: Task | undefined, m: Member | undefined, led?: boolean): string {
  const n = m?.name ?? 'member', off = m && !m.online;
  if (!t) return off ? `Máy của ${n} đang tắt` : 'Chờ việc';
  switch (t.status) {
    case 'waiting': return 'Chờ việc trước';
    case 'new': return off ? `Chờ ${n} mở máy` : `Chờ ${n} nhận việc`;
    case 'changes': return `Chờ ${n} cho làm tiếp`;
    case 'working': return off ? `Mất kết nối với máy của ${n}` : t.title;
    case 'asking': return `Chờ ${n} cho phép`;
    case 'stopped': return `${n} đang tạm dừng`;
    case 'failed': return 'Gặp lỗi';
    case 'review': return led ? 'Chờ trưởng nhóm duyệt' : t.kind === 'report' ? 'Chờ bạn xem kết quả' : 'Chờ bạn duyệt';
    case 'done': return 'Xong'; case 'cancelled': return 'Đã huỷ';
  }
}
/** Thứ vừa tạo tới qua kết nối trực tiếp, chậm hơn câu trả lời của server một chút. Chờ có rồi mới chuyển trang. */
export const arrive = (has: (s: WebState) => boolean) => new Promise<void>(ok => {
  const seen = () => { const s = useApp.getState().state; return !!s && has(s); }; if (seen()) return ok();
  const end = () => { off(); clearTimeout(t); ok(); }, off = useApp.subscribe(() => { if (seen()) end(); }), t = setTimeout(end, 5000);
});
