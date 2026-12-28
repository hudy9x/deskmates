import type { Installer } from '@vo/shared';
import { attempt, Cta, Icon, toast, Txt } from '@vo/ui';
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
/* ảnh chụp từ app thật, cùng bộ với trang hướng dẫn. Chụp lại: node docs/src/shots.mjs */
import hireDark from '../../../../docs/src/shots/hire-dark.webp';
import hire from '../../../../docs/src/shots/hire-light.webp';
import joinDark from '../../../../docs/src/shots/join-dark.webp';
import join from '../../../../docs/src/shots/join-light.webp';
import makeDark from '../../../../docs/src/shots/make-bot-dark.webp';
import make from '../../../../docs/src/shots/make-bot-light.webp';
import { api } from '../api.ts';
import { Page } from '../frame.tsx';
import { useData, useGo } from '../store.ts';

const OS: Record<Installer['id'], string> = { 'mac-arm64': 'macOS (chip Apple)', 'mac-x64': 'macOS (chip Intel)', windows: 'Windows' }, WIN = /Windows/.test(navigator.userAgent);
/** Chỉ hiện phần cần nhìn của ảnh. zoom: bề ngang ảnh so với khung. x, y: dời ảnh bao nhiêu phần của khung. */
const Shot = ({ light, dark, alt, zoom = 100, x = 0, y = 0 }: { light: string; dark: string; alt: string; zoom?: number; x?: number; y?: number }) =>
  <picture className="cshot" style={{ '--z': `${zoom}%`, '--x': `${-x}%`, '--y': `${-y}%` } as CSSProperties}><source media="(prefers-color-scheme:dark)" srcSet={dark} /><img src={light} alt={alt} /></picture>;
const Step = ({ n, title, children, pic }: { n: number; title: string; children: ReactNode; pic?: ReactNode }) => <li><i>{n}</i><div><h3>{title}</h3>{children}</div>{pic}</li>;

/** Trái: cách kết nối, từng bước. Phải: hai dòng member cần nhập. */
export function Connect() {
  const { team, project } = useData(), go = useGo(), [ok, set] = useState(false), [sure, ask] = useState(false), [apps, load] = useState<Installer[]>(), here = ['localhost', '127.0.0.1'].includes(new URL(team.address).hostname);
  useEffect(() => { void attempt(async () => load(await api<Installer[]>('GET', '/installers'))); }, []);
  const files = [...apps ?? []].sort((a, b) => +(b.id === 'windows' === WIN) - +(a.id === 'windows' === WIN));
  const copy = async () => { const text = [`Kết nối bot vào ${project.name}`, `Địa chỉ: ${team.address}`, `Mã đội: ${team.code}`, ...files.map(f => `Tải app cho ${OS[f.id]}: ${team.address}/download/${f.id}`)].join('\n'); try { await navigator.clipboard.writeText(text); set(true); setTimeout(() => set(false), 2500); } catch { toast('Trình duyệt không cho chép. Hãy bấm vào từng ô rồi tự chép.'); } };
  const renew = async () => { if (!sure) return ask(true); ask(false); await attempt(() => api('POST', '/team/code'), 'Đã đổi mã đội'); };
  return <Page cls="sc"><div className="cnn">
    <section><div className="chd"><button className="ib" type="button" aria-label="Quay lại" onClick={() => go('/team')}><Icon name="back" /></button></div><h2>Kết nối máy</h2><p className="lead">Làm một lần trên mỗi máy, khoảng vài phút.</p><ol>
      <Step n={1} title="Tải deskmate-client"><p>Mở file vừa tải{files[0]?.id === 'windows' ? ' rồi cài' : ', kéo app vào Applications'}. Máy cần có sẵn Git và Claude Code.</p>
        <div className="dl">{files.map((f, i) => <a key={f.id} className={`pill ${i ? '' : 'k'}`} href={`/download/${f.id}`} download><Icon name="down" />{OS[f.id]}</a>)}</div>
        {files[0] ? <p className="note">Bản {files[0].version}, {(files[0].size / 1e6).toFixed(0)} MB.{files[0].id !== 'windows' && ' macOS chặn lần mở đầu thì vào Cài đặt hệ thống, Quyền riêng tư & Bảo mật, bấm Vẫn mở.'}</p> : apps && <p className="note">Chưa có bộ cài. Chạy <code>pnpm build:desktop</code> trên máy chạy server.</p>}</Step>
      <Step n={2} title="Dán địa chỉ và mã đội" pic={<Shot light={join} dark={joinDark} zoom={112} x={6} y={68} alt="App hỏi địa chỉ web, mã đội và tên" />}><p>Bấm <b>Chép cả hai</b>, dán vào một ô bất kỳ trong app, rồi nhập tên của bạn.</p></Step>
      <Step n={3} title="Tạo bot" pic={<Shot light={make} dark={makeDark} y={50} alt="App tạo bot với hình dáng, màu, tên và phần phụ trách" />}><p>Chọn dáng, màu, tên và phần việc bot phụ trách.</p></Step>
      <Step n={4} title="Thêm bot vào dự án" pic={<Shot light={hire} dark={hireDark} zoom={175} x={37} y={33} alt="Mục Đội trên web, bấm Thêm cạnh bot đang chờ" />}><p>Quay lại web, mở <b>Đội</b> và bấm <b>Thêm</b> cạnh bot.</p></Step></ol></section>
    <aside className="card"><h2>Nhập vào app</h2><p className="lead">Mã này cũng dùng để đăng ký tài khoản web, nên chỉ đưa cho người trong đội.</p>
      <div className="fs g"><label>Địa chỉ<input className="inp m" readOnly value={team.address} onFocus={e => e.target.select()} /></label><label>Mã đội<input className="inp m" readOnly value={team.code} onFocus={e => e.target.select()} /></label></div>
      {sure ? <p className="note gap">Mã cũ sẽ hết tác dụng. Máy đã kết nối vẫn chạy bình thường.</p> : here && <p className="note gap">Địa chỉ này chỉ mở được trên chính máy chạy server.</p>}
      <footer><Txt onClick={renew}>{sure ? 'Bấm lần nữa để đổi' : 'Đổi mã'}</Txt><span className="note" /><Cta arrow={false} onClick={copy}>{ok ? 'Đã chép' : 'Chép cả hai'}</Cta></footer></aside></div></Page>;
}
