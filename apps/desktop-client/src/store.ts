import type { Bot, DeviceTask, Project, Status, Task, TaskEvent } from '@vo/shared';
import { repoKey } from '@vo/shared';
import { create } from 'zustand';
import type { Draft } from './bots/BotForm.tsx';
import { call, on } from './bridge.ts';

export type Ask = { id: string; taskId: string; install: boolean; tool: string; text: string };
export type Job = { branch: string; path: string; tidied: boolean; running: boolean };
export type View = {
  linked: boolean; online: boolean; notice: string | null; login: boolean; outdated: boolean; /** Claude Code thiếu gì. null là đủ. */ cli: { state: 'missing' | 'old' | 'partial'; now?: string } | null; member: { id: string; name: string } | null; projects: Project[]; bots: Bot[]; tasks: DeviceTask[];
  /** Thư mục của từng repo, tra bằng link trên web. */
  folders: Record<string, string>; copyFiles: string[]; rules: { install: boolean; command: boolean; each: boolean };
  /** auto: id các dự án bot được tự làm. unchecked: Claude Code trên máy này không tự xét lệnh được. */ auto: string[]; /** Dự án đã hỏi member có cho bot tự làm không. */ asked: string[]; unchecked: boolean; /** Model đã chọn cho từng bot. Không có là theo mặc định. */ models: Record<string, string>; jobs: Record<string, Job>; asks: Ask[];
  /** questions: bot khác hỏi bot trên máy này. waits: bot trên máy này đang chờ bot khác trả lời. */
  questions: { id: string; from: string; botId: string; taskId: string | null; text: string; running: boolean }[]; waits: { taskId: string; to: string; text: string }[];
};
export type Page =
  | { at: 'home' } | { at: 'folders' } | { at: 'rules' } | { at: 'limits' } | { at: 'files' }
  | { at: 'bot'; id?: string; draft?: Draft } | { at: 'skills'; bot: string; draft: Draft } | { at: 'task'; id: string; from?: 'folders' } | { at: 'repo'; url: string; task?: string } | { at: 'ask'; id: string } | { at: 'mate'; id: string };

export const useApp = create<{ view: View | null; page: Page; go: (p: Page) => void }>(set => ({ view: null, page: { at: 'home' }, go: page => set({ page }) }));
export const go = (p: Page) => useApp.getState().go(p);
export const useView = () => useApp(s => s.view)!;

/** Repo của mọi dự án, mỗi repo một lần dù nhiều dự án dùng chung. */
export const allRepos = (v: View) => { const seen = new Set<string>(); return v.projects.flatMap(p => p.repos).filter(r => !seen.has(repoKey(r.url)) && seen.add(repoKey(r.url))); };
export const projectOf = (v: View, t: Task) => v.projects.find(p => p.id === t.projectId)?.name;

/** Việc của trưởng nhóm: duyệt, ghép, báo cáo. */
export const leads = (t: Task) => t.kind !== 'work' && t.kind !== 'plan';

export const OS = /Mac/.test(navigator.userAgent) ? 'mac' : 'windows';
/** Bash, hoặc PowerShell trên Windows. */
export const isShell = (tool: string) => tool === 'Bash' || tool === 'PowerShell';
/** Việc member cần bấm để bot chạy. */
export const waits = (s: Status) => s === 'new' || s === 'changes' || s === 'stopped' || s === 'failed';
/** Bot tự làm mà có việc dừng hoặc lỗi thì đứng chờ member xem việc đó. Cùng luật với stuck() trong auto.rs. */
const stuck = (v: View, t: Task) => v.auto.includes(t.projectId) && (t.status === 'stopped' || t.status === 'failed');
export const current = (v: View, bot: string) => { const L = v.tasks.filter(t => t.botId === bot); return L.find(t => v.jobs[t.id]?.running) ?? L.find(t => stuck(v, t)) ?? L.filter(t => waits(t.status)).at(-1) ?? L.find(t => t.status === 'review'); };

export const start = (id: string) => call('start', { id });

export async function connect() {
  await on<View>('view', view => useApp.setState({ view }));
  useApp.setState({ view: await call<View>('view') });
}
type Line = TaskEvent;
const lines = create<Record<string, Line[]>>(() => ({}));
void on<Line>('log', l => lines.setState(s => s[l.taskId] && !s[l.taskId]!.some(x => x.id === l.id) ? { [l.taskId]: [...s[l.taskId]!, l] } : s));
export const useLog = (id: string) => lines(s => s[id]);
export const loadLog = async (id: string) => { lines.setState({ [id]: [] }); const L = await call<Line[]>('log', { id }); lines.setState(s => ({ [id]: [...L, ...(s[id] ?? []).filter(x => !L.some(y => y.id === x.id))] })); };
