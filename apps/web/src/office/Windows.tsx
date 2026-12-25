import type { Bot, Task } from '@vo/shared';
import { BotFace, Dot, Icon, Row } from '@vo/ui';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react';
import { create } from 'zustand';
import { brief, phrase, RANK, seen, useData } from '../store.ts';
import { One } from '../task/Task.tsx';

type Box = { x: number; y: number; w: number; h: number };
/** task trống nghĩa là đang xem danh sách việc. z lớn hơn thì nằm trên. */
type Win = Box & { bot: string; task: string | null; z: number };
/* giữ theo dự án, nên sang trang khác rồi quay lại vẫn còn nguyên */
const useWins = create<Record<string, Win[]>>(() => ({}));
const MIN = { w: 320, h: 300 }, GAP = 8, room = { w: 0, h: 0 }; let top = 0;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Cửa sổ luôn nằm trọn trong văn phòng, kể cả khi trình duyệt bị thu nhỏ. */
function fit(b: Box): Box {
  if (!room.w) return b;
  const w = clamp(b.w, Math.min(MIN.w, room.w - 2 * GAP), room.w - 2 * GAP), h = clamp(b.h, Math.min(MIN.h, room.h - 2 * GAP), room.h - 2 * GAP);
  return { w, h, x: clamp(b.x, GAP, room.w - w - GAP), y: clamp(b.y, GAP, room.h - h - GAP) };
}
const patch = (pid: string, bot: string, x: Partial<Win>) => useWins.setState(s => ({ [pid]: (s[pid] ?? []).map(w => w.bot === bot ? { ...w, ...x } : w) }));

export function openWin(pid: string, bot: string, task: string | null) {
  const L = useWins.getState()[pid] ?? [], z = ++top;
  if (L.some(w => w.bot === bot)) return patch(pid, bot, { z });
  /* lần lượt bên phải rồi bên trái, từ cái thứ ba thì lệch vào trong, để không che kín nhau */
  const n = L.length, w = 420, h = Math.min(560, room.h - 40), off = 20 + (n >> 1) % 5 * 44;
  useWins.setState({ [pid]: [...L, { bot, task, z, ...fit({ w, h, x: n % 2 ? off : room.w - w - off, y: 16 + (n >> 1) % 5 * 36 }) }] });
}

export function Windows() {
  const s = useData(), pid = s.project.id, L = useWins(x => x[pid]), el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => { room.w = e!.contentRect.width; room.h = e!.contentRect.height; useWins.setState(x => x[pid] ? { [pid]: x[pid]!.map(w => ({ ...w, ...fit(w) })) } : x); });
    o.observe(el.current!); return () => o.disconnect();
  }, [pid]);
  return <div className="wins" ref={el}>{L?.map(w => { const bot = s.bots.find(b => b.id === w.bot); return bot && <Frame key={w.bot} pid={pid} win={w} bot={bot} />; })}</div>;
}

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const;
function Frame({ pid, win: w, bot }: { pid: string; win: Win; bot: Bot }) {
  const s = useData(), { member, task } = seen(s, bot), el = useRef<HTMLElement>(null), from = useRef<(Box & { px: number; py: number }) | null>(null);
  const set = (x: Partial<Win>) => patch(pid, w.bot, x), close = () => useWins.setState(x => ({ [pid]: x[pid]!.filter(o => o.bot !== w.bot) }));
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, []);
  /* kéo thanh tên để dời, kéo mép hoặc góc để đổi cỡ */
  const grab = (dir: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.button || (e.target as Element).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: w.x, y: w.y, w: w.w, h: w.h, px: e.clientX, py: e.clientY }; },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const f = from.current; if (!f) return; const dx = e.clientX - f.px, dy = e.clientY - f.py; if (!dir) return set(fit({ ...f, x: f.x + dx, y: f.y + dy }));
      let { x, y, w: W, h: H } = f; const R = x + W, B = y + H;
      if (dir.includes('e')) W = clamp(W + dx, MIN.w, room.w - GAP - x); if (dir.includes('s')) H = clamp(H + dy, MIN.h, room.h - GAP - y);
      if (dir.includes('w')) { x = clamp(x + dx, GAP, R - MIN.w); W = R - x; } if (dir.includes('n')) { y = clamp(y + dy, GAP, B - MIN.h); H = B - y; }
      set(fit({ x, y, w: W, h: H }));
    },
    onPointerUp: () => { from.current = null; }, onPointerCancel: () => { from.current = null; },
  });
  /* bàn phím: mũi tên để dời, giữ Shift để đổi cỡ, Esc để đóng */
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); return close(); }
    const d = ({ ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] } as Record<string, [number, number]>)[e.key]; if (!d || e.target !== el.current) return;
    e.preventDefault(); set(fit(e.shiftKey ? { ...w, w: w.w + d[0], h: w.h + d[1] } : { ...w, x: w.x + d[0], y: w.y + d[1] }));
  };
  const back = () => set({ task: null }), now = task ? brief(s, task) : phrase(undefined, member);
  return <section className="fw" ref={el} role="dialog" aria-label={`Việc của ${bot.name}`} tabIndex={-1} style={{ left: w.x, top: w.y, width: w.w, height: w.h, zIndex: w.z }} onKeyDown={keys} onPointerDownCapture={() => { if (w.z !== top) set({ z: ++top }); }}>
    <header {...grab('')}><BotFace bot={bot} size={34} /><span><b>{bot.name}</b>{now}</span><button className="ib" type="button" aria-label={`Đóng cửa sổ của ${bot.name}`} onClick={close}><Icon name="x" /></button></header>
    <div className="fwb">{w.task ? <One key={w.task} id={w.task} onBack={back} inWin /> : <Tasks bot={bot} onPick={id => set({ task: id })} />}</div>
    {EDGES.map(d => <i key={d} className={`eg ${d}`} {...grab(d)} />)}</section>;
}

/** Mọi việc của bot trong dự án này: việc đang mở ở trên, việc đã xong ở dưới. */
function Tasks({ bot, onPick }: { bot: Bot; onPick: (id: string) => void }) {
  const s = useData(), at = (t: Task) => { const i = RANK.indexOf(t.status); return i < 0 ? RANK.length : i; }, L = s.tasks.filter(t => t.botId === bot.id).sort((a, b) => at(a) - at(b) || b.updatedAt - a.updatedAt);
  const tone = (t: Task) => ({ working: 'pri', asking: 'warn', review: 'warn', failed: 'red', done: 'ok' } as Record<string, string>)[t.status] ?? '';
  if (!L.length) return <div className="none"><h3>Chưa có việc nào</h3><p className="lead">Giao việc cho {bot.name} ở ô phía dưới văn phòng.</p></div>;
  return <div className="ls scroll">{L.map(t => <Row key={t.id} title={t.title} sub={<><Dot tone={tone(t)} />{brief(s, t)}</>} end={<Icon name="next" />} onClick={() => onPick(t.id)} />)}</div>;
}
