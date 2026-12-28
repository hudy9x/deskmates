import { z } from 'zod';

/* trên web, chính sách bảo mật cấm tạo code lúc chạy, nên tắt cách làm đó của zod */
if ('document' in globalThis) z.config({ jitless: true });

/* ---------- repo ---------- */
export type Repo = { host: 'GitHub' | 'GitLab' | string; full: string; path: string };
/** Đọc link repo. Web chỉ giữ link, nên link có mật khẩu hoặc token bị từ chối. */
export function parseRepo(input: string): Repo | { error: string } {
  const u = input.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  if (!u) return { error: '' };
  if (/^https?:\/\/[^/]*@/.test(u)) return { error: 'Link đang chứa mật khẩu hoặc token. Hãy bỏ phần đó đi.' };
  const m = u.match(/^(?:https:\/\/|ssh:\/\/git@|git@)([\w.-]+\.\w+)(?::\d+)?[:/](\w[\w.-]*(?:\/\w[\w.-]*)+)$/);
  if (!m) return { error: 'Link chưa đúng. Ví dụ: https://github.com/nhom/du-an' };
  const host = m[1]!, path = m[2]!;
  return { host: /github/i.test(host) ? 'GitHub' : /gitlab/i.test(host) ? 'GitLab' : host, full: `${host}/${path}`, path };
}
/** Trang so sánh nhánh để mở pull request. Chỉ biết chắc với GitHub và GitLab. */
export function compareUrl(repoUrl: string, base: string, branch: string): string | null {
  const r = parseRepo(repoUrl);
  if ('error' in r) return null;
  const b = encodeURIComponent(base), h = encodeURIComponent(branch);
  return r.host === 'GitHub' ? `https://${r.full}/compare/${b}...${h}` : r.host === 'GitLab' ? `https://${r.full}/-/compare/${b}...${h}` : null;
}

/* ---------- kiểu dữ liệu ---------- */
export const SHAPES = ['pebble', 'grain', 'tall', 'bun', 'leaf', 'drop'] as const;
export const COLORS = ['#CF6A43', '#E9A453', '#9FB765', '#4FA39B', '#3350BE', '#A794D6', '#DE8FA6', '#EFE6D5', '#4A4E58'] as const;
export const Status = z.enum(['waiting', 'new', 'working', 'asking', 'stopped', 'failed', 'review', 'changes', 'done', 'cancelled']);
export type Status = z.infer<typeof Status>;

const text = (max: number) => z.string().trim().min(1).max(max);
/* tên nhánh: không cho ký tự lạ hay dấu gạch đầu, vì tên này đi vào lệnh git trên máy member */
export const BranchName = z.string().trim().max(120).regex(/^[A-Za-z0-9][\w./-]*$/, 'Tên nhánh chưa đúng').refine(s => !/\.\.|\/\/|\/$|\.lock$|\.$/.test(s), 'Tên nhánh chưa đúng');

/* chỉ tên dự án là bắt buộc. Mỗi repo có nhánh gốc riêng, bỏ trống thì là main */
export const RepoInput = z.object({
  url: z.string().trim().max(300).superRefine((u, c) => { const r = parseRepo(u); if ('error' in r) c.addIssue({ code: 'custom', message: r.error || 'Cần có link repo' }); }),
  branch: z.string().trim().transform(s => s || 'main').pipe(BranchName),
});
export type RepoLink = z.infer<typeof RepoInput>;
/** Hai cách viết link của cùng một repo cho ra cùng một khoá. */
export const repoKey = (url: string) => { const r = parseRepo(url); return 'error' in r ? '' : r.full.toLowerCase(); };
/** Tên ngắn để hiển thị, ví dụ nhom/du-an. */
export const repoPath = (url: string) => { const r = parseRepo(url); return 'error' in r ? url : r.path; };
export const ProjectInput = z.object({
  name: z.string().trim().min(1, 'Cần có tên dự án').max(60),
  /* bot nào làm việc trong dự án cũng đọc hai phần này trước khi bắt đầu */
  description: z.string().trim().max(4000, 'Mô tả dài quá 4.000 ký tự'),
  workflow: z.string().trim().max(8000, 'Quy trình dài quá 8.000 ký tự'),
  repos: z.array(RepoInput).max(30).refine(L => new Set(L.map(x => repoKey(x.url))).size === L.length, 'Có repo bị nhập hai lần'),
});
export type ProjectInput = z.infer<typeof ProjectInput>;
/* mẫu văn phòng: cách bày và màu của từng mẫu nằm ở apps/web/src/office/scene.ts */
/** Độ dài mật khẩu ngắn nhất của tài khoản web. */
export const MIN_PASSWORD = 4;
/** Bộ cài deskmate-client mà server đang có. id cũng là đoạn cuối của link tải: /download/<id>. */
export type Installer = { id: 'mac-arm64' | 'mac-x64' | 'windows'; version: string; size: number };

export const TEMPLATES = ['studio', 'garden', 'workshop', 'cafe'] as const;
export type Template = (typeof TEMPLATES)[number];
/** Tạo dự án chỉ cần tên và một mẫu văn phòng, phần còn lại điền sau. */
export const NewProject = z.object({ name: ProjectInput.shape.name, template: z.enum(TEMPLATES) });
export type NewProject = z.infer<typeof NewProject>;
/** leader là id của bot trưởng nhóm. Trống thì chủ dự án tự duyệt từng việc. */
export type Project = ProjectInput & { id: string; template: Template; leader: string | null };

export const BotInput = z.object({ name: text(40), role: z.string().trim().max(60), shape: z.enum(SHAPES), color: z.enum(COLORS) });
export type BotInput = z.infer<typeof BotInput>;
/** Skill đã chọn cho bot. Nội dung nằm trên máy member, server chỉ giữ tên và mô tả để web hiện và trưởng nhóm biết đường chia việc. */
export const MAX_SKILLS = 20;
export const Skill = z.object({ name: text(64), about: z.string().trim().max(300) });
export type Skill = z.infer<typeof Skill>;
export const SkillsInput = z.object({ skills: z.array(Skill).max(MAX_SKILLS) });
/** projects là id các dự án bot đang ở. Trống nghĩa là vẫn chờ chủ dự án thêm vào. */
export type Bot = BotInput & { id: string; memberId: string; projects: string[]; skills: Skill[] };
/** Bot cùng dự án, kể cả bot ở máy khác. Máy member chỉ cần biết tên, phần phụ trách và kỹ năng để hỏi nhau và chia việc. */
export type Mate = { id: string; name: string; role: string; skills: Skill[] };

export type Member = { id: string; name: string; online: boolean; device: string };
export const TaskInput = z.object({ projectId: z.string(), title: text(120), body: z.string().trim().max(8000), botId: z.string(), repo: z.string().max(300).optional(), kind: z.enum(['work', 'plan']).default('work'), after: z.array(z.string()).max(8).default([]) });
export type TaskInput = z.input<typeof TaskInput>;
/** Một bước trong kế hoạch. after là số thứ tự (từ 1) của những bước phải xong trước, luôn nhỏ hơn số của chính nó. */
export const PlanStep = z.object({ title: text(120), body: z.string().trim().max(8000), botId: z.string(), repo: z.string().max(300), after: z.array(z.number().int().min(1)).max(8) });
export type PlanStep = z.infer<typeof PlanStep>;
export const MAX_STEPS = 8;
/** plan: chia mục tiêu, chỉ đọc code rồi đề xuất kế hoạch. Ba loại sau là việc của trưởng nhóm, do server tự tạo:
    check là duyệt một việc (target), join là ghép code của một repo, report là ghép repo cuối cùng rồi báo cáo cho chủ dự án. */
export type Kind = 'work' | 'plan' | 'check' | 'join' | 'report';
/** Trưởng nhóm nhờ sửa quá số lần này mà chưa đạt thì chủ dự án quyết. */
export const MAX_FIXES = 2;
/** after là những việc phải duyệt xong trước. goal là mục tiêu đã sinh ra việc này. fixes là số lần trưởng nhóm đã nhờ sửa.
    held là lý do trưởng nhóm để chủ dự án quyết; có held thì trưởng nhóm không duyệt việc này nữa. */
export type Task = { id: string; projectId: string; title: string; body: string; botId: string; repo: RepoLink; status: Status; branch: string | null; summary: string | null; note: string | null; createdAt: number; updatedAt: number; kind: Kind; after: string[]; goal: string | null; plan: PlanStep[] | null; target: string | null; fixes: number; held: string | null };
/** Việc này do trưởng nhóm duyệt, không phải chủ dự án. Trưởng nhóm không bao giờ tự duyệt việc của mình. */
export const byLeader = (t: Task, leader: string | null | undefined) => !!leader && t.kind === 'work' && !!t.goal && t.botId !== leader && !t.held;
/** Việc trưởng nhóm làm ở giữa, chủ dự án không cần để ý. */
export const inner = (t: Task) => t.kind === 'check' || t.kind === 'join';
/** Kết quả của việc trước, đưa kèm cho bot làm việc sau. */
export type Handoff = { id: string; kind: Kind; title: string; body: string; bot: string; repo: RepoLink; branch: string | null; summary: string };
/** Việc gửi xuống máy member. next là những việc đang chờ việc này. Với việc check thì mục cuối của before là việc cần duyệt.
    about là mục tiêu của cả đội, chỉ có ở việc của trưởng nhóm. */
export type DeviceTask = Task & { before: Handoff[]; next: string[]; about: { title: string; body: string } | null };
/** Bot hỏi bot. taskId là việc của bot hỏi, toTask là việc mà bot được hỏi đã hoặc đang làm. answer trống là đang chờ. */
export type Question = { id: string; taskId: string; fromBot: string; toBot: string; toTask: string | null; text: string; answer: string | null };

export const EventKind = z.enum(['say', 'tool', 'ask', 'answer', 'info', 'error', 'owner', 'mate']);
export type EventKind = z.infer<typeof EventKind>;
export type TaskEvent = { id: string; taskId: string; kind: EventKind; text: string; detail: string; at: number };

/** Tài liệu bot viết hoặc sửa trong việc này: markdown, giao diện mẫu, hình vẽ. Web hiện thành trang xem được thay vì code. */
export const MAX_DOCS = 30;
export const Doc = z.object({ path: text(300), text: z.string().max(300_000) });
export type Doc = z.infer<typeof Doc>;

/* ---------- chi phí ----------
   Số do Claude Code báo ở cuối mỗi lượt chạy. Tiền là giá tương đương khi gọi API, không phải hoá đơn. */
/** partial là số lượt bị ngắt giữa chừng: chỉ có token vào, thiếu token ra và tiền. ms là thời gian bot chạy. */
export type Sum = { runs: number; partial: number; input: number; output: number; cacheRead: number; cacheWrite: number; usd: number; ms: number };
/** by là tiền của từng bot, cùng thứ tự với bots. Mục có id trống là gộp mọi việc giao thẳng cho bot, không qua mục tiêu.
    blank là số việc đã làm xong mà không có số liệu, do làm bằng app bản cũ. */
export type Report = { total: Sum; blank: number; bots: (Sum & { id: string; name: string; models: string[] })[]; goals: (Sum & { id: string | null; title: string; by: number[] })[]; models: (Sum & { id: string })[] };
/** claude-sonnet-5-5 thành Sonnet 5.5, giống model_name trong claude.rs. Tên lạ thì để nguyên. */
export function modelName(id: string): string {
  const [name, ...rest] = (id.startsWith('claude-') ? id.slice(7) : '').split(/[-[]/), end = rest.findIndex(x => !/^\d{1,2}$/.test(x)), ver = end < 0 ? rest : rest.slice(0, end);
  return name && ver.length ? `${name[0]!.toUpperCase()}${name.slice(1)} ${ver.join('.')}` : id || 'Không rõ';
}
export const money = (n: number) => n > 0 && n < .01 ? 'dưới $0,01' : `$${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
export function span(ms: number): string { const s = Math.round(ms / 1000), m = Math.round(s / 60); return s < 60 ? `${s} giây` : m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ''}`; }
/** 15.600.000 thành 15,6 triệu. */
export const tokens = (n: number) => { const f = (x: number) => (x < 100 ? Math.round(x * 10) / 10 : Math.round(x)).toString().replace('.', ','); return n < 1000 ? String(n) : n < 999_500 ? `${f(n / 1000)} nghìn` : n < 999_500_000 ? `${f(n / 1e6)} triệu` : `${f(n / 1e9)} tỷ`; };
/** Một câu gọn: $4,73, 8 lượt chạy, 15 phút. */
export const sumLine = (s: Sum) => `${s.partial === s.runs ? 'Chưa có số tiền' : money(s.usd)}, ${s.runs} lượt chạy, ${span(s.ms)}`;

/* ---------- deskmate-client gửi lên server ----------
   Mỗi mục có id riêng. Rớt mạng thì gửi lại, server bỏ qua id đã nhận. */
const op = { id: z.uuid(), taskId: z.string(), at: z.number().int() }, count = z.number().int().min(0).max(1e12);
export const Op = z.discriminatedUnion('op', [
  z.object({ ...op, op: z.literal('accept'), branch: BranchName }),
  z.object({ ...op, op: z.literal('status'), status: z.enum(['working', 'asking', 'stopped', 'failed']) }),
  z.object({ ...op, op: z.literal('event'), kind: EventKind.exclude(['owner']), text: z.string().max(20_000), detail: z.string().max(4_000) }),
  /* app bản cũ không gửi docs */
  z.object({ ...op, op: z.literal('submit'), summary: z.string().max(20_000), diff: z.string().max(600_000), docs: z.array(Doc).max(MAX_DOCS).default([]) }),
  z.object({ ...op, op: z.literal('plan'), summary: z.string().max(20_000), steps: z.array(PlanStep).min(1).max(MAX_STEPS) }),
  /* trưởng nhóm duyệt một việc: đạt, cần sửa, hoặc để chủ dự án quyết */
  z.object({ ...op, op: z.literal('verdict'), decision: z.enum(['approve', 'changes', 'owner']), note: z.string().max(4_000), summary: z.string().max(20_000) }),
  /* ghép lại thấy lỗi: trưởng nhóm trả việc về cho bot đã làm */
  z.object({ ...op, op: z.literal('back'), items: z.array(z.object({ task: z.string(), note: z.string().trim().min(1).max(4_000) })).min(1).max(MAX_STEPS), summary: z.string().max(20_000) }),
  /* số liệu của một lượt chạy. answer là lượt trả lời bot khác. usd trống là lượt bị ngắt giữa chừng */
  z.object({ ...op, op: z.literal('usage'), answer: z.boolean(), model: z.string().max(100), input: count, output: count, cacheRead: count, cacheWrite: count, usd: z.number().min(0).max(1e6).nullable(), ms: count }),
  /* question là id của câu hỏi. Với ask và drop thì taskId là việc của bot hỏi, với reply thì là việc của bot được hỏi */
  z.object({ ...op, op: z.literal('ask'), question: z.uuid(), toBot: z.string(), text: z.string().trim().min(1).max(4_000) }),
  z.object({ ...op, op: z.literal('drop'), question: z.uuid() }),
  z.object({ ...op, op: z.literal('reply'), question: z.uuid(), text: z.string().trim().min(1).max(20_000) }),
]);
export type Op = z.infer<typeof Op>;
export const OpBatch = z.object({ ops: z.array(Op).max(100) });
/* app bản cũ không gửi tên, vì khi đó tên nằm trong lời mời */
export const JoinInput = z.object({ code: z.string().trim().max(60), name: z.string({ error: 'App này là bản cũ. Hãy cài bản deskmate-client mới nhất.' }).trim().min(1, 'Cần có tên của bạn').max(40, 'Tên dài quá'), device: text(80) });

/* ---------- server đẩy xuống ---------- */
/** Chỉ gồm dự án mà bot của máy này đang ở. Trường me từng tên là member; app cũ không thấy nó sẽ tự báo cần cập nhật. */
/** rev tăng dần theo lúc server đọc dữ liệu. App nhận trạng thái qua hai đường nên phải biết bản nào mới hơn. */
export type DeviceState = { type: 'state'; rev: number; me: { id: string; name: string }; projects: (Project & { mates: Mate[] })[]; bots: Bot[]; tasks: DeviceTask[]; questions: Question[] };
export type WebState = { type: 'state'; team: { address: string; code: string }; projects: Project[]; members: Member[]; bots: Bot[]; tasks: Task[]; questions: Question[] };
export type WebPush = WebState | { type: 'event'; event: TaskEvent };

/* ---------- chữ hiển thị ---------- */
export const STATUS: Record<Status, { label: string; tone: '' | 'pri' | 'warn' | 'ok' | 'red' }> = {
  waiting: { label: 'Chờ việc trước', tone: '' }, new: { label: 'Chờ member nhận', tone: '' }, working: { label: 'Đang làm', tone: 'pri' }, asking: { label: 'Chờ member cho phép', tone: 'warn' },
  stopped: { label: 'Đang tạm dừng', tone: '' }, failed: { label: 'Gặp lỗi', tone: 'red' }, review: { label: 'Chờ bạn duyệt', tone: 'warn' },
  changes: { label: 'Chờ member làm tiếp', tone: '' }, done: { label: 'Xong', tone: 'ok' }, cancelled: { label: 'Đã huỷ', tone: '' },
};
export const isOpen = (s: Status) => s !== 'done' && s !== 'cancelled';
export * from './md.ts';
