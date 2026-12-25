import { Icon, Seg } from '@vo/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { OfficePic } from './office/OfficePic.tsx';
import { forYou, scope, useAll, useApp, useData, useGo } from './store.ts';

const TABS = [{ id: '/', label: 'Văn phòng' }, { id: '/tasks', label: 'Việc' }, { id: '/team', label: 'Đội' }, { id: '/report', label: 'Báo cáo' }], Offline = () => <span className="chip warn" role="status">Đang nối lại</span>;

/** Khung của mọi trang trong một dự án. */
export function Page({ children, cls = '' }: { children: ReactNode; cls?: string }) {
  const s = useData(), live = useApp(x => x.live), go = useGo(), p = useLocation().pathname.replace(/^\/p\/[^/]+/, '') || '/', todo = s.tasks.filter(t => forYou(s, t)), here = p === '/' ? '/' : TABS.slice(1).find(t => p.startsWith(t.id))?.id ?? '';
  return <div className="web"><header className="top">
    <div className="pjs"><Switch /><button className="ib" type="button" title="Cài đặt dự án" aria-label="Cài đặt dự án" aria-current={p === '/settings' ? 'page' : undefined} onClick={() => go('/settings')}><Icon name="gear" /></button></div>
    <Seg nav label="Trang chính" value={here} options={TABS.map(t => ({ ...t, dot: t.id === '/team' && here !== '/team' && s.others.some(b => !b.projects.length) }))} onChange={id => go(id)} />
    <div className="hr">{!live ? <Offline /> : todo[0] && !p.includes(todo[0].id) && <button className="pill k" type="button" onClick={() => go(`/tasks/${todo.at(-1)!.id}`)}><span>{todo.length} việc chờ duyệt</span><Icon name="arrow" /></button>}</div>
  </header><main className={cls}>{children}</main></div>;
}

/** Đổi dự án bằng ảnh văn phòng. */
function Switch() {
  const s = useAll(), me = useData(), nav = useNavigate(), [open, set] = useState(false), box = useRef<HTMLDivElement>(null), to = (path: string) => { set(false); void nav(path); };
  useEffect(() => {
    if (!open) return; const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) set(false); }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') set(false); };
    addEventListener('pointerdown', out); addEventListener('keydown', esc); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [open]);
  return <div className="swp" ref={box}><button className="pj" type="button" aria-expanded={open} aria-label={`Đổi dự án, đang mở ${me.project.name}`} onClick={() => set(!open)}><OfficePic template={me.project.template} of={me} /><span>{me.project.name}</span><Icon name="next" /></button>
    {open && <div className="pop"><div className="ofs scroll">{s.projects.map(p => { const v = scope(s, p.id)!; return <button className="ofc" type="button" key={p.id} aria-current={p.id === me.project.id ? 'page' : undefined} onClick={() => to(`/p/${p.id}`)}><OfficePic template={p.template} of={v} /><b>{v.tasks.some(t => forYou(v, t)) && <i className="dot" title="Có việc chờ duyệt" />}{p.name}</b></button>; })}</div>
      <footer><button className="txt" type="button" onClick={() => to('/')}>Tất cả dự án</button><button className="txt nar" type="button" onClick={() => to(`/p/${me.project.id}/settings`)}>Cài đặt</button><button className="pill s" type="button" onClick={() => to('/new')}><Icon name="plus" />Tạo dự án</button></footer></div>}</div>;
}

export const Card = ({ children, onSubmit, wide }: { children: ReactNode; onSubmit?: () => unknown; wide?: boolean }) => <form className={`card pr ${wide ? '' : 's'}`} onSubmit={e => { e.preventDefault(); void onSubmit?.(); }}>{children}</form>;
/** Trang nằm ngoài dự án: danh sách dự án, tạo dự án. */
export function Bare({ children, back, end }: { children: ReactNode; back?: boolean | (() => void); end?: ReactNode }) {
  const nav = useNavigate(), live = useApp(x => x.live);
  return <div className="web"><header className="top">{back && <div className="pjs"><button className="ib" type="button" aria-label="Quay lại" onClick={() => typeof back === 'function' ? back() : void nav('/')}><Icon name="back" /></button></div>}<div className="hr">{live ? end : <Offline />}</div></header><main className="mid sc"><div className="tmw">{children}</div></main></div>;
}
/** Trang không có thanh điều hướng: đăng nhập, cài đặt lần đầu. */
export const Plain = ({ children }: { children: ReactNode }) => <div className="web"><main className="mid">{children}</main></div>;
