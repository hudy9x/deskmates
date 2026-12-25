/* Đọc phần markdown Claude hay dùng. Kết quả là dữ liệu, không phải HTML, nên chữ của bot không chèn được mã vào trang. */
export type Block = { t: 'p' | 'h'; s: string } | { t: 'code'; s: string; lang?: string } | { t: 'li'; s: string; depth: number; mark: string } | { t: 'table'; rows: string[][] };
export type Span = { t: 'text'; s: string } | { t: 'code'; s: string } | { t: 'b'; in: Span[] } | { t: 'i'; in: Span[] } | { t: 'a'; href: string; in: Span[] };

const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
const RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/;

export function parseMd(src: string): Block[] {
  const out: Block[] = [], L = src.replace(/\r\n?/g, '\n').split('\n'); let open: { s: string } | null = null, steps: number[] = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i]!, fence = l.match(/^\s*(`{3,}|~{3,})\s*(\w*)/);
    if (fence) { const pad = l.length - l.trimStart().length, code: string[] = []; while (++i < L.length && !L[i]!.trim().startsWith(fence[1]!)) code.push(L[i]!.replace(new RegExp(`^\\s{0,${pad}}`), '')); out.push({ t: 'code', s: code.join('\n'), ...(fence[2] ? { lang: fence[2] } : {}) }); open = null; continue; }
    if (!l.trim()) { open = null; continue; }
    const li = l.match(/^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/), h = l.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*$/);
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l)) { open = null; steps = []; continue; }
    if (h) { out.push({ t: 'h', s: h[1]! }); open = null; steps = []; continue; }
    if (li) {
      /* cấp của mục tính theo độ thụt so với các mục phía trên */
      const at = li[1]!.length; steps = steps.filter(x => x < at); const b = { t: 'li' as const, s: li[3]!, depth: Math.min(steps.length, 4), mark: /\d/.test(li[2]!) ? li[2]! : '•' }; steps.push(at); out.push(b); open = b; continue;
    }
    if (l.includes('|') && RULE.test(L[i + 1] ?? '')) { const rows = [cells(l)]; i++; while (L[i + 1]?.includes('|')) rows.push(cells(L[++i]!)); out.push({ t: 'table', rows }); open = null; steps = []; continue; }
    const s = l.trim().replace(/^>\s?/, '');
    if (open) { open.s += '\n' + s; continue; }
    if (!/^\s/.test(l)) steps = [];
    const p = { t: 'p' as const, s }; out.push(p); open = p;
  }
  return out;
}

const INLINE = /(`+)(.+?)\1(?!`)|\*\*(?=\S)(.+?)(?<=\S)\*\*|(?<![\w*])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?![\w*])|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()`*]*[^\s<>()`*.,;:!?])/g;
export function parseInline(s: string): Span[] {
  const out: Span[] = []; let at = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m.index > at) out.push({ t: 'text', s: s.slice(at, m.index) });
    at = m.index + m[0].length;
    out.push(m[2] !== undefined ? { t: 'code', s: m[2] } : m[3] !== undefined ? { t: 'b', in: parseInline(m[3]) } : m[4] !== undefined ? { t: 'i', in: parseInline(m[4]) } : m[5] !== undefined ? { t: 'a', href: m[6]!, in: [{ t: 'text', s: m[5] }] } : { t: 'a', href: m[7]!, in: [{ t: 'text', s: m[7]! }] });
  }
  if (at < s.length) out.push({ t: 'text', s: s.slice(at) });
  return out;
}
