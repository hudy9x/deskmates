import { byLeader, compareUrl, type Doc, isOpen, parseRepo, repoPath, STATUS, type Sum, sumLine, type Task, type TaskEvent } from '@vo/shared';
import { attempt, BotFace, Chip, Cta, Diff, Dot, Feed, Icon, Md, Row, Seg, Txt } from '@vo/ui';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { api } from '../api.ts';
import { Page } from '../frame.tsx';
import { brief, checkOf, leaderOf, onEvent, ownerOf, reportOf, stepsOf, useData, useGo, type Scope } from '../store.ts';
import { DocView } from './Docs.tsx';

type Tab = 'sum' | 'docs' | 'log' | 'diff';
type Detail = { diff: string; docs: Doc[]; events: TaskEvent[]; cost: Sum | null };
export function TaskPage() { const { id } = useParams(), go = useGo(); return <Page><One key={id} id={id!} onBack={() => go('/tasks')} /></Page>; }

/** Một việc: kết quả, nhật ký, code, và nút duyệt. Trong cửa sổ của bot thì khỏi nhắc lại tên bot. */
export function One({ id, onBack, inWin }: { id: string; onBack: () => void; inWin?: boolean }) {
  const s = useData(), go = useGo(), t = s.tasks.find(x => x.id === id), [d, set] = useState<Detail | null>(null), [pick, setTab] = useState<Tab | null>(null), [fix, setFix] = useState<string | null>(null), [sure, ask] = useState(false);
  /* tải lại khi việc đổi trạng thái, còn nhật ký thì nhận trực tiếp */
  useEffect(() => { let on = true; void api<Detail>('GET', `/tasks/${id}`).then(x => { if (on) set(o => ({ ...x, events: [...x.events, ...(o?.events ?? []).filter(e => !x.events.some(y => y.id === e.id))] })); }).catch(() => {}); return () => { on = false; }; }, [id, t?.status]);
  useEffect(() => onEvent(e => { if (e.taskId === id) set(o => ({ diff: o?.diff ?? '', docs: o?.docs ?? [], cost: o?.cost ?? null, events: o?.events.some(x => x.id === e.id) ? o.events : [...(o?.events ?? []), e] })); }), [id]);
  if (!t) return <div className="none"><h2>Không thấy việc này</h2><p className="lead">Link có thể đã sai.</p><Cta onClick={onBack}>Xem các việc khác</Cta></div>;
  const { bot, member } = ownerOf(s, t), end = !!t.summary && (t.status === 'review' || t.status === 'done'), led = byLeader(t, s.project.leader), mine = t.status === 'review' && !led, docs = d?.docs ?? [], tab: Tab = pick && (pick !== 'sum' || end) && (pick !== 'docs' || docs.length) ? pick : end ? 'sum' : 'log', work = t.kind === 'work', report = t.kind === 'report';
  const plan = t.kind === 'plan', goal = s.tasks.find(x => x.id === t.goal), wait = t.status === 'waiting' && t.kind !== 'check', check = led && t.status === 'review' ? checkOf(s, t) : undefined, target = s.tasks.find(x => x.id === t.target);
  /* báo cáo thì kể đủ nhánh ghép của mọi repo */
  const code = report ? [...s.tasks.filter(x => x.kind === 'join' && x.goal === t.goal && x.status === 'done'), t] : [t];
  const act = (what: string, body: object = {}, done?: string) => attempt(() => api('POST', `/tasks/${id}/${what}`, body), done);
  return <div className="col wide"><div className="bk"><button className="txt" type="button" onClick={onBack}><Icon name="back" />{inWin ? 'Các việc' : 'Việc'}</button><Chip tone={t.status === 'review' && led ? 'pri' : STATUS[t.status].tone}>{brief(s, t)}</Chip></div>
    <div className="who t"><h2>{t.title}</h2>{!inWin && <p>{bot && <BotFace bot={bot} size={24} />}{bot ? bot.name + ({ plan: ' chia việc', check: ' duyệt', join: ' ghép code', report: ' báo cáo', work: '' })[t.kind] : 'Bot đã xoá'}{target && <button className="lnk" type="button" onClick={() => go(`/tasks/${target.id}`)}>Việc: {target.title}</button>}{goal && <button className="lnk" type="button" onClick={() => go(`/tasks/${goal.id}`)}>Mục tiêu: {goal.title}</button>}</p>}</div>
    {wait ? <Prior t={t} /> : <><div className="cc"><Seg<Tab> label="Xem" value={tab} options={[...(end ? [{ id: 'sum' as const, label: plan ? 'Kế hoạch' : 'Kết quả' }] : []), ...(docs.length ? [{ id: 'docs' as const, label: 'Tài liệu' }] : []), { id: 'log', label: 'Nhật ký' }, ...(plan || t.kind === 'check' ? [] : [{ id: 'diff' as const, label: 'Code thay đổi' }])]} onChange={setTab} /></div>
    {tab === 'sum' ? <div className="feed scroll" tabIndex={0}><Md text={t.summary!} />{plan ? <Steps t={t} /> : t.kind !== 'check' && code.map(x => <Branch key={x.id} t={x} merge={t.status === 'done' && (report || !goal || !s.project.leader)} />)}{d?.cost && <Cost c={d.cost} all={plan || report} onClick={() => go('/report')} />}</div>
      : tab === 'docs' ? <DocView docs={docs} /> : tab === 'diff' && !plan ? d && <Diff diff={d.diff} empty={t.summary ? undefined : 'Bot nộp kết quả thì code hiện ở đây.'} /> : <Feed lines={[...(t.body ? [{ id: 'body', kind: 'owner' as const, text: t.body, detail: '' }] : []), ...(d?.events ?? [])]} bot={bot} busy={t.status === 'working' && !!member?.online} owner="Bạn" empty={t.status === 'new' ? `${member?.name ?? 'Member'} bấm nhận việc thì nhật ký hiện ở đây.` : ''} />}</>}
    {t.held && t.status === 'review' ? <div className="wn hd"><span><b>{leaderOf(s)?.name ?? 'Trưởng nhóm'} cần bạn quyết</b><Md text={t.held} /></span></div> : check && !fix && <div className="wn hd calm"><span><b>{brief(s, t)}</b>Bạn không cần làm gì</span><button className="pill" type="button" onClick={() => go(`/tasks/${check.id}`)}>Xem</button></div>}
    {fix !== null && t.status === 'review' ? <form className="fx" onSubmit={async e => { e.preventDefault(); if (await act('changes', { note: fix }, 'Đã gửi điều cần sửa')) setFix(null); }}><textarea className="area" value={fix} onChange={e => setFix(e.target.value)} placeholder="Cần sửa gì?" aria-label="Cần sửa gì" maxLength={4000} autoFocus /><div className="bar"><Txt onClick={() => setFix(null)}>Thôi</Txt><Cta type="submit" disabled={!fix.trim()}>Gửi</Cta></div></form>
      : isOpen(t.status) && t.kind !== 'join' && <div className="bar"><Txt onClick={() => { if (!sure) return ask(true); ask(false); return act('cancel', {}, t.kind === 'check' ? 'Bạn sẽ tự duyệt việc này' : 'Đã huỷ việc'); }}>{sure ? 'Bấm lần nữa để chắc chắn' : t.kind === 'check' ? 'Để tôi tự duyệt' : 'Huỷ việc'}</Txt>{wait && work && <button className="pill s" type="button" onClick={() => act('open', {}, 'Đã giao việc')}>Làm luôn, không chờ</button>}{t.status === 'review' && <><button className="pill s" type="button" onClick={() => setFix('')}>Yêu cầu sửa</button>{led ? <button className="pill s" type="button" onClick={() => act('approve', {}, 'Đã duyệt')}>Duyệt luôn</button> : <Cta onClick={() => act('approve', {}, plan ? `Đã giao ${t.plan?.length ?? 0} việc` : report ? 'Đã nhận kết quả' : 'Đã duyệt')}>{plan ? 'Duyệt và giao việc' : report ? 'Nhận kết quả' : 'Duyệt'}</Cta>}</>}</div>}
  </div>;
}

/** Tốn bao nhiêu: cả mục tiêu, hoặc riêng việc này. */
const Cost = ({ c, all, onClick }: { c: Sum; all: boolean; onClick: () => void }) => <p className="say mut">{all ? 'Cả mục tiêu' : 'Việc này'}: <b>{sumLine(c)}</b>.{c.partial > 0 && ` Có ${c.partial} lượt bị ngắt nên chưa đủ số.`} <button className="lnk" type="button" onClick={onClick}>Xem báo cáo</button></p>;
/** Nhánh chứa code, và chỗ mở nó trên trang chứa repo. */
function Branch({ t, merge }: { t: Task; merge: boolean }) {
  const url = t.branch ? compareUrl(t.repo.url, t.repo.branch, t.branch) : null, repo = parseRepo(t.repo.url);
  return t.branch && <p className="say mut">Code ở nhánh <code>{t.branch}</code> của {repoPath(t.repo.url)}.{merge && ' Hãy gộp nhánh này trên trang chứa repo.'}{url && <> <a href={url} target="_blank" rel="noreferrer">Mở trên {'host' in repo ? repo.host : 'web'}</a></>}</p>;
}
const TONE: Partial<Record<Task['status'], string>> = { working: 'pri', asking: 'warn', review: 'warn', failed: 'red', done: 'ok' };
/* việc nằm chờ trưởng nhóm thì không phải lượt của bạn, nên không tô màu nhắc */
const tone = (s: Scope, t: Task) => t.status === 'review' && byLeader(t, s.project.leader) ? 'pri' : TONE[t.status] ?? '';
/** Việc chưa tới lượt: đang chờ những việc nào. */
function Prior({ t }: { t: Task }) {
  const s = useData(), go = useGo(), L = t.after.map(id => s.tasks.find(x => x.id === id)).filter(x => x !== undefined);
  return <div className="feed scroll" tabIndex={0}><p className="say mut">{t.kind !== 'work' ? 'Những việc dưới đây xong thì trưởng nhóm ghép tiếp.' : `${byLeader(t, s.project.leader) ? leaderOf(s)?.name : 'Bạn'} duyệt xong việc dưới đây thì việc này tự mở, kèm kết quả của việc đó.`}</p><div className="ls">{L.map(x => <Row key={x.id} title={x.title} sub={<><Dot tone={tone(s, x)} />{x.status === 'done' ? 'Xong' : brief(s, x)}</>} end={<Icon name="next" />} onClick={() => go(`/tasks/${x.id}`)} />)}</div>{t.body && <Md text={t.body} />}</div>;
}
/** Kế hoạch của một mục tiêu. Duyệt rồi thì mỗi bước là một việc thật, bấm vào để mở. */
function Steps({ t }: { t: Task }) {
  const s = useData(), go = useGo(), real = t.status === 'done' ? stepsOf(s, t) : [], bot = (id: string) => [...s.bots, ...s.others].find(b => b.id === id), r = reportOf(s, t);
  return <><ol className="stp">{(t.plan ?? []).map((p, i) => { const b = bot(p.botId), x = real[i]; return <li key={i}><i>{i + 1}</i><div>
    {x ? <button className="lnk" type="button" onClick={() => go(`/tasks/${x.id}`)}>{x.title}</button> : <b>{p.title}</b>}
    <p>{b && <BotFace bot={b} size={22} />}{b?.name ?? 'Bot đã xoá'}<span>{repoPath(p.repo).split('/').at(-1)}</span>{x ? <span><Dot tone={tone(s, x)} />{x.status === 'done' ? 'Xong' : brief(s, x)}</span> : p.after.length > 0 && <span>Sau việc {p.after.join(', ')}</span>}</p>
    {p.body && !x && <details><summary>Xem mô tả</summary><Md text={p.body} /></details>}</div></li>; })}</ol>{r && <div className="ls rs"><Row icon={<u><Icon name="check" /></u>} title="Kết quả" sub={<><Dot tone={tone(s, r)} />{r.status === 'done' ? 'Xong' : brief(s, r)}</>} end={<Icon name="next" />} onClick={() => go(`/tasks/${r.id}`)} /></div>}</>;
}
