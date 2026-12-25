import type { Doc } from '@vo/shared';
import { Md, Txt } from '@vo/ui';
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

const ext = (p: string) => p.split('.').at(-1)!.toLowerCase(), dark = matchMedia('(prefers-color-scheme: dark)');
/** Trang giới thiệu đứng trước, rồi tới giao diện mẫu, rồi các file còn lại theo tên. */
const rank = (p: string) => /readme|index\.md/i.test(p) ? 0 : ext(p) === 'html' ? 2 : 1;

/** Sơ đồ mermaid. Thư viện khá nặng nên chỉ tải khi có sơ đồ. Vẽ không được thì hiện chữ gốc. */
function Chart({ text }: { text: string }) {
  const id = useId().replace(/\W/g, ''), [svg, set] = useState<string | null>(null), [bad, fail] = useState(false), [night, setNight] = useState(dark.matches);
  useEffect(() => { const f = () => setNight(dark.matches); dark.addEventListener('change', f); return () => dark.removeEventListener('change', f); }, []);
  useEffect(() => { let on = true; void (async () => {
    try { const { default: m } = await import('mermaid'); m.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true, theme: night ? 'dark' : 'neutral', fontFamily: 'system-ui, sans-serif' }); const r = await m.render(`m${id}`, text); if (on) { set(r.svg); fail(false); } } catch { if (on) fail(true); }
  })(); return () => { on = false; }; }, [text, night, id]);
  if (bad) return <pre tabIndex={0}>{text}</pre>;
  /* mermaid ở mức strict đã lọc mã, và trang còn chặn script lạ bằng CSP */
  return <div className="mmd" tabIndex={0} role="img" aria-label="Sơ đồ" dangerouslySetInnerHTML={{ __html: svg ?? '' }} />;
}

const WIDE = 1200;
/** Giao diện mẫu, thu nhỏ cho vừa khung. Khung bị khoá hoàn toàn: không chạy script, không gửi form, không mở trang khác. */
function Mock({ text, title, full }: { text: string; title: string; full?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [w, set] = useState(0);
  useLayoutEffect(() => { const e = box.current!, o = new ResizeObserver(() => set(e.clientWidth)); o.observe(e); return () => o.disconnect(); }, []);
  const k = Math.min(1, w / WIDE), h = full ? '100%' : 750 * k;
  return <div className="mock" ref={box} style={{ height: h }}><iframe title={title} sandbox="" srcDoc={text} style={{ width: k < 1 ? WIDE : '100%', height: `${100 / k}%`, transform: `scale(${k})` }} /></div>;
}

export function DocView({ docs }: { docs: Doc[] }) {
  const L = [...docs].sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path)), [pick, set] = useState(L[0]!.path), [full, setFull] = useState(false), d = L.find(x => x.path === pick) ?? L[0]!, k = ext(d.path), name = (p: string) => { const n = p.split('/').at(-1)!; return L.filter(x => x.path.endsWith('/' + n) || x.path === n).length > 1 ? p : n; };
  useEffect(() => { if (!full) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [full]);
  const chart = (s: string, lang?: string): ReactNode | undefined => lang === 'mermaid' ? <Chart key={s} text={s} /> : undefined;
  const body = k === 'html' ? <Mock key={d.path} text={d.text} title={d.path} full={full} /> : k === 'svg' ? <img className="pic" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(d.text)}`} alt={d.path} /> : k === 'mmd' ? <Chart key={d.path} text={d.text} /> : <Md text={d.text} code={chart} />;
  return <><div className="dcs"><div className="dcl" role="group" aria-label="Tài liệu">{L.map(x => <button key={x.path} type="button" title={x.path} aria-pressed={x === d} onClick={() => set(x.path)}>{name(x.path)}</button>)}</div><Txt onClick={() => setFull(true)}>Xem to</Txt></div>
    <div className="feed scroll doc" key={d.path} tabIndex={0}>{body}</div>
    {full && <div className="dcf" role="dialog" aria-modal="true" aria-label={d.path}><div className="dch"><b>{d.path}</b><Txt onClick={() => setFull(false)}>Đóng</Txt></div><div className={`dcb ${k === 'html' ? 'm' : ''}`} tabIndex={0}>{body}</div></div>}</>;
}
