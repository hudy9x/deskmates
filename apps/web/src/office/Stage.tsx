import { type AgentIn, Office, setDark } from '@vo/office3d';
import { isDark, onDark } from '@vo/ui';
import { useEffect, useRef } from 'react';
import { useData } from '../store.ts';
import { people, room } from './scene.ts';

/** Văn phòng 3D. Chỉ dựng lại khi đội đổi người hoặc đổi hình, còn lại bot tự đi tới chỗ mới. */
export default function Stage({ onBot, onBoard }: { onBot: (id: string) => void; onBoard: () => void }) {
  const s = useData(), el = useRef<HTMLDivElement>(null), ref = useRef<Office>(null), act = useRef({ onBot, onBoard }), P = people(s), who = s.project.template + P.map(p => p.id + p.name + p.shape + p.color).join();
  act.current = { onBot, onBoard };
  useEffect(() => { setDark(isDark()); return onDark(() => setDark(isDark())); }, []);
  useEffect(() => {
    const o = ref.current = new Office({ ...room(s.project.template, P.length), agents: P as AgentIn[] }), pad = () => ({ t: 64, b: P.length > 1 ? 156 : 104, l: 20, r: 20 });
    o.show = 'people'; P.forEach((p, i) => { o.agents[i]!.key = p.key; });
    o.on = { pick: k => k.agent ? act.current.onBot(k.agent) : k.item === 'kanban' && act.current.onBoard() };
    o.root.addEventListener('click', e => { const id = (e.target as HTMLElement).closest<HTMLElement>('[data-agent]')?.dataset.agent; if (id) act.current.onBot(id); });
    el.current!.append(o.root); const size = new ResizeObserver(() => o.fit(true, pad())); size.observe(el.current!);
    return () => { size.disconnect(); o.dispose(); };
  }, [who]);
  useEffect(() => { const o = ref.current; if (!o) return; const mv = P.flatMap(p => { const a = o.agents.find(x => x.id === p.id); if (!a) return []; const same = a.key === p.key; a.key = p.key; a.plan = p.plan; if (same) { a.say = p.plan[0]![1]; return []; } a.slot = null; a.step = -1; return [a]; }); mv.forEach(a => o.next(a)); o.gateOpen = false; });
  return <div className="mount" ref={el} />;
}
