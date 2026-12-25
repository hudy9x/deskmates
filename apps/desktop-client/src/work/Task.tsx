import { byLeader, repoPath, STATUS } from '@vo/shared';
import { attempt, BotFace, BotFull, Chip, Cta, Diff, Dot, Feed, HOST, Icon, Md, RepoIcon, Row, Seg, Tile, Txt } from '@vo/ui';
import { useEffect, useState } from 'react';
import { call } from '../bridge.ts';
import { Back, Empty, Foot, Win } from '../frame.tsx';
import { Folder } from '../setup/Setup.tsx';
import { go, isShell, leads, loadLog, projectOf, start as run, useLog, useView, waits } from '../store.ts';

const HOME = { at: 'home' } as const;
/** Repo của việc chưa có thư mục trên máy thì hỏi trước, rồi mới chạy. */
export function useStart() { const v = useView(); return async (id: string) => { const url = v.tasks.find(t => t.id === id)?.repo.url; if (url && !v.jobs[id] && !v.folders[url]) return go({ at: 'repo', url, task: id }); if (await attempt(() => run(id))) go({ at: 'task', id }); }; }

export function TaskPage({ id, from = 'home' }: { id: string; from?: 'folders' | 'home' }) {
  const back = { at: from };
  const v = useView(), t = v.tasks.find(x => x.id === id), start = useStart(), [tab, set] = useState<'log' | 'diff'>('log'), [diff, setDiff] = useState(''), lines = useLog(id);
  useEffect(() => { void loadLog(id); }, [id]);
  const job = v.jobs[id], bot = v.bots.find(b => b.id === t?.botId);
  useEffect(() => { if (tab === 'diff') void call<string>('diff', { id }).then(setDiff).catch(() => setDiff('')); }, [tab, id, lines?.length]);
  if (!t || !bot) return <Win head={<Back to={back} title="Việc" />}><Empty title="Chưa có gì để làm ở đây" lead="Việc này đang chờ bot khác sửa, hoặc đã được gỡ. Tới lượt thì nó hiện lại ở danh sách bot." /></Win>;

  if (t.status === 'new' && !job) return <Win center head={<Back to={back} title={projectOf(v, t) ?? 'Việc mới'} />}>
    <div className="pair"><BotFull bot={HOST} h={104} /><Icon name="arrow" /><BotFull bot={bot} h={104} /></div><h2>{t.title}</h2>{t.body && <p className={`lead body scroll ${t.body.includes("\n") ? "left" : ""}`}>{t.body}</p>}
    <div className="ls"><Row icon={<u><RepoIcon url={t.repo.url} /></u>} title={repoPath(t.repo.url)} sub={t.kind === 'plan' ? 'Bot chỉ đọc code rồi đề xuất cách chia việc' : t.kind === 'check' ? 'Bot đọc code và chạy thử, không sửa gì' : leads(t) ? 'Bot ghép code của cả đội vào một nhánh rồi chạy thử' : `Worktree riêng, tách từ nhánh ${t.repo.branch}`} />{(t.kind === 'check' ? t.before?.slice(-1) : t.before)?.map(b => <Row key={b.id ?? b.title} icon={<Tile name="check" />} title={b.title} sub={leads(t) ? `${b.bot} đã làm xong` : `${b.bot} đã làm xong, bot của bạn làm tiếp từ đây`} />)}</div><p className="note">{leads(t) ? `${bot.name} là trưởng nhóm nên duyệt thay chủ dự án.` : t.kind === 'plan' ? 'Chủ dự án duyệt kế hoạch rồi mới giao việc cho từng bot.' : 'Chủ dự án xem được nhật ký và code trên web.'}</p>
    <Foot><Cta onClick={() => start(id)}>Nhận việc</Cta>{!v.auto.includes(t.projectId) && <Txt onClick={() => go({ at: 'rules' })}>Lần sau để bot tự nhận</Txt>}<Txt onClick={() => go(HOME)}>Để sau</Txt></Foot></Win>;

  const ask = v.asks.find(a => a.taskId === id), wait = v.waits.find(w => w.taskId === id), run = job?.running ?? false;
  return <Win head={<Back to={back} title={bot.name} end={run && <button className="ib r" type="button" aria-label="Tạm dừng" title="Tạm dừng" onClick={() => attempt(() => call('stop', { id }))}><Icon name="pause" /></button>} />}>
    <div className="who"><BotFace bot={bot} size={64} /><p><Dot tone={ask ? 'warn' : run ? 'ok' : STATUS[t.status].tone} />{t.title}</p></div>
    {t.kind !== 'plan' && <div className="cc"><Seg label="Xem" value={tab} options={[{ id: 'log', label: 'Nhật ký' }, { id: 'diff', label: 'Code thay đổi' }]} onChange={set} /></div>}
    {tab === 'log' ? <Feed lines={lines ?? []} bot={bot} busy={run && !ask && !wait} empty="Nhật ký hiện ở đây khi bot bắt đầu." owner="Chủ dự án nhắn" /> : <Diff diff={diff} />}
    {ask ? <div className="wn"><span><b>Bot đang chờ bạn</b>{ask.install ? 'Xin cài thư viện' : 'Xin chạy lệnh'}</span><button className="pill" type="button" onClick={() => go({ at: 'ask', id: ask.id })}>Trả lời</button></div>
      : wait ? <div className="wn"><span><b>Đang chờ {wait.to} trả lời</b>Bỏ qua thì bot tự chọn cách làm</span><button className="pill" type="button" onClick={() => attempt(() => call('skip', { id }))}>Bỏ qua</button></div>
      : !run && waits(t.status) ? <Foot>{t.status === 'changes' && t.note && <p className="fixn"><b>{t.goal && v.projects.find(p => p.id === t.projectId)?.leader ? 'Cần sửa' : 'Chủ dự án nhờ sửa'}</b>{t.note}</p>}<Cta onClick={() => start(id)}>{t.status === 'failed' ? 'Thử lại' : 'Làm tiếp'}</Cta></Foot>
        : !run && <div className="cc"><Chip tone={STATUS[t.status].tone}>{t.status === 'review' ? byLeader(t, v.projects.find(p => p.id === t.projectId)?.leader) ? 'Chờ trưởng nhóm duyệt' : 'Chờ chủ dự án duyệt' : STATUS[t.status].label}</Chip></div>}
  </Win>;
}

export function AskPage({ id }: { id: string }) {
  const v = useView(), a = v.asks.find(x => x.id === id), [last, keep] = useState(a); useEffect(() => { if (a) keep(a); }, [a]);
  const s = a ?? last, bot = v.bots.find(b => b.id === v.tasks.find(t => t.id === s?.taskId)?.botId), back = s ? { at: 'task' as const, id: s.taskId } : HOME;
  if (!a || !bot) return <Win head={<Back to={back} title="Trả lời bot" />}><Empty title="Câu hỏi này đã xong" lead="Bot không còn chờ câu trả lời nữa." action="Xem bot làm" onAction={() => go(back)} /></Win>;
  const reply = async (yes: boolean) => { if (await attempt(() => call('answer', { id, yes }), yes ? undefined : 'Bot sẽ tìm cách khác')) go(back); };
  return <Win center head={<Back to={back} title={bot.name} />}><BotFull bot={bot} h={150} className="hero" /><h2>{a.install ? 'Cho cài thư viện này?' : isShell(a.tool) ? 'Cho chạy lệnh này?' : 'Cho bot làm việc này?'}</h2><p className="lead">{isShell(a.tool) ? 'Lệnh chạy trên máy bạn, trong worktree của việc này.' : a.tool}</p><code className="pth">{a.text}</code>
    <Foot>{isShell(a.tool) && <p className="note">Lệnh giống hệt sẽ không hỏi lại trong lần chạy này.</p>}<Cta onClick={() => reply(true)}>Cho phép</Cta><Txt onClick={() => reply(false)}>Từ chối</Txt></Foot></Win>;
}

/** Bot ở máy khác hỏi bot trên máy này. Dự án chưa bật tự làm thì member bấm cho bot trả lời, hoặc tự trả lời. */
export function MatePage({ id }: { id: string }) {
  const v = useView(), q = v.questions.find(x => x.id === id), bot = v.bots.find(b => b.id === q?.botId), [own, set] = useState<string | null>(null), home = () => go(HOME);
  if (!q || !bot) return <Win head={<Back to={HOME} title="Trả lời bot" />}><Empty title="Câu hỏi này đã xong" lead="Bot kia đã có câu trả lời, hoặc không còn chờ nữa." action="Về danh sách bot" onAction={home} /></Win>;
  const reply = async (text?: string) => { if (await attempt(() => call('reply', { id, text }), 'Đã trả lời')) home(); }, about = v.tasks.find(t => t.id === q.taskId)?.title;
  return <Win center head={<Back to={own !== null ? () => set(null) : HOME} title={bot.name} />}><BotFull bot={bot} h={120} className="hero" /><h2>{q.from} hỏi {bot.name}</h2>{about && <p className="lead">Về việc: {about}</p>}<div className="qs scroll" tabIndex={0}><Md text={q.text} /></div>
    <Foot>{own !== null ? <><textarea className="area" value={own} onChange={e => set(e.target.value)} placeholder="Câu trả lời của bạn" aria-label="Câu trả lời của bạn" maxLength={8000} autoFocus /><Cta disabled={!own.trim()} onClick={() => reply(own)}>Gửi</Cta></>
      : q.running ? <><p className="note" role="status">{bot.name} đang đọc code để trả lời</p><Txt onClick={() => attempt(() => call('stop', { id }))}>Dừng</Txt></>
        : <><p className="note">Bot chỉ đọc code để trả lời, không sửa gì.</p><Cta onClick={() => reply()}>Cho {bot.name} trả lời</Cta><Txt onClick={() => set('')}>Tôi tự trả lời</Txt></>}</Foot></Win>;
}

export function RepoPage({ url, task }: { url: string; task?: string }) {
  const done = async () => { if (!task) return go({ at: 'folders' }); await attempt(() => run(task)); go({ at: 'task', id: task }); };
  return <Folder url={url} head={<Back to={task ? { at: 'task', id: task } : { at: 'folders' }} title="Chọn thư mục" />} onDone={done} />;
}
