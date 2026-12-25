import { attempt, Icon, Row, Txt } from '@vo/ui';
import { useState } from 'react';
import { call } from '../bridge.ts';
import { Back, Foot, Main, Win } from '../frame.tsx';
import { go, useView } from '../store.ts';

const Sw = ({ on, t, flip }: { on: boolean; t: string; flip: () => Promise<unknown> }) => <button className="row sw" type="button" role="switch" aria-checked={on} onClick={() => attempt(flip)}><span><b>{t}</b></span><i /></button>;

/** Bật một lần cho mỗi dự án thì member không phải bấm từng việc nữa. */
export function Rules() {
  const v = useView(), [sure, ask] = useState(false), some = v.projects.some(p => v.auto.includes(p.id));
  return <Main><h2>Bot tự làm ở dự án</h2>
    {v.projects.length > 0 && <div className="ls scroll">{v.projects.map(p => { const on = v.auto.includes(p.id); return <Sw key={p.id} on={on} t={p.name} flip={() => call('set_auto', { project: p.id, on: !on })} />; })}</div>}
    {some && v.unchecked && !v.rules.each ? <p className="fixn"><b>Bot đang hỏi bạn từng lệnh</b>Claude Code trên máy này chưa tự xét lệnh được. Hãy cập nhật Claude Code, rồi tắt và bật lại công tắc.</p>
      : <p className="note">{!v.projects.length ? 'Bot của bạn chưa vào dự án nào.' : !some ? 'Bật thì bot tự nhận việc, tự trả lời bot khác và tự chạy lệnh thường, bằng gói Claude của bạn.' : v.rules.each ? 'Bot tự nhận việc và trả lời bot khác. Lệnh thì vẫn hỏi bạn.' : 'Claude tự xét từng lệnh và chặn lệnh nguy hiểm, nhưng vẫn có thể xét sai.'}</p>}
    <button className="more" type="button" onClick={() => go({ at: 'limits' })}>Khi nào bot phải hỏi bạn<Icon name="next" /></button>
    <Foot>{sure && <p className="note">Bot đang chạy sẽ dừng. File trên máy giữ nguyên.</p>}<Txt onClick={() => sure ? attempt(() => call('disconnect')) : ask(true)}>{sure ? 'Bấm lần nữa để ngắt' : 'Ngắt máy này khỏi web'}</Txt></Foot></Main>;
}

export function LimitsPage() {
  const v = useView(), r = v.rules, set = (k: keyof typeof r) => () => call('set_rules', { rules: { ...r, [k]: !r[k] } });
  return <Win head={<Back to={{ at: 'rules' }} title="Bot phải hỏi bạn khi" />}>
    <div className="ls"><Sw on={r.install} t="Cài thư viện" flip={set('install')} /><Sw on={r.command} t="Chạy lệnh" flip={set('command')} /><Row title="Sửa file ngoài worktree" end={<em className="mut">Luôn cấm</em>} /><Sw on={r.each} t="Hỏi cả ở dự án bot tự làm" flip={set('each')} /></div>
    {r.command ? <p className="note">{r.each ? 'Mọi dự án đều hỏi như nhau.' : 'Ở dự án bot tự làm, Claude tự xét từng lệnh thay cho bạn.'}</p>
      : <p className="fixn"><b>Bot đang được chạy mọi lệnh trên máy bạn</b>Một lệnh có thể đọc hoặc sửa file ở bất kỳ đâu. Chỉ tắt khi bạn tin việc được giao.</p>}</Win>;
}
