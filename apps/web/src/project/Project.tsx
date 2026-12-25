import { parseRepo, type RepoLink, repoKey } from '@vo/shared';
import { attempt, Cta, Icon, RepoIcon, Seg } from '@vo/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api.ts';
import { Card, Page } from '../frame.tsx';
import { useData } from '../store.ts';

type Line = RepoLink & { id: number; seen?: boolean };
let n = 0;
const line = (url = '', branch = 'main'): Line => ({ id: ++n, url, branch });

type Tab = 'main' | 'flow' | 'repo';
const SAMPLE = '1. Đọc code liên quan trước khi sửa.\n2. Chỉ sửa đúng phần việc yêu cầu.\n3. Viết test cho phần thay đổi, chạy tới khi đạt.\n4. Tóm tắt đã làm gì và còn gì chưa xong.';

/** Ba phần, mỗi lúc xem một phần. Bấm Lưu là lưu cả ba. */
export function ProjectPage() {
  const { project } = useData(), [q, setQ] = useSearchParams(), tab = (['flow', 'repo'].includes(q.get('tab')!) ? q.get('tab') : 'main') as Tab, show = (t: Tab) => setQ(t === 'main' ? {} : { tab: t }, { replace: true });
  const [name, setName] = useState(project.name), [about, setAbout] = useState(project.description), [flow, setFlow] = useState(project.workflow), [L, set] = useState<Line[]>(() => project.repos.length ? project.repos.map(r => line(r.url, r.branch)) : [line()]);
  const edit = (id: number, x: Partial<Line>) => set(L => L.map(l => l.id === id ? { ...l, ...x } : l)), used = L.filter(l => l.url.trim());
  const wrong = (l: Line) => { const r = parseRepo(l.url); return 'error' in r ? r.error : used.some(o => o.id < l.id && repoKey(o.url) === repoKey(l.url)) ? 'Repo này đã có ở trên' : ''; };
  /* dán nhiều link một lúc thì mỗi link thành một dòng */
  const paste = (l: Line, t: string) => { const [a, ...more] = t.split(/\s+/).filter(Boolean); if (!more.length) return false; set(L => L.flatMap(x => x.id === l.id ? [{ ...x, url: a! }, ...more.map(u => line(u))] : [x])); return true; };
  const save = async () => {
    if (used.some(wrong)) { show('repo'); return set(L => L.map(l => ({ ...l, seen: true }))); }
    await attempt(() => api('PUT', `/projects/${project.id}`, { name, description: about, workflow: flow, repos: used.map(({ url, branch }) => ({ url, branch })) }), 'Đã lưu dự án');
  };
  return <Page cls="mid sc"><Card wide onSubmit={save}><h2>Cài đặt dự án</h2>
    <div className="stb"><Seg<Tab> label="Phần cài đặt" value={tab} options={[{ id: 'main', label: 'Thông tin' }, { id: 'flow', label: 'Quy trình' }, { id: 'repo', label: 'Repo' }]} onChange={show} /></div>
    {tab === 'main' && <div className="fs g"><label>Tên dự án<input className="inp" value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="off" /></label>
      <label>Mô tả<textarea className="area" value={about} onChange={e => setAbout(e.target.value)} maxLength={4000} placeholder="Dự án làm gì, cho ai, dùng công nghệ nào" /></label><p className="note">Bot đọc phần này trước khi làm việc.</p></div>}
    {tab === 'flow' && <div className="fs g"><label>Các bước bot phải theo<textarea className="area tall" value={flow} onChange={e => setFlow(e.target.value)} maxLength={8000} placeholder={SAMPLE} /></label>
      <p className="note">Áp dụng cho mọi việc trong dự án này. {!flow.trim() && <button className="lnk" type="button" onClick={() => setFlow(SAMPLE)}>Dùng quy trình mẫu</button>}</p></div>}
    {tab === 'repo' && <div className="fs g"><div className="rps"><div className="rp hd" aria-hidden="true"><b>Link repo</b><b>Nhánh</b></div>
        {L.map((l, i) => { const e = l.seen && l.url.trim() ? wrong(l) : ''; return <div key={l.id}><div className="rp">
          <span className={`inp ic ${e ? 'bad' : ''}`}><RepoIcon url={l.url} /><input value={l.url} onChange={x => edit(l.id, { url: x.target.value })} onBlur={() => edit(l.id, { seen: true })} onPaste={x => { if (paste(l, x.clipboardData.getData('text'))) x.preventDefault(); }} placeholder="https://github.com/nhom/du-an" aria-label={`Link repo ${i + 1}`} aria-invalid={!!e} autoComplete="off" spellCheck={false} autoFocus={i > 0 && !l.url} /></span>
          <span className="inp ic br"><Icon name="branch" /><input value={l.branch} onChange={x => edit(l.id, { branch: x.target.value })} placeholder="main" aria-label={`Nhánh của repo ${i + 1}`} autoComplete="off" spellCheck={false} /></span>
          {L.length > 1 && <button className="ib" type="button" aria-label={`Bỏ repo ${i + 1}`} title="Bỏ repo này" onClick={() => set(L.filter(x => x.id !== l.id))}><Icon name="x" /></button>}</div>{e && <p className="seen er" role="alert">{e}</p>}</div>; })}
        <button className="txt add" type="button" onClick={() => set([...L, line()])}><Icon name="plus" />Thêm repo</button></div></div>}
    <footer><span className="note" /><Cta type="submit" arrow={false} disabled={!name.trim()}>Lưu</Cta></footer></Card></Page>;
}
