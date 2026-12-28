import { modelName, money, type Report, span, type Sum, tokens } from '@vo/shared';
import { Cta } from '@vo/ui';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.ts';
import { Page } from '../frame.tsx';
import { useData } from '../store.ts';
import './report.css';
import { download } from './file.ts';

/** Chi phí của dự án: tổng, theo bot, theo mục tiêu, theo model. Server cộng sẵn, trang này chỉ hiện. */
export function ReportPage() {
  const s = useData(), pid = s.project.id, [r, set] = useState<Report | null>(null), [bad, fail] = useState(''), box = useRef<HTMLDivElement>(null), first = useRef(true);
  /* bot đang chạy thì trạng thái đổi liên tục, nên chờ một nhịp rồi mới tải lại */
  useEffect(() => { const t = setTimeout(() => { first.current = false; api<Report>('GET', `/projects/${pid}/report`).then(x => { set(x); fail(''); }, e => fail(e.message)); }, first.current ? 0 : 800); return () => clearTimeout(t); }, [s, pid]);
  if (!r) return <Page>{bad && <div className="none"><h2>Chưa mở được báo cáo</h2><p className="lead">{bad}</p></div>}</Page>;
  if (!r.total.runs) return <Page><div className="none"><h2>Chưa có số liệu</h2><p className="lead">{r.blank ? 'Những việc đã xong được làm bằng app bản cũ. Cài deskmate-client mới thì các lượt chạy sau sẽ có số.' : 'Bot chạy xong lượt đầu tiên thì chi phí hiện ở đây.'}</p></div></Page>;
  return <Page cls="sc"><div className="rpt" ref={box}>
    <header><div><h2>Báo cáo chi phí</h2><p className="lead">{s.project.name}</p></div><Cta arrow={false} onClick={() => download(box.current!, s.project.name)}>Tải file HTML</Cta></header><Body r={r} pid={pid} /></div></Page>;
}

const COLORS = 8, hue = (i: number) => ({ '--c': `var(--s${i < COLORS ? i + 1 : 0})` }) as CSSProperties;
const Runs = ({ s }: { s: Sum }) => <>{s.runs}{s.partial > 0 && <small>{s.partial} lượt bị ngắt</small>}</>;
/* mọi lượt đều bị ngắt thì không có số tiền nào để hiện, khác với tốn 0 đồng */
const Usd = ({ s }: { s: Sum }) => s.partial === s.runs ? <span className="mut">Chưa có</span> : <b>{money(s.usd)}</b>;

function Body({ r, pid }: { r: Report; pid: string }) {
  const t = r.total, top = Math.max(...r.goals.map(g => g.usd)), share = (n: number) => t.usd ? `${Math.round(n / t.usd * 100)}%` : '';
  return <>
    <dl className="tl"><div><dt>Tổng chi phí</dt><dd>{t.partial === t.runs ? 'Chưa có' : money(t.usd)}</dd></div><div><dt>Lượt chạy</dt><dd>{t.runs}</dd></div><div><dt>Thời gian bot chạy</dt><dd>{span(t.ms)}</dd></div><div><dt>Token</dt><dd>{tokens(t.input + t.cacheRead + t.cacheWrite + t.output)}</dd></div></dl>
    {(t.partial > 0 || r.blank > 0) && <div className="wn"><span><b>Số liệu chưa đủ</b>{t.partial > 0 && <p>{t.partial} lượt bị ngắt giữa chừng: có token vào, thiếu token ra và tiền. Chi phí thật có thể cao hơn.</p>}{r.blank > 0 && <p>{r.blank} việc đã xong không có số liệu, vì làm bằng app bản cũ.</p>}</span></div>}

    <section><h3>Theo bot</h3><div className="tb"><table><thead><tr><th>Bot</th><th>Chi phí</th><th>Tỷ lệ</th><th>Lượt chạy</th><th>Thời gian</th><th>Model</th></tr></thead><tbody>
      {r.bots.map((b, i) => <tr key={b.id}><th scope="row"><i className="sw" style={hue(i)} />{b.name}</th><td><Usd s={b} /></td><td>{share(b.usd)}</td><td><Runs s={b} /></td><td>{span(b.ms)}</td><td>{b.models.map(modelName).join(', ')}</td></tr>)}</tbody></table></div></section>

    <section><h3>Theo mục tiêu</h3>{r.bots.length > 1 && top > 0 && <ul className="lg">{r.bots.map((b, i) => <li key={b.id}><i className="sw" style={hue(i)} />{b.name}</li>)}</ul>}
      <ul className="bars">{r.goals.map(g => <li key={g.id ?? ''}><p>{g.id ? <Link to={`/p/${pid}/tasks/${g.id}`}>{g.title}</Link> : <span>{g.title}</span>}<Usd s={g} /></p>
        {g.usd > 0 && <div className="bar2" style={{ width: `${g.usd / top * 100}%` }}>{g.by.map((n, i) => n > 0 && <i key={i} tabIndex={0} style={{ ...hue(i), flexGrow: n }} data-tip={`${r.bots[i]!.name}: ${money(n)}`} aria-label={`${r.bots[i]!.name}: ${money(n)}`} role="img" />)}</div>}
        <small>{g.runs} lượt chạy, {span(g.ms)}{g.partial > 0 && `, ${g.partial} lượt bị ngắt`}</small></li>)}</ul>
      {r.bots.length > 1 && top > 0 && <details><summary>Xem bảng số</summary><div className="tb"><table><thead><tr><th>Mục tiêu</th>{r.bots.map(b => <th key={b.id}>{b.name}</th>)}<th>Tổng</th></tr></thead><tbody>
        {r.goals.map(g => <tr key={g.id ?? ''}><th scope="row">{g.title}</th>{g.by.map((n, i) => <td key={i}>{n > 0 ? money(n) : ''}</td>)}<td><Usd s={g} /></td></tr>)}</tbody></table></div></details>}</section>

    <section><h3>Theo model</h3><div className="tb"><table><thead><tr><th>Model</th><th>Chi phí</th><th>Lượt chạy</th><th>Token vào</th><th>Đọc lại</th><th>Ghi nhớ</th><th>Token ra</th></tr></thead><tbody>
      {r.models.map(m => <tr key={m.id}><th scope="row">{modelName(m.id)}</th><td><Usd s={m} /></td><td><Runs s={m} /></td><td>{tokens(m.input)}</td><td>{tokens(m.cacheRead)}</td><td>{tokens(m.cacheWrite)}</td><td>{tokens(m.output)}</td></tr>)}</tbody></table></div></section>

    <section className="how"><h3>Cách tính</h3><p>Tiền là giá tương đương nếu gọi Claude qua API, không phải hoá đơn. Bot chạy bằng gói Claude của từng member.</p><p>Số do Claude Code báo ở cuối mỗi lượt chạy. App chỉ gửi con số, không gửi nội dung. Đọc lại và ghi nhớ là phần token dùng bộ nhớ đệm, có giá riêng.</p></section>
  </>;
}
