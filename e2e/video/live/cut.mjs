// Dựng video từ những gì phòng quay đã ghi.   node e2e/video/live/cut.mjs <thư mục> <file ra, tính từ docs/>
// Đoạn live giữ nguyên tốc độ, đoạn fast bị ép về số giây đã chọn, đoạn không quay thì bỏ.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compose } from '../studio.mjs';

const [dir, out] = process.argv.slice(2), S = JSON.parse(readFileSync(join(dir, 'stage.json'), 'utf8')), card = S.cards ?? { intro: ['Virtual Office', ''], outro: ['Hết', ''] };
let at = 0; const spans = S.spans.filter(x => x.to > x.from).map(x => { const len = x.mode === 'fast' ? Math.min(x.len ?? 8, x.to - x.from) : x.to - x.from, y = { ...x, at, k: len / (x.to - x.from) }; at += len; return y; });
/** Giờ thật sang giờ trong video. Rơi vào chỗ không quay thì dời tới đoạn kế tiếp. */
const to = t => { for (const s of spans) { if (t < s.from) return s.at; if (t <= s.to) return s.at + (t - s.from) * s.k; } return at; }, inside = t => spans.some(s => t >= s.from - .3 && t <= s.to + .1);
const tabs = { web: { frames: [] }, nam: { frames: [] } };
for (const l of readFileSync(join(dir, 'frames.jsonl'), 'utf8').trim().split('\n')) { const [k, t, f] = JSON.parse(l); if (inside(t)) tabs[k === 'web' ? 'web' : 'nam'].frames.push([to(t), join(dir, f)]); }
for (const t of Object.values(tabs)) t.frames.sort((a, b) => a[0] - b[0]);
/* hai phụ đề rơi vào cùng một chỗ thì chỉ giữ cái sau */
const steps = S.steps.filter(s => inside(s.t)).map(s => ({ ...s, t: to(s.t) })).filter((s, i, L) => !L[i + 1] || L[i + 1].t - s.t > .4);
const tmp = mkdtempSync(join(tmpdir(), 'vo-cut-'));
await compose({ tmp, steps: [...steps, { t: at }], tabs, people: [{ key: 'nam', name: 'Nam' }], intro: card.intro, outro: card.outro, out: join(fileURLToPath(new URL('../../../docs', import.meta.url)), out) });
rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); process.exit();
