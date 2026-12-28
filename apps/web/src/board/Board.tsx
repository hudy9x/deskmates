import { inner, isOpen, repoKey, repoPath, type Status, STATUS, type Task } from '@vo/shared';
import { attempt, BotFace, Cta, Glass, Icon, Txt } from '@vo/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api.ts';
import { Card, Page } from '../frame.tsx';
import { arrive, brief, forYou, leaderOf, ownerOf, planner, reportOf, stepsOf, useData, useGo, workers } from '../store.ts';

const COLS: [string, Status[]][] = [['Chờ làm', ['new', 'waiting']], ['Đang làm', ['working', 'asking', 'stopped', 'failed', 'changes']], ['Chờ bạn duyệt', ['review']], ['Xong', ['done', 'cancelled']]];

function Ticket({ t }: { t: Task }) {
  const s = useData(), go = useGo(), { bot } = ownerOf(s, t), now = brief(s, t), goal = t.kind === 'plan', report = t.kind === 'report', say = now === 'Đang làm' || (forYou(s, t) && !t.held) || (t.status === 'done' && !goal) ? '' : now;
  return <button className="tkt" type="button" onClick={() => go(`/tasks/${t.id}`)}>{(goal || report) && <i className="gl">{goal ? 'Mục tiêu' : 'Kết quả'}</i>}<b>{report ? t.title.replace(/^Kết quả: /, '') : t.title}</b>{say && <em className={t.status === 'review' && !t.held ? 'pri' : STATUS[t.status].tone}>{say}</em>}<span className="tf">{bot?.name ?? 'Bot đã xoá'}{bot && <BotFace bot={bot} size={26} />}</span></button>;
}
export function Board() {
  const s = useData(), go = useGo();
  /* mục tiêu còn việc chưa xong, hay việc đang chờ trưởng nhóm, thì vẫn là đang làm. Việc riêng của trưởng nhóm không hiện ở đây */
  const at = (t: Task): Status => (t.kind === 'plan' && t.status === 'done' && [...stepsOf(s, t), reportOf(s, t)].some(x => x && isOpen(x.status))) || (t.status === 'review' && !forYou(s, t)) ? 'working' : t.status;
  return <Page cls="bd2"><div className="brd">{COLS.map(([name, of]) => { const L = s.tasks.filter(t => !inner(t) && of.includes(at(t))); L.sort((a, b) => of[0] === 'new' ? of.indexOf(a.status) - of.indexOf(b.status) || a.createdAt - b.createdAt : b.updatedAt - a.updatedAt); return <section key={name} aria-label={name}><h2>{name}<i>{L.length || ''}</i>{of[0] === 'new' && <button className="ib" type="button" aria-label="Thêm việc" title="Thêm việc" onClick={() => go('/tasks/new')}><Icon name="plus" /></button>}</h2><div className="scroll">{L.map(t => <Ticket key={t.id} t={t} />)}{!L.length && <p className="mut c">Trống</p>}</div></section>; })}</div></Page>;
}

/** Chọn cả đội nghĩa là giao một mục tiêu, một bot sẽ chia thành nhiều việc. */
export const ALL = 'all';
export const BotPick = ({ value, onChange, all }: { value: string; onChange: (id: string) => void; all?: boolean }) => { const s = useData(); /* trưởng nhóm không nhận việc riêng lẻ, chọn Cả đội là tới nó */ return <div className="pickb" role="group" aria-label="Giao cho">{all && s.bots.length > 1 && <button className="all" type="button" aria-pressed={value === ALL} aria-label="Cả đội" title="Cả đội" onClick={() => onChange(ALL)}><Icon name="crew" /></button>}{workers(s).map(b => <button key={b.id} type="button" aria-pressed={b.id === value} aria-label={b.name} title={b.name} onClick={() => onChange(b.id)}><BotFace bot={b} size={44} /></button>)}</div>; };

/** Repo cho việc sắp giao: mặc định là repo của việc giao gần nhất. */
export function useRepo() {
  const s = useData(), repos = s.project.repos, [pick, set] = useState(''), has = (u?: string) => repos.find(r => u && repoKey(r.url) === repoKey(u))?.url;
  return [has(pick) ?? has(s.tasks[0]?.repo.url) ?? repos[0]?.url ?? '', repos, set] as const;
}

export function NewTask() {
  const s = useData(), go = useGo(), [q] = useSearchParams(), chief = leaderOf(s), [bot, pick] = useState(q.get('bot') ?? (chief ? ALL : s.bots[0]?.id ?? '')), [title, setT] = useState(''), [body, setB] = useState(''), [after, setAfter] = useState(''), [lead, setLead] = useState(planner(s)?.id ?? ''), [repo, repos, setRepo] = useRepo();
  const team = (bot === ALL || bot === chief?.id) && s.bots.length > 1, b = team ? chief ?? s.bots.find(x => x.id === lead) ?? s.bots[0] : workers(s).find(x => x.id === bot) ?? workers(s)[0], todo = !repos.length, prior = s.tasks.filter(t => t.kind === 'work' && isOpen(t.status));
  if (todo || !b) return <Page cls="mid"><div className="none">{!todo && <Glass name="bot" size={88} />}<h2>Chưa giao việc được</h2><p className="lead">{todo ? 'Bot cần một repo để làm việc.' : s.others.length ? 'Thêm một bot vào dự án rồi giao việc.' : 'Dự án chưa có bot nào.'}</p><Cta onClick={() => go(todo ? '/settings?tab=repo' : '/team')}>{todo ? 'Thêm repo' : 'Xem đội'}</Cta></div></Page>;
  const send = () => attempt(async () => { const { id } = await api<{ id: string }>('POST', '/tasks', { projectId: s.project.id, title, body, botId: b.id, repo, kind: team ? 'plan' : 'work', after: !team && after ? [after] : [] }); await arrive(x => x.tasks.some(t => t.id === id)); go(`/tasks/${id}`, { replace: true }); });
  return <Page cls="mid"><Card onSubmit={send}><h2>{team ? 'Giao mục tiêu cho cả đội' : `Giao việc cho ${b.name}`}</h2>{team && <p className="lead">{chief ? `${chief.name} chia việc. Bạn duyệt kế hoạch một lần, rồi ${chief.name} lo tới khi có kết quả.` : 'Một bot chia mục tiêu thành từng việc. Bạn duyệt rồi đội mới bắt đầu.'}</p>}<BotPick value={team ? ALL : b.id} onChange={pick} all />
    <div className="fs g"><label>{team ? 'Mục tiêu' : 'Tên việc'}<input className="inp" value={title} onChange={e => setT(e.target.value)} maxLength={120} placeholder={team ? 'Khách đăng nhập được bằng email' : 'Làm trang đăng nhập'} autoComplete="off" autoFocus /></label>
      {team && !chief && <label>Bot chia việc<select className="inp" value={b.id} onChange={e => setLead(e.target.value)}>{s.bots.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {repos.length > 1 && <label>{team ? 'Repo bot sẽ đọc' : 'Repo'}<select className="inp" value={repo} onChange={e => setRepo(e.target.value)}>{repos.map(r => <option key={r.url} value={r.url}>{repoPath(r.url)}</option>)}</select></label>}
      {!team && prior.length > 0 && <label>Khi nào làm<select className="inp" value={after} onChange={e => setAfter(e.target.value)}><option value="">Làm ngay</option>{prior.map(t => <option key={t.id} value={t.id}>Sau khi xong: {t.title}</option>)}</select></label>}
      <label>Mô tả thêm<textarea className="area" value={body} onChange={e => setB(e.target.value)} maxLength={8000} placeholder="Có thể bỏ trống" /></label>{team && !chief && <p className="note">Không muốn tự duyệt từng việc? <button className="lnk" type="button" onClick={() => go('/team')}>Chọn trưởng nhóm</button></p>}</div>
    <footer><Txt onClick={() => go(-1)}>Quay lại</Txt><span className="note" /><Cta type="submit" disabled={!title.trim()}>{team ? 'Giao mục tiêu' : 'Giao việc'}</Cta></footer></Card></Page>;
}
