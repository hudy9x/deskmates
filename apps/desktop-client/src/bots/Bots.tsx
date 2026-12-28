import { type Bot, STATUS } from '@vo/shared';
import { attempt, BotFace, Dot, Glass, Icon, Txt } from '@vo/ui';
import { call } from '../bridge.ts';
import { Back, Main, Win } from '../frame.tsx';
import { current, go, leads, projectOf, useView, type View } from '../store.ts';
import { BotForm, type Draft } from './BotForm.tsx';

const say = (v: View, b: Bot): [string, string] => { const t = current(v, b.id), w = v.waits.find(w => w.taskId === t?.id), q = v.questions.find(q => q.botId === b.id); return w ? ['warn', `Chờ ${w.to} trả lời`] : q && !(t && v.jobs[t.id]?.running) ? ['warn', `${q.from} đang hỏi`] : !t ? b.projects.length ? ['', 'Chờ việc'] : ['warn', 'Chờ chủ dự án thêm vào'] : t.status === 'new' ? ['warn', 'Có việc mới'] : t.status === 'asking' ? ['warn', 'Đang chờ bạn trả lời'] : t.status === 'changes' ? ['warn', leads(t) ? 'Cần xem lại' : 'Cần sửa thêm'] : t.status === 'review' ? ['', 'Đã nộp, chờ duyệt'] : [STATUS[t.status].tone, `${STATUS[t.status].label}: ${t.title}`]; };

export function Bots() {
  const v = useView(), ask = v.asks[0], mate = v.questions.find(q => !q.running), next = v.tasks.filter(t => t.status === 'new' || t.status === 'changes').at(-1), bot = (id?: string) => v.bots.find(b => b.id === id);
  const face = (id?: string) => { const b = bot(id); return b && <BotFace bot={b} size={48} />; };
  /* có bot đang đứng chờ thì hiện hết, vì mỗi thẻ giữ chân một bot. Việc mới thì chờ được nên hiện sau. */
  const cards = [
    ask && { key: ask.id, face: face(v.tasks.find(t => t.id === ask.taskId)?.botId), title: 'Bot đang chờ bạn', sub: ask.install ? 'Xin cài thư viện' : 'Xin chạy lệnh', open: () => go({ at: 'ask', id: ask.id }) },
    mate && { key: mate.id, face: face(mate.botId), title: `${mate.from} hỏi ${bot(mate.botId)?.name}`, sub: 'Bấm để xem và trả lời', open: () => go({ at: 'mate', id: mate.id }) },
    next && !ask && !mate && { key: next.id, face: face(next.botId), title: next.status === 'new' ? leads(next) ? next.title : `${next.kind === 'plan' ? 'Mục tiêu mới' : 'Việc mới'}: ${next.title}` : `${leads(next) ? 'Xem lại' : 'Cần sửa'}: ${next.title}`, sub: projectOf(v, next) ?? 'Bấm để xem và nhận', open: () => go({ at: 'task', id: next.id }) }].filter(c => !!c);
  /* mỗi dự án mới hỏi một lần. Bot đang chờ trả lời thì để sau */
  const fresh = !ask && !mate && v.projects.find(p => !v.auto.includes(p.id) && !v.asked.includes(p.id)), choose = (project: string, on: boolean) => attempt(() => call('set_auto', { project, on }), on ? 'Đã bật. Tắt được ở mục Quyền' : 'Bật lại được ở mục Quyền');
  return <Main>
    {fresh && <section className="aq" aria-label="Bot tự làm"><b>Để bot tự làm ở {fresh.name}?</b><p>{v.rules.each ? 'Bot tự nhận việc và tự trả lời bot khác, bằng gói Claude của bạn. Lệnh thì vẫn hỏi bạn.' : 'Bot tự nhận việc, tự trả lời bot khác và tự chạy lệnh thường, bằng gói Claude của bạn. Claude xét từng lệnh, nhưng vẫn có thể xét sai.'}</p>
      <div><button className="pill k" type="button" onClick={() => choose(fresh.id, true)}>Để bot tự làm</button><Txt onClick={() => choose(fresh.id, false)}>Tôi tự bấm từng việc</Txt></div></section>}
    {cards.map(c => <button className="job" type="button" key={c.key} onClick={c.open}>{c.face}<span><b>{c.title}</b>{c.sub}</span><Icon name="next" /></button>)}
    <h2>Bot của bạn</h2>
    <div className="ls scroll">{v.bots.map(b => { const [tone, t] = say(v, b), cur = current(v, b.id); return <div className="row" key={b.id}>
      <button type="button" onClick={() => cur ? go({ at: 'task', id: cur.id }) : go({ at: 'bot', id: b.id })}><BotFace bot={b} size={52} /><span><b>{b.name}</b><Dot tone={tone === 'pri' ? 'ok' : tone} />{t}</span></button>
      <button className="ib" type="button" aria-label={`Sửa ${b.name}`} onClick={() => go({ at: 'bot', id: b.id })}><Icon name="pen" /></button></div>; })}
      <button className="row add" type="button" onClick={() => go({ at: 'bot' })}><u><Glass name="bot" size={42} /></u><span><b>Thêm bot</b></span><Icon name="plus" /></button></div>
  </Main>;
}

export function BotPage({ id, draft }: { id?: string; draft?: Draft }) {
  const v = useView(), b = v.bots.find(x => x.id === id), busy = b && current(v, b.id), home = () => go({ at: 'home' });
  return <Win center head={<Back to={home} title={b ? 'Sửa bot' : 'Thêm bot'} />}><BotForm key={id} action={b ? 'Lưu' : 'Tạo bot'} initial={draft ?? (b ? { name: b.name, role: b.role, shape: b.shape, color: b.color, model: v.models[b.id] ?? '' } : { name: '', role: '', shape: 'tall', color: '#4FA39B', model: '' })}
    more={b && (d => <button className="more" type="button" onClick={() => go({ at: 'skills', bot: b.id, draft: d })}>{b.skills.length ? `Kỹ năng: ${b.skills.length}` : 'Chọn kỹ năng'}<Icon name="next" /></button>)}
    onSave={async ({ model, ...bot }) => { if (await attempt(() => call('save_bot', { id, bot, model }), b ? 'Đã lưu' : 'Đã tạo bot')) home(); }}
    extra={b && !busy && v.bots.length > 1 && <Txt onClick={async () => { if (await attempt(() => call('delete_bot', { id }), 'Đã xoá bot')) home(); }}>Xoá bot này</Txt>} /></Win>;
}
