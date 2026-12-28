import { parseRepo, repoPath } from '@vo/shared';
import { attempt, BotFull, Cta, HOST, Icon, Tile, Txt } from '@vo/ui';
import { type ChangeEvent, type ClipboardEvent, type ReactNode, useEffect, useState } from 'react';
import { call, pickFolder } from '../bridge.ts';
import { BotForm } from '../bots/BotForm.tsx';
import { Foot, Win } from '../frame.tsx';
import { OS, useView } from '../store.ts';

const Steps = ({ n }: { n: number }) => <ol className="dots" aria-label={`Bước ${n + 1} trong 2`}>{[0, 1].map(i => <li key={i} className={i < n ? 'past' : i === n ? 'cur' : ''} />)}</ol>;
const Step = ({ n, children }: { n: number; children: ReactNode }) => <Win center head={<Steps n={n} />}>{children}</Win>;

/** Hai bước lần đầu: kết nối, tạo bot. Ở giữa app tự kiểm tra máy, chỉ dừng lại khi còn thiếu gì. Thư mục code thì hỏi khi có việc. */
export function Setup({ ready, onReady }: { ready: boolean; onReady: () => void }) {
  const v = useView();
  if (!v.linked) return <Join />;
  if (!ready) return <Check onNext={onReady} />;
  return <Step n={1}><h2>Tạo bot của bạn</h2><BotForm action="Tạo bot" initial={{ name: `Bot ${v.member?.name ?? ''}`.trim(), role: '', shape: 'drop', color: '#A794D6' }} onSave={bot => attempt(() => call('save_bot', { bot }), 'Đã tạo bot')} /></Step>;
}

/** App và web không hiểu nhau. Cập nhật xong mở lại là chạy tiếp, không phải kết nối lại. */
export const Outdated = () => <Win center head={null}><Tile name="warn" tone="w" /><h2>Cần cập nhật app</h2><p className="lead">App này và web khác phiên bản. Hãy cài bản deskmate-client mới nhất rồi mở lại. Không cần kết nối lại từ đầu.</p><Foot>{null}</Foot></Win>;

/** Chủ dự án chép địa chỉ và mã trong một tin nhắn. Dán cả tin vào ô nào cũng được. */
const split = (t: string) => { const server = t.match(/https?:\/\/[^\s/]+/)?.[0], code = t.match(/(?:^|[\s:])([2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4})(?=\s|$)/i)?.[1]; return server && code ? { server, code } : null; };
function Join() {
  const v = useView(), [f, set] = useState({ server: '', code: '', name: v.member?.name ?? '' }), [err, bad] = useState(''), [busy, wait] = useState(false);
  const on = (k: keyof typeof f) => ({ value: f[k], spellCheck: false, autoComplete: 'off', onChange: (e: ChangeEvent<HTMLInputElement>) => { set({ ...f, [k]: e.target.value }); bad(''); }, onPaste: (e: ClipboardEvent) => { const got = split(e.clipboardData.getData('text')); if (got) { e.preventDefault(); set({ ...f, ...got }); bad(''); } } });
  return <Step n={0}><BotFull bot={HOST} h={130} className="hero" /><h2>Kết nối vào dự án</h2><p className="lead">Hỏi chủ dự án địa chỉ và mã đội.</p>
    <form className="full jn" onSubmit={async e => { e.preventDefault(); bad(''); wait(true); try { await call('join', f); } catch (x) { bad((x as Error).message); } wait(false); }}>
      <input className="inp" {...on('server')} placeholder="Địa chỉ web" aria-label="Địa chỉ web" autoFocus /><div className="two"><input className="inp" {...on('code')} placeholder="Mã đội" aria-label="Mã đội" /><input className="inp" {...on('name')} maxLength={40} placeholder="Tên bạn" aria-label="Tên bạn" /></div>
      <p className="er" role="alert">{err || v.notice || ''}</p><Foot><Cta type="submit" disabled={busy || !f.server.trim() || !f.code.trim() || !f.name.trim()}>Kết nối</Cta></Foot>
    </form></Step>;
}

type Got = { git: boolean; claude: boolean; recent: boolean; loggedIn: boolean };
function Check({ onNext }: { onNext: () => void }) {
  const v = useView(), [g, set] = useState<Got | null>(null), look = () => call<Got>('check').then(set);
  /* tự kiểm tra lại, để cài hoặc đăng nhập xong là màn hình đổi ngay */
  useEffect(() => { let on = true, t = 0; const tick = async () => { await look().catch(() => {}); if (on) t = window.setTimeout(tick, 3000); }; void tick(); return () => { on = false; clearTimeout(t); }; }, []);
  const list: [boolean, string][] = g ? [[true, 'Đã kết nối với web'], [g.git, g.git ? 'Đã có Git' : 'Chưa có Git'], !g.claude ? [false, 'Chưa cài Claude Code'] : !g.recent ? [false, 'Claude Code cần cập nhật'] : [g.loggedIn, g.loggedIn ? 'Claude Code đã đăng nhập' : 'Chưa đăng nhập Claude Code']] : [];
  const ok = !!g && g.git && g.claude && g.recent && g.loggedIn, help = !g ? '' : !g.git ? 'Cài Git tại git-scm.com, rồi quay lại đây.' : !g.claude ? 'Cài Claude Code tại claude.com/claude-code, rồi quay lại đây.' : !g.recent ? `Mở ${OS === 'mac' ? 'Terminal' : 'PowerShell'}, gõ: claude update` : !g.loggedIn ? 'Trang đăng nhập của Anthropic mở trong trình duyệt. App không thấy mật khẩu của bạn.' : '';
  /* đủ hết thì đi tiếp luôn, member không phải bấm gì */
  useEffect(() => { if (ok) onNext(); }, [ok]);
  return <Step n={0}><BotFull bot={{ shape: 'drop', color: '#A794D6' }} h={170} className="hero" /><h2>{g && !ok ? 'Còn thiếu một thứ' : 'Đang kiểm tra máy'}</h2>
    <ul className="tk">{list.map(([y, t]) => <li key={t} className={y ? '' : 'no'}><i><Icon name={y ? 'check' : 'warn'} /></i>{t}</li>)}</ul>{help && <p className="note help">{help}</p>}
    <Foot>{g && g.claude && g.recent && !g.loggedIn ? <Cta disabled={v.login} onClick={() => attempt(async () => { await call('login'); await look(); })}>{v.login ? 'Chờ bạn đăng nhập trong trình duyệt' : 'Đăng nhập Claude'}</Cta> : null}</Foot></Step>;
}

/** Cho app biết code của một repo nằm ở đâu trên máy, hoặc tải về nếu chưa có. */
export function Folder({ url, head, onDone }: { url: string; head: ReactNode; onDone?: () => unknown }) {
  const [bad, set] = useState<{ kind: 'wrong' | 'lock'; path: string; why: string } | null>(null), [busy, wait] = useState(''), r = parseRepo(url), get = `Tải về từ ${'error' in r ? 'Git' : r.host}`;
  const run = async (cmd: 'set_folder' | 'clone', ask: string, say: string) => {
    const path = await pickFolder(ask); if (!path) return; wait(say);
    try { await call(cmd, { url, path }); await onDone?.(); } catch (e) { const m = (e as Error).message; set({ kind: m.startsWith('LOCK:') ? 'lock' : 'wrong', path, why: m.replace('LOCK:', '') }); } wait('');
  };
  const pick = () => run('set_folder', `Chọn thư mục chứa ${repoPath(url)}`, 'Đang kiểm tra'), clone = () => run('clone', 'Chọn nơi đặt code', 'Đang tải code về'), W = (body: ReactNode) => <Win center head={head}>{body}</Win>;
  if (busy) return W(<><Tile name="folder" /><h2>{busy}</h2><p className="lead">Repo lớn có thể mất vài phút.</p><div className="typing"><i /><i /><i /></div><Foot>{null}</Foot></>);
  if (bad?.kind === 'lock') return W(<><Tile name="shield" tone="w" /><h2>Chưa tải được repo</h2><p className="lead">Kiểm tra mạng, hoặc nhờ chủ dự án thêm tài khoản Git của bạn.</p><code className="pth">{bad.why}</code><Foot><Cta onClick={clone}>Thử lại</Cta><Txt onClick={pick}>Chọn thư mục có sẵn</Txt></Foot></>);
  if (bad) return W(<><Tile name="warn" tone="w" /><h2>Chưa đúng thư mục</h2><p className="lead">{bad.why}</p><code className="pth">{bad.path}</code><Foot><Cta onClick={pick}>Chọn lại</Cta><Txt onClick={clone}>{get}</Txt></Foot></>);
  return W(<><Tile name="folder" /><h2>Code nằm ở đâu?</h2><p className="lead">Chọn thư mục đang chứa repo này trên máy.</p><code className="pth">{'error' in r ? url : r.full}</code><Foot><Cta onClick={pick}>Chọn thư mục</Cta><Txt onClick={clone}>Chưa có code? {get}</Txt></Foot></>);
}
