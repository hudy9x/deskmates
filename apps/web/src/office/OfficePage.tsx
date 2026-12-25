import { repoPath } from '@vo/shared';
import { attempt, Icon } from '@vo/ui';
import { lazy, Suspense, useState } from 'react';
import { api } from '../api.ts';
import { ALL, BotPick, useRepo } from '../board/Board.tsx';
import { Page } from '../frame.tsx';
import { addBot, leaderOf, planner, seen, useData, useGo, workers } from '../store.ts';
import { openWin, Windows } from './Windows.tsx';

const Stage = lazy(() => import('./Stage.tsx'));

export function OfficePage() {
  const s = useData(), go = useGo(), [pick, set] = useState(''), chief = leaderOf(s), /* có trưởng nhóm thì mặc định giao mục tiêu cho cả đội */ team = s.bots.length > 1 && (pick === ALL || (!!chief && (!pick || pick === chief.id))), bot = team ? planner(s) : workers(s).find(b => b.id === pick) ?? workers(s)[0], free = s.others.filter(b => !b.projects.length);
  /* bấm vào bot thì mở cửa sổ việc của bot đó, đồng thời chọn bot cho ô giao việc */
  const open = (id: string) => { const b = s.bots.find(x => x.id === id); if (!b) return; set(id); openWin(s.project.id, id, seen(s, b).task?.id ?? null); };
  const to = (path: string) => () => go(path), next: [string, string, () => void] | null = !bot && free[0] ? [`${free[0].name} đang chờ vào dự án`, 'Thêm', () => void addBot(s.project, free[0]!)] : !bot && s.others.length ? ['Văn phòng chưa có bot', 'Thêm bot', to('/team')] : !s.members.length ? ['Văn phòng chưa có bot', 'Kết nối máy', to('/team/connect')] : !bot ? [`Chờ ${s.members.length > 1 ? 'member' : s.members[0]!.name} tạo bot trong app`, 'Xem đội', to('/team')] : !s.project.repos.length ? ['Thêm repo để giao việc cho bot', 'Thêm repo', to('/settings?tab=repo')] : null;
  return <Page cls="flush"><div className="stage"><Suspense fallback={null}><Stage onBot={open} onBoard={() => go('/tasks')} /></Suspense>
    <div className="dock">{next ? <div className="ask hint"><span>{next[0]}</span><button className="pill k" type="button" onClick={next[2]}>{next[1]}<Icon name="arrow" /></button></div> : bot && <>{s.bots.length > 1 && <BotPick value={team ? ALL : bot.id} onChange={set} all />}<Give key={s.tasks.length} bot={bot.id} name={bot.name} team={team} /></>}</div><Windows /></div></Page>;
}
function Give({ bot, name, team }: { bot: string; name: string; team: boolean }) {
  const label = team ? 'Giao mục tiêu cho cả đội' : `Giao việc cho ${name}`;
  const { project } = useData(), [t, set] = useState(''), [busy, wait] = useState(false), [repo, repos, setRepo] = useRepo();
  /* câu dài thì phần đầu làm tên việc, cả câu làm mô tả */
  const send = async () => { const v = t.trim(); if (!v || busy) return; wait(true); const short = v.length > 80 ? v.slice(0, 80).replace(/\s+\S*$/, '') + '…' : v; await attempt(() => api('POST', '/tasks', { projectId: project.id, title: short, body: short === v ? '' : v, botId: bot, repo, kind: team ? 'plan' : 'work' }), team ? `${name} sẽ chia việc` : `Đã giao cho ${name}`); wait(false); };
  return <form className="ask" onSubmit={e => { e.preventDefault(); void send(); }}><input value={t} onChange={e => set(e.target.value)} maxLength={8000} placeholder={label} aria-label={label} autoComplete="off" />{repos.length > 1 && !team && <select className="in" value={repo} onChange={e => setRepo(e.target.value)} aria-label="Repo">{repos.map(r => <option key={r.url} value={r.url}>{repoPath(r.url).split('/').at(-1)}</option>)}</select>}<button className="go" type="submit" disabled={!t.trim() || busy} aria-label="Giao việc"><Icon name="up" /></button></form>;
}
