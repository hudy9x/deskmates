// Chi phí theo từng lần chạy, từng bot và từng mục tiêu, đọc từ những gì Claude Code tự báo trong runs/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function costs(dir) {
  const jobs = existsSync(join(dir, 'machine/config.json')) ? JSON.parse(readFileSync(join(dir, 'machine/config.json'), 'utf8')).jobs : {}, by = new Map(Object.entries(jobs).map(([id, j]) => [j.session, id]));
  const db = new DatabaseSync(join(dir, 'data/office.db'), { readOnly: true }), T = new Map(db.prepare('select t.id, t.title, t.kind, t.goal, b.name bot from tasks t join bots b on b.id = t.bot_id').all().map(t => [t.id, t])); db.close();
  const runs = [], last = new Map();
  for (const f of readdirSync(join(dir, 'runs')).filter(f => f.endsWith('.jsonl')).sort()) {
    const L = readFileSync(join(dir, 'runs', f), 'utf8').split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }), a = readFileSync(join(dir, 'runs', f.replace('.jsonl', '.args')), 'utf8').split('\0'), at = k => a.includes(k) ? a[a.indexOf(k) + 1] : undefined;
    const from = at('--resume') ?? at('--session-id'), fork = a.includes('--fork-session'), r = L.filter(x => x.type === 'result').at(-1), id = by.get(from), t = T.get(id);
    /* phiên nối lại báo số cộng dồn, nên mỗi lần chạy chỉ tính phần tăng thêm. Phiên tách ra để trả lời thì tính từ mốc của phiên gốc */
    const total = r?.total_cost_usd ?? 0, base = last.get(from) ?? 0, usd = total >= base ? total - base : total; if (!fork && r) last.set(from, total);
    runs.push({ file: f, at: +f.split('-')[0], task: id, title: t?.title ?? '?', kind: fork ? 'answer' : t?.kind ?? '?', goal: t ? t.kind === 'plan' ? t.id : t.goal ?? t.id : '?', bot: t?.bot ?? '?', usd, total, fork, turns: r?.num_turns ?? 0, sec: (r?.duration_ms ?? 0) / 1000, usage: r?.usage, models: r?.modelUsage, done: !!r });
  }
  return runs;
}
const sum = (L, k) => { const m = {}; for (const r of L) { const x = m[k(r)] ??= { usd: 0, runs: 0, min: 0 }; x.usd += r.usd; x.runs++; x.min += r.sec / 60; } return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { usd: +v.usd.toFixed(2), runs: v.runs, min: +v.min.toFixed(1) }])); };
if (process.argv[1]?.endsWith('costs.mjs')) {
  const L = costs(process.argv[2]), name = new Map(L.map(r => [r.goal, r])), title = g => L.find(r => r.goal === g && (r.kind === 'plan' || r.task === g))?.title ?? name.get(g)?.title ?? g;
  console.log('Theo phần việc'); console.table(sum(L, r => title(r.goal))); console.log('Theo bot'); console.table(sum(L, r => r.bot)); console.log('Bot trong từng phần'); console.table(sum(L, r => `${title(r.goal)} · ${r.bot}`)); console.log('Theo loại việc'); console.table(sum(L, r => r.kind)); console.log('Tổng', sum(L, () => 'tất cả')['tất cả']);
}
