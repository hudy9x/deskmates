import { type BotInput, COLORS, SHAPES } from '@vo/shared';
import { BotFull, Cta, Icon, Seg } from '@vo/ui';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { Foot } from '../frame.tsx';

const MODELS = [{ id: '', label: 'Mặc định', about: 'Theo model mặc định của Claude Code trên máy này' }, { id: 'opus', label: 'Opus', about: 'Mạnh nhất, hợp việc khó. Tốn hạn mức nhiều nhất' }, { id: 'sonnet', label: 'Sonnet', about: 'Cân bằng, hợp phần lớn việc viết code' }, { id: 'haiku', label: 'Haiku', about: 'Nhanh và nhẹ, hợp việc nhỏ' }];
/** Model chỉ lưu trên máy này nên đi riêng, không nằm trong BotInput. Không có thì form không hỏi. */
export type Draft = BotInput & { model?: string };

export function BotForm({ initial, action, onSave, extra, more }: { initial: Draft; action: string; onSave: (b: Draft) => Promise<unknown>; extra?: ReactNode; more?: (b: Draft) => ReactNode }) {
  const [b, set] = useState(initial), turn = (n: number) => set({ ...b, shape: SHAPES[(SHAPES.indexOf(b.shape) + n + SHAPES.length) % SHAPES.length]! });
  return <form className="full" onSubmit={e => e.preventDefault()}>
    <div className="mk" style={{ '--ac': b.color } as CSSProperties}><button className="ib" type="button" aria-label="Hình dáng trước" onClick={() => turn(-1)}><Icon name="back" /></button><BotFull bot={b} h={186} /><button className="ib" type="button" aria-label="Hình dáng sau" onClick={() => turn(1)}><Icon name="next" /></button></div>
    <div className="cols" role="group" aria-label="Màu">{COLORS.map(c => <button key={c} type="button" aria-pressed={b.color === c} aria-label={`Màu ${c}`} style={{ background: c }} onClick={() => set({ ...b, color: c })} />)}</div>
    <div className="two"><input className="inp" value={b.name} maxLength={40} placeholder="Tên bot" aria-label="Tên bot" autoComplete="off" onChange={e => set({ ...b, name: e.target.value })} /><input className="inp" value={b.role} maxLength={60} placeholder="Phụ trách" aria-label="Phụ trách" autoComplete="off" onChange={e => set({ ...b, role: e.target.value })} /></div>
    {b.model !== undefined && <div className="mdl"><Seg label="Model" value={b.model} options={MODELS} onChange={model => set({ ...b, model })} /><p className="note">{MODELS.find(m => m.id === b.model)?.about}</p></div>}
    {more?.(b)}
    <Foot><Cta type="submit" disabled={!b.name.trim()} arrow={action !== 'Lưu'} onClick={() => onSave(b)}>{action}</Cta>{extra}</Foot>
  </form>;
}
