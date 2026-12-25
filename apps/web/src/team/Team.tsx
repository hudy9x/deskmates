import type { Bot, Member } from '@vo/shared';
import { attempt, BotFace, BotFull, Cta, Dot, HOST, Icon, Row, Txt } from '@vo/ui';
import { type ReactNode, useState } from 'react';
import { useParams } from 'react-router';
import { api } from '../api.ts';
import { Page } from '../frame.tsx';
import { addBot, leaderOf, useAll, useData, useGo } from '../store.ts';

const light = (m?: Member): [string, string] => m?.online ? ['ok', 'Máy đang mở'] : ['', 'Máy đang tắt'];
const Lamp = ({ m }: { m?: Member }) => { const [c, t] = light(m); return <><Dot tone={c} />{t}</>; };

/** Bot chưa ở dự án nào thì nằm trên cùng, chờ một cú bấm. Bot đang ở dự án khác cũng thêm vào đây được. */
export function Team() {
  const s = useData(), { projects, bots } = useAll(), go = useGo(), who = (b: Bot) => s.members.find(m => m.id === b.memberId), bare = s.members.filter(m => !bots.some(b => b.memberId === m.id)), free = s.others.filter(b => !b.projects.length), rest = s.others.filter(b => b.projects.length), fresh = free.length > 0 || bare.length > 0;
  if (!s.members.length) return <Page cls="mid"><div className="none"><BotFull bot={HOST} h={150} /><h2>Chưa có bot nào kết nối</h2><p className="lead">Bot chạy trên máy của từng member, bằng Claude của chính họ.</p><Cta onClick={() => go('/team/connect')}>Kết nối máy đầu tiên</Cta></div></Page>;
  const list = (title: string, L: Bot[], M: Member[] = []) => <section className="card s wt"><h2>{title}</h2><div className="ls">
    {L.map(b => <div className="row" key={b.id}><button type="button" onClick={() => go(`/team/${b.id}`)}><BotFace bot={b} size={48} /><span><b>{b.name}</b><Dot tone={light(who(b))[0]} />{b.projects.length ? `Đang ở ${b.projects.map(id => projects.find(p => p.id === id)?.name).join(', ')}` : `Máy của ${who(b)?.name}`}</span></button><button className="pill k" type="button" aria-label={`Thêm ${b.name}`} onClick={() => addBot(s.project, b)}>Thêm</button></div>)}
    {M.map(m => <Row key={m.id} icon={<u><Icon name="term" /></u>} title={m.name} sub={<><Dot tone={light(m)[0]} />Chưa tạo bot</>} end={<Icon name="next" />} onClick={() => go(`/team/machine/${m.id}`)} />)}</div></section>;
  return <Page cls="mid sc"><div className="tmw">{fresh && list('Chờ vào dự án', free, bare)}
    {s.bots.length > 0 && <><h2>Bot trong dự án</h2><div className="tm">{s.bots.map(b => { const m = who(b); return <button className="mem" type="button" key={b.id} onClick={() => go(`/team/${b.id}`)}><BotFull bot={b} h={150} className={m?.online ? '' : 'dim'} /><h3>{b.name}</h3><p>{b.id === s.project.leader ? 'Trưởng nhóm' : b.role || 'Làm mọi việc'}</p><em><Lamp m={m} /></em></button>; })}</div></>}
    {rest.length > 0 && list('Thêm bot từ dự án khác', rest)}
    <button className="pill" type="button" onClick={() => go('/team/connect')}><Icon name="plus" />Kết nối thêm máy</button></div></Page>;
}

const Gone = ({ what }: { what: string }) => { const go = useGo(); return <Page cls="mid"><div className="none"><h2>Không thấy {what} này</h2><p className="lead">Có thể đã được gỡ.</p><Cta onClick={() => go('/team')}>Về đội</Cta></div></Page>; };
const Head = ({ to, children }: { to: string; children: ReactNode }) => { const go = useGo(); return <div className="chd"><button className="ib" type="button" aria-label="Quay lại" onClick={() => go(to)}><Icon name="back" /></button><em className="mut">{children}</em></div>; };

/** Một bot làm được ở nhiều dự án. Thư mục code đi theo repo trên máy member, nên thêm ở đây không cần chọn gì nữa. */
function BotProjects({ b }: { b: Bot }) {
  const s = useData(), { projects } = useAll(), [open, show] = useState(false), at = projects.filter(p => b.projects.includes(p.id)), more = projects.filter(p => !at.includes(p) && p.id !== s.project.id);
  return <><Row icon={<u><Icon name="folder" /></u>} title="Dự án" sub={at.length ? <span className="sks">{at.map(p => <i key={p.id}>{p.name}</i>)}</span> : 'Chưa ở dự án nào'} end={more.length > 0 && <button className="pill" type="button" aria-expanded={open} aria-label={open ? 'Đóng danh sách dự án' : 'Thêm vào dự án khác'} onClick={() => show(!open)}>{open ? 'Xong' : 'Thêm'}</button>} />
    {open && more.map(p => <div className="row in" key={p.id}><span><b>{p.name}</b></span><button className="pill k" type="button" aria-label={`Thêm vào ${p.name}`} onClick={() => addBot(p, b)}>Thêm</button></div>)}</>;
}

export function BotPage() {
  const { id } = useParams(), s = useData(), go = useGo(), inside = s.bots.some(b => b.id === id), b = [...s.bots, ...s.others].find(x => x.id === id), m = s.members.find(x => x.id === b?.memberId), chief = leaderOf(s), lead = !!b && b === chief;
  if (!b || !m) return <Gone what="bot" />;
  const setLead = (on: boolean) => attempt(() => api('PUT', `/projects/${s.project.id}/leader`, { bot: on ? b.id : null }), on ? `${b.name} là trưởng nhóm` : 'Bạn sẽ tự duyệt từng việc');
  return <Page cls="mid sc"><section className="card s"><Head to="/team"><Lamp m={m} /></Head><div className="bh"><BotFull bot={b} h={150} /><h2>{b.name}</h2><p className="lead">{lead ? 'Trưởng nhóm' : b.role || 'Làm mọi việc'}</p></div>
    <div className="ls"><Row icon={<u><Icon name="term" /></u>} title={`Máy của ${m.name}`} sub={m.device} end={<Icon name="next" />} onClick={() => go(`/team/machine/${m.id}`)} />
      <BotProjects key={b.id} b={b} />
      <Row icon={<u><Icon name="star" /></u>} title="Kỹ năng" sub={b.skills.length ? <span className="sks">{b.skills.map(k => <i key={k.name} title={k.about}>{k.name}</i>)}</span> : `Chọn trong app trên máy của ${m.name}`} />
      {inside && s.bots.length > 1 && <Row icon={<u><Icon name="crew" /></u>} title={lead ? 'Đang làm trưởng nhóm' : 'Làm trưởng nhóm'} sub={chief && !lead ? `Đang là ${chief.name}` : 'Chia việc, duyệt thay bạn'} end={<button className={`pill ${lead ? '' : 'k'}`} type="button" onClick={() => setLead(!lead)}>{lead ? 'Thôi' : 'Chọn'}</button>} />}</div>
    {lead && <p className="note gap">Trưởng nhóm không viết code. Máy của {m.name} cần mở, và bật Bot tự làm cho dự án này trong app.</p>}
    <footer>{inside ? <><Txt onClick={async () => { if (await attempt(() => api('DELETE', `/projects/${s.project.id}/bots/${b.id}`), `Đã đưa ${b.name} ra khỏi dự án`)) go('/team'); }}>Đưa ra khỏi dự án</Txt><span className="note" /><Cta onClick={() => go(`/tasks/new?bot=${b.id}`)}>{lead ? 'Giao mục tiêu' : 'Giao việc'}</Cta></> : <><span className="note" /><Cta arrow={false} onClick={async () => { if (await addBot(s.project, b)) go('/team'); }}>Thêm vào dự án</Cta></>}</footer></section></Page>;
}

export function MachinePage() {
  const { id } = useParams(), s = useData(), go = useGo(), [sure, ask] = useState(false), m = s.members.find(x => x.id === id), B = [...s.bots, ...s.others].filter(b => b.memberId === id);
  if (!m) return <Gone what="máy" />;
  return <Page cls="mid"><section className="card s"><Head to="/team"><Lamp m={m} /></Head><h2>Máy của {m.name}</h2><p className="lead">{m.device}</p>
    <div className="ls">{B.map(b => <Row key={b.id} icon={<BotFace bot={b} size={44} />} title={b.name} sub={s.bots.includes(b) ? 'Trong dự án này' : b.projects.length ? 'Ở dự án khác' : 'Chờ vào dự án'} end={<Icon name="next" />} onClick={() => go(`/team/${b.id}`)} />)}{!B.length && <p className="note">Chưa tạo bot nào.</p>}</div>
    {sure && <p className="note gap">Bot trên máy này sẽ bị gỡ khỏi mọi dự án, việc đang làm bị huỷ. Việc đã xong và file trên máy vẫn còn.</p>}
    <footer><Txt onClick={async () => { if (!sure) return ask(true); if (await attempt(() => api('DELETE', `/members/${m.id}`), `Đã gỡ máy của ${m.name}`)) go('/team'); }}>{sure ? 'Bấm lần nữa để gỡ' : 'Gỡ máy này'}</Txt></footer></section></Page>;
}
