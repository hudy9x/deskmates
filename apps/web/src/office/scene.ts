import type { AgentIn, OfficeIn, Plan, Tint } from '@vo/office3d';
import type { Template } from '@vo/shared';
import { askingWho, phrase, type Scope, type Seen, seen } from '../store.ts';

type Item = [string, number, number, number];
const desk = (x: number, z: number): Item[] => [['desk', x, z, 0], ['chair', x + .45, z - 1.15, 0]], pouf = (x: number, z: number): Item => ['pouf', x, z, 0];
/* Mẫu văn phòng. Mẫu nào cũng phải có bàn, cổng xin phép, bảng việc và chỗ nghỉ, vì bot đứng theo những món này. */
export const OFFICES: Record<Template, { label: string; items: Item[]; tint?: Tint }> = {
  studio: { label: 'Studio', items: [
  ['rug', 7.2, 8.9, 0], ['whiteboard', .9, 6.7, 1], ['vault', 1.2, 3, 1], ['design', 4.2, .75, 0], ['shelf', 7.1, .6, 0], ['kanban', 10, .5, 0], ['desk', 5.2, 9.4, 0], ['chair', 5.65, 8.25, 0], ['desk', 9.2, 9.4, 0], ['chair', 9.65, 8.25, 0],
  ['table', 6, 4.6, 0], ['gate', 10.3, 5.4, 0], ['sofa', .95, 10.1, 1], ['plant', .8, .8, 0], ['bush', 11.3, 2.9, 0],
] },
  garden: { label: 'Nhà kính', tint: { floor: ['#E5D2B6', '#574F40'], wall: ['#E1EADB', '#3C463C'], rug: ['#B7CFA9', '#55664E'] }, items: [
    ['rug', 6, 5.6, 0], ['plant', .9, .9, 0], ['kanban', 4.2, .5, 0], ['shelf', 7.5, .6, 0], ['plant', 9.7, .9, 0], ['plant', 11.2, .9, 0], ['sofa', .95, 3.6, 1], ['bush', .8, 5.6, 0], ['whiteboard', .9, 8, 1], ['plant', .9, 11, 0],
    ['table', 5.6, 5, 0], pouf(3.3, 3.4), pouf(8.3, 3.6), ['gate', 10.3, 5.6, 0], ...desk(4.8, 9.8), ...desk(9, 9.8), ['bush', 11.4, 7.8, 0], ['bush', 11.3, 3, 0], ['bush', 11.4, 11.3, 0]] },
  workshop: { label: 'Xưởng', tint: { floor: ['#D8DDE4', '#434852'], wall: ['#E3E8EF', '#39414E'], rug: ['#B7C3D3', '#525C6C'] }, items: [
    ['design', 2.2, .75, 0], ['kanban', 6.3, .5, 0], ['shelf', 9.6, .6, 0], ['plant', 11.3, .9, 0], ['vault', 1.2, 3.6, 1], ...desk(4.6, 5.2), ...desk(8.2, 5.2), ...desk(4.2, 9.4), ...desk(7.8, 9.4), ['gate', 10.4, 7.3, 0], ['sofa', .95, 9.8, 1], pouf(11, 9.8), ['lamp', .8, 7.6, 0]] },
  cafe: { label: 'Quán cà phê', tint: { floor: ['#D9B897', '#57473A'], wall: ['#F4E5D5', '#493F38'], rug: ['#D99475', '#7B5647'] }, items: [
    ['lamp', .7, .8, 0], ['coffee', 2.5, .6, 0], ['kanban', 6, .5, 0], ['shelf', 9.2, .6, 0], ['plant', 11.2, .9, 0], ['sofa', .95, 3.8, 1], ['bush', .8, 5.8, 0], ['sofa', .95, 7.8, 1], ['rug', 5.8, 4.8, 0], ['table', 4.8, 4.6, 0], pouf(8, 3.4), pouf(8.2, 5.8), ['gate', 10.4, 6.6, 0], ['bush', 11.3, 3.2, 0], ...desk(4.8, 9.6), ...desk(8.9, 9.6), ['lamp', 11.4, 9.4, 0], ['plant', .9, 11, 0]] },
};
/* đội đông hơn thì phòng tự rộng ra, mỗi bot vẫn có bàn và chỗ nghỉ */
const MORE: { upto: number; cells: [number, number][]; items: Item[] }[] = [
  { upto: 5, cells: [[2, 0], [2, 1]], items: [3.2, 6.6, 10].flatMap(z => [...desk(14.3, z), pouf(17, z)]) },
  { upto: 9, cells: [[0, 2], [1, 2], [2, 2]], items: [2.2, 6, 9.8, 14.3].flatMap(x => [...desk(x, 16.4), pouf(x, 13.3)]) },
  { upto: 14, cells: [[3, 0], [3, 1], [3, 2]], items: [3.2, 6.6, 10, 13.4, 16.8].flatMap(z => [...desk(20.3, z), pouf(23, z)]) },
];
export function room(template: Template, bots: number): Omit<OfficeIn, 'agents'> {
  const { items, tint } = OFFICES[template], cells: [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1]], layout = [...items]; let upto = 2;
  for (const m of MORE) { if (bots <= upto) break; cells.push(...m.cells); layout.push(...m.items); upto = m.upto; }
  return { cells, layout, tint };
}
/** Bot đứng ở đâu là theo trạng thái việc của nó, nhìn phòng là biết ai đang làm gì. */
export function plan({ task, member, led }: Seen, talk?: string): Plan[] {
  const say = talk ?? phrase(task, member, led), LONG = 1e9, at = (types: string[], pose?: string): Plan[] => types.map(t => [t, say, LONG, pose]);
  if (!member?.online) return at(['sofa', 'pouf']);
  /* hai bot đang hỏi nhau thì cùng đứng ở bàn họp */
  if (talk) return at(['table', 'desk', 'sofa', 'pouf']);
  switch (task?.status) {
    case 'working': return at(['desk']);
    case 'asking': return at(['gate', 'desk'], 'wait');
    case 'failed': return at(['desk'], 'stuck');
    case 'review': return at(['kanban', 'sofa', 'pouf']);
    default: return at(['sofa', 'pouf']);
  }
}
export const people = (s: Scope): (AgentIn & { key: string })[] => s.bots.map(b => { const x = seen(s, b), run = x.task?.status === 'working', to = run ? askingWho(s, x.task) : undefined, by = run || x.task?.status === 'asking' ? undefined : s.questions.find(q => q.toBot === b.id), talk = to ? `Hỏi ${to}` : by ? `${by.fromBot} đang hỏi` : undefined; return { id: b.id, name: b.name, shape: b.shape, color: b.color, acc: b.shape === 'drop' ? 'phones' : '', plan: plan(x, talk), key: `${talk}${x.led}${x.task?.status}${x.member?.online}${x.task?.id}` }; });
