import { type Bot, type BotInput, parseInline, parseMd, parseRepo, type Span, type TaskEvent } from '@vo/shared';
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from './icons.tsx';

export { Glass, type GlassName } from './glass.tsx';
export { Icon, type IconName } from './icons.tsx';

/* ---------- sáng / tối theo máy ---------- */
const dark = matchMedia('(prefers-color-scheme:dark)');
const paint = () => { document.documentElement.dataset.theme = dark.matches ? 'dark' : 'light'; };
paint(); dark.addEventListener('change', paint);
export const isDark = () => dark.matches;
export const onDark = (f: () => void) => { dark.addEventListener('change', f); return () => dark.removeEventListener('change', f); };

/* ---------- nút, hàng, nhãn ---------- */
/** Mỗi màn có đúng một nút chính màu đen. */
export const Cta = ({ children, onClick, disabled, arrow = true, type = 'button' }: { children: ReactNode; onClick?: () => unknown; disabled?: boolean; arrow?: boolean; type?: 'button' | 'submit' }) => {
  const [busy, set] = useState(false);
  return <button className="cta" type={type} disabled={disabled || busy} onClick={onClick && (async () => { set(true); try { await onClick(); } finally { set(false); } })}>{children}{arrow && <Icon name="arrow" />}</button>;
};
export const Txt = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => unknown; disabled?: boolean }) => <button className="txt" type="button" disabled={disabled} onClick={() => void onClick()}>{children}</button>;
export const Row = ({ icon, title, sub, end, onClick }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode; onClick?: () => void }) => {
  const body = <>{icon}<span><b>{title}</b>{sub}</span>{end}</>;
  return onClick ? <button className="row" type="button" onClick={onClick}>{body}</button> : <div className="row">{body}</div>;
};
export const Seg = <T extends string>({ value, options, onChange, label, nav }: { value: T; options: { id: T; label: string; dot?: boolean }[]; onChange: (v: T) => void; label: string; nav?: boolean }) =>
  <div className="seg" role={nav ? 'navigation' : 'group'} aria-label={label}>{options.map(o => <button key={o.id} type="button" {...(nav ? { 'aria-current': o.id === value ? 'page' as const : undefined } : { 'aria-pressed': o.id === value })} onClick={() => onChange(o.id)}>{o.label}{o.dot && <i className="dot" title="Có việc cần bạn" />}</button>)}</div>;
export const Chip = ({ tone = '', children }: { tone?: string; children: ReactNode }) => <em className={`chip ${tone}`}>{children}</em>;
export const Dot = ({ tone }: { tone: string }) => <i className="dot" style={{ background: `var(--${({ ok: 'ok', warn: 'warn', pri: 'pri', red: 'red' } as Record<string, string>)[tone] ?? 'faint'})` }} />;
/** Hình GitHub hoặc GitLab theo link. Chưa nhập gì thì hiện GitHub. */
export const RepoIcon = ({ url }: { url: string }) => { const r = parseRepo(url); return <Icon name={'error' in r || r.host === 'GitHub' ? 'github' : r.host === 'GitLab' ? 'gitlab' : 'branch'} />; };
export const Tile = ({ name, tone = '' }: { name: IconName; tone?: '' | 'k' | 'w' }) => <span className={`tile ${tone}`}><Icon name={name} /></span>;

/* ---------- thông báo ngắn ---------- */
let show: (t: string, err: boolean) => void = () => {};
export const toast = (t: string) => show(t, false);
/** Chạy một việc, có lỗi thì hiện câu báo lỗi. Trả về true nếu xong. */
export const attempt = async (f: () => Promise<unknown>, done?: string) => { try { await f(); if (done) toast(done); return true; } catch (e) { show(e instanceof Error ? e.message : String(e), true); return false; } };
export function Toaster() {
  const [s, set] = useState({ t: '', err: false, on: false }), timer = useRef(0);
  useEffect(() => { show = (t, err) => { clearTimeout(timer.current); set({ t, err, on: true }); timer.current = window.setTimeout(() => set(x => ({ ...x, on: false })), err ? 6000 : 3200); }; }, []);
  return <div className={`toast ${s.on ? 'on' : ''} ${s.err ? 'err' : ''}`} role="status">{s.t}</div>;
}

/* ---------- hình của bot: vẽ một lần bằng 3D rồi giữ lại ảnh ---------- */
type Look = Pick<BotInput, 'shape' | 'color'>;
const shots = new Map<string, string>(); let lib: Promise<typeof import('@vo/office3d')> | undefined;
function useShot(b: Look, full: boolean) {
  const key = b.shape + b.color + full, [, again] = useState(0);
  useEffect(() => { if (shots.has(key)) return; let on = true; (lib ??= import('@vo/office3d')).then(m => { if (!shots.has(key)) shots.set(key, m.agentShot({ ...b, acc: b.shape === 'drop' ? 'phones' : '' }, full)); if (on) again(n => n + 1); }).catch(() => {}); return () => { on = false; }; }, [key]);
  return shots.get(key);
}
export const BotFace = ({ bot, size = 40, className = '' }: { bot: Look & { name?: string }; size?: number; className?: string }) => { const src = useShot(bot, false); return <span className={`bface ${className}`} style={{ width: size, height: size, ...(src ? {} : { background: bot.color }) }}>{src ? <img src={src} alt="" /> : bot.name?.replace(/^Bot /, '')[0]}</span>; };
export const BotFull = ({ bot, h, className = '' }: { bot: Look; h: number; className?: string }) => { const src = useShot(bot, true); return <span className={`bfull ${className}`} style={{ height: h, minWidth: h * .9 }}>{src && <img src={src} alt="" style={{ height: h }} />}</span>; };
export const HOST: Look = { shape: 'pebble', color: '#CF6A43' };

/* ---------- lời của bot, có chữ đậm, danh sách, code ---------- */
const spans = (L: Span[]): ReactNode => L.map((x, i) => x.t === 'text' ? x.s : x.t === 'code' ? <code key={i}>{x.s}</code> : x.t === 'b' ? <strong key={i}>{spans(x.in)}</strong> : x.t === 'i' ? <em key={i}>{spans(x.in)}</em> : <a key={i} href={x.href} title={x.href} target="_blank" rel="noreferrer">{spans(x.in)}</a>);
/** code: nơi gọi tự vẽ một khối code, ví dụ sơ đồ. Trả về undefined thì hiện như code. */
export function Md({ text, code }: { text: string; code?: (s: string, lang?: string) => ReactNode | undefined }) {
  const B = useMemo(() => parseMd(text), [text]), line = (s: string) => spans(parseInline(s));
  return <div className="say md">{B.map((b, i) => b.t === 'code' ? <Fragment key={i}>{code?.(b.s, b.lang) ?? <pre tabIndex={0}>{b.s}</pre>}</Fragment> : b.t === 'h' ? <h4 key={i}>{line(b.s)}</h4>
    : b.t === 'li' ? <div className="li" key={i} style={{ marginLeft: b.depth * 20 }}><i>{b.mark}</i><p>{line(b.s)}</p></div>
      : b.t === 'table' ? <div className="tb" key={i} tabIndex={0}><table><thead><tr>{b.rows[0]!.map((c, k) => <th key={k}>{line(c)}</th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{line(c)}</td>)}</tr>)}</tbody></table></div>
        : <p key={i}>{line(b.s)}</p>)}</div>;
}

/* ---------- nhật ký ----------
   Lệnh đang chờ hỏi thì chỉ hiện dòng hỏi, không hiện thêm dòng chạy ngay trước nó. */
type Line = Pick<TaskEvent, 'id' | 'kind' | 'text' | 'detail'>;
const ICONS: Partial<Record<TaskEvent['kind'], IconName>> = { ask: 'warn', error: 'warn' };
export function Feed({ lines, bot, busy, empty, owner }: { lines: Line[]; bot?: Bot; busy: boolean; empty: string; owner: string }) {
  const ref = useRef<HTMLDivElement>(null), stick = useRef(true);
  useLayoutEffect(() => { const e = ref.current!; if (stick.current) e.scrollTop = e.scrollHeight; }, [lines.length, busy]);
  return <div className="feed scroll" ref={ref} tabIndex={0} role="log" aria-label={`Nhật ký của ${bot?.name ?? 'bot'}`} onScroll={e => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 40; }}>
    {!lines.length && <p className="say mut c">{empty}</p>}
    {lines.filter((l, i) => !(l.kind === 'tool' && l.detail && lines[i + 1]?.kind === 'ask' && lines[i + 1]!.detail === l.detail)).map(l => l.kind === 'say' ? <Md key={l.id} text={l.text} />
      : l.kind === 'owner' ? <div className="mg" key={l.id}><span className="ava you" style={{ width: 26, height: 26 }}>B</span><div><b>{owner}</b><span>{l.text}</span></div></div>
        : l.kind === 'mate' ? <div className="mt" key={l.id}><b>{l.detail}</b><Md text={l.text} /></div>
        : <div className={`ln is-${l.kind}`} key={l.id}><Icon name={ICONS[l.kind] ?? 'check'} /><span>{l.text}</span>{l.detail && <code title={l.detail}>{l.detail}</code>}</div>)}
    {busy && <div className="typing" aria-label="Bot đang làm"><i /><i /><i /></div>}
  </div>;
}

/* ---------- code thay đổi ---------- */
export type DiffFile = { name: string; add: number; del: number; lines: [string, string][] };
export function parseDiff(diff: string): DiffFile[] {
  const out: DiffFile[] = []; let f: DiffFile | undefined, body = false;
  for (const l of diff.split('\n')) {
    if (l.startsWith('diff --git ')) { f = { name: l.replace(/^diff --git "?a\/.*? "?b\//, '').replace(/"$/, ''), add: 0, del: 0, lines: [] }; out.push(f); body = false; continue; }
    if (!f) continue;
    if (l.startsWith('@@')) { body = true; const at = l.replace(/^@@.*?@@ ?/, ''); if (at || f.lines.length) f.lines.push(['@', at || '…']); continue; }
    if (!body) { if (l.startsWith('Binary')) f.lines.push(['@', 'File không phải chữ']); continue; }
    const k = l[0] ?? ''; if (k === '+') f.add++; else if (k === '-') f.del++; else if (k !== ' ') continue;
    f.lines.push([k, l.slice(1)]);
  }
  return out;
}
const MAX = 400;
function DiffCard({ f }: { f: DiffFile }) {
  const [all, set] = useState(false), L = all ? f.lines : f.lines.slice(0, MAX);
  return <section className="dfile"><p className="fn">{f.name}</p><pre className="diff">{L.map(([k, t], i) => <span key={i} className={k === '+' ? 'ad' : k === '-' ? 'rm' : k === '@' ? 'hk' : ''}><i>{k === '-' ? '−' : k === '@' ? '' : k}</i>{t}</span>)}</pre>{L.length < f.lines.length && <Txt onClick={() => set(true)}>Xem thêm {f.lines.length - MAX} dòng</Txt>}</section>;
}
export function Diff({ diff, empty = 'Chưa có code nào thay đổi.' }: { diff: string; empty?: string }) {
  const files = useMemo(() => parseDiff(diff), [diff]);
  return <div className="feed scroll" tabIndex={0}>{files.length ? files.map((f, i) => <DiffCard key={i + f.name} f={f} />) : <p className="say mut c">{empty}</p>}</div>;
}
