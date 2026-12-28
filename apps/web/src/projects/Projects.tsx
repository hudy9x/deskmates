import { TEMPLATES, type Template } from '@vo/shared';
import { attempt, Cta, Glass, Txt } from '@vo/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.ts';
import { Bare } from '../frame.tsx';
import { OfficePic } from '../office/OfficePic.tsx';
import { OFFICES } from '../office/scene.ts';
import { arrive, forYou, scope, signOut, useAll } from '../store.ts';

/** Mỗi dự án là một văn phòng, chọn bằng hình. */
export function Projects() {
  const s = useAll(), go = useNavigate();
  if (!s.projects.length) return <NewProject />;
  return <Bare end={<Txt onClick={() => attempt(signOut)}>Đăng xuất</Txt>}><h2>Dự án</h2><div className="ofs">
    {s.projects.map(p => { const v = scope(s, p.id)!, n = v.tasks.filter(t => forYou(v, t)).length; return <button className="ofc" type="button" key={p.id} onClick={() => go(`/p/${p.id}`)}><OfficePic template={p.template} of={v} /><b>{p.name}</b><em className={n ? 'warn' : ''}>{n ? `${n} việc chờ duyệt` : v.bots.length ? `${v.bots.length} bot` : 'Chưa có bot'}</em></button>; })}
    <button className="ofc new" type="button" onClick={() => go('/new')}><span className="opic"><Glass name="office" size={80} /></span><b>Tạo dự án</b><em>Chọn từ văn phòng mẫu</em></button></div></Bare>;
}

/** Hai bước: đặt tên, rồi chọn văn phòng. Cả hai đều xong bằng phím Enter. */
export function NewProject() {
  const s = useAll(), go = useNavigate(), [name, set] = useState(''), [at, step] = useState<'name' | 'office'>('name'), [pick, choose] = useState<Template>(TEMPLATES[0]), back = s.projects.length > 0, end = back ? undefined : <Txt onClick={() => attempt(signOut)}>Đăng xuất</Txt>;
  const make = () => attempt(async () => { const { id } = await api<{ id: string }>('POST', '/projects', { name, template: pick }); await arrive(x => x.projects.some(p => p.id === id)); void go(`/p/${id}`, { replace: true }); });
  if (at === 'name') return <Bare key="name" back={back} end={end}><form className="np" onSubmit={e => { e.preventDefault(); if (name.trim()) step('office'); }}><Glass name="project" size={88} />
    <input className="nmx" value={name} onChange={e => set(e.target.value)} maxLength={60} placeholder="Tên dự án" aria-label="Tên dự án" autoComplete="off" spellCheck={false} autoFocus />
    <button className="txt" type="submit" disabled={!name.trim()}>Nhấn Enter để tiếp tục</button></form></Bare>;
  return <Bare key="office" back={() => step('name')} end={end}><Offices name={name.trim()} pick={pick} choose={choose} make={make} /></Bare>;
}
function Offices({ name, pick, choose, make }: { name: string; pick: Template; choose: (t: Template) => void; make: () => Promise<unknown> }) {
  const [busy, wait] = useState(false), send = async () => { if (busy) return; wait(true); await make(); wait(false); };
  /* nút chọn thật của trình duyệt, nên phím mũi tên và Enter có sẵn */
  return <form className="np" onSubmit={e => { e.preventDefault(); void send(); }}><h2>{name}</h2><p className="lead">Chọn văn phòng cho dự án</p>
    <div className="ofs tpl" role="radiogroup" aria-label="Văn phòng">{TEMPLATES.map(t => <label className="ofc" key={t}><input type="radio" name="office" value={t} checked={t === pick} autoFocus={t === pick} onChange={() => choose(t)} /><OfficePic template={t} /><b>{OFFICES[t].label}</b></label>)}</div>
    <Cta type="submit" disabled={busy}>Tạo dự án</Cta></form>;
}
