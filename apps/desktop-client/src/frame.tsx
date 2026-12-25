import { Cta, Icon, Seg } from '@vo/ui';
import type { ReactNode } from 'react';
import { go, type Page, useApp, useView } from './store.ts';

/** Khung cửa sổ: thanh trên kéo được, nội dung một cột. */
export const Win = ({ head, children, center }: { head: ReactNode; children: ReactNode; center?: boolean }) =>
  <section className="win"><header data-tauri-drag-region>{head}</header><div className={`bd ${center ? 'cen' : ''}`}>{children}</div></section>;
export const Foot = ({ children }: { children: ReactNode }) => <div className="ft">{children}</div>;
export const Back = ({ to, title, end }: { to: Page | (() => void); title: string; end?: ReactNode }) =>
  <><b className="ti" data-tauri-drag-region>{title}</b><button className="ib" type="button" aria-label="Quay lại" onClick={() => typeof to === 'function' ? to() : go(to)}><Icon name="back" /></button>{end}</>;

const TABS = [{ id: 'home', label: 'Bot' }, { id: 'folders', label: 'Thư mục' }, { id: 'rules', label: 'Quyền' }] as const;
export function Main({ children }: { children: ReactNode }) {
  const v = useView(), at = useApp(s => s.page.at) as (typeof TABS)[number]['id'], need = v.asks.length > 0 || v.questions.length > 0 || v.tasks.some(t => t.status === 'new' || t.status === 'changes');
  return <Win head={<Seg nav label="Desktop Client" value={at} options={TABS.map(t => ({ ...t, dot: t.id === 'home' && at !== 'home' && need }))} onChange={id => go({ at: id })} />}>
    {!v.online && <p className="off" role="status"><i className="dot" />Đang nối lại với web. Bot vẫn làm tiếp.</p>}{children}
  </Win>;
}
export const Empty = ({ pic, title, lead, action, onAction }: { pic?: ReactNode; title: string; lead: string; action?: string; onAction?: () => void }) => <div className="none">{pic}<h2>{title}</h2><p className="lead">{lead}</p>{action && <Cta onClick={onAction}>{action}</Cta>}</div>;
