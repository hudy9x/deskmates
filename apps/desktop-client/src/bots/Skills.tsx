import { attempt } from '@vo/ui';
import { useEffect, useState } from 'react';
import { call } from '../bridge.ts';
import { Back, Empty, Win } from '../frame.tsx';
import { type Page, useView } from '../store.ts';

type Item = { on: boolean; name: string; about: string };
const load = (bot: string) => call<Item[]>('skills', { bot });

/** Chọn trong những skill đã có trên máy. Danh sách được đọc lại mỗi lần mở màn này. */
export function SkillsPage({ id, draft }: { id: string; draft: Extract<Page, { at: 'skills' }>['draft'] }) {
  const b = useView().bots.find(x => x.id === id), [list, set] = useState<Item[]>();
  /* chỉ xếp skill đã chọn lên đầu lúc mở, để hàng không nhảy chỗ khi bấm */
  useEffect(() => { void attempt(async () => set((await load(id)).sort((x, y) => +y.on - +x.on))); }, [id]);
  const flip = (k: Item) => attempt(async () => { await call('set_skill', { bot: id, name: k.name, on: !k.on }); set(L => L?.map(x => x.name === k.name ? { ...x, on: !k.on } : x)); });
  return <Win head={<Back to={{ at: 'bot', id, draft }} title={`Kỹ năng của ${b?.name ?? 'bot'}`} />}>
    {!list ? null : !list.length ? <Empty title="Máy này chưa có kỹ năng nào" lead="Cài hoặc tạo skill bằng Claude Code như bình thường. Skill nằm trong ~/.claude/skills sẽ hiện ở đây." /> : <>
      <div className="ls scroll">{list.map(k => <button className="row sw sk" key={k.name} type="button" role="switch" aria-checked={k.on} aria-label={k.name} title={k.about} onClick={() => flip(k)}><span><b>{k.name}</b><em>{k.about || 'Không có mô tả'}</em></span><i /></button>)}</div>
      <p className="note">Skill nằm sẵn trong repo thì bot nào cũng dùng được, không cần chọn.</p></>}
  </Win>;
}
