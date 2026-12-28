import { MIN_PASSWORD } from '@vo/shared';
import { attempt, Cta, Glass, Txt } from '@vo/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.ts';
import { Card, Plain } from '../frame.tsx';
import { signIn, useApp } from '../store.ts';

/** first: chưa có tài khoản nào, dùng mã cài đặt. Sau đó mọi người dùng mã đội. */
export function Register({ first }: { first?: boolean }) {
  const [f, set] = useState({ email: '', password: '', again: '', code: '' }), [err, bad] = useState(''), go = useNavigate(), given = useApp(s => s.code), on = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => { bad(''); set({ ...f, [k]: e.target.value }); }, required: true });
  const send = async () => {
    if (f.password !== f.again) return bad('Hai mật khẩu chưa giống nhau.');
    try { await api('POST', '/register', { email: f.email, password: f.password, code: first && given ? given : f.code }); } catch (e) { return bad((e as Error).message); }
    void go('/', { replace: true }); await attempt(signIn);
  };
  return <Plain><Card onSubmit={send}><Glass name="register" /><h2>Đăng ký</h2>
    <div className="fs g"><label>Email<input className="inp" type="email" {...on('email')} autoComplete="username" autoFocus /></label><label>Mật khẩu<input className="inp" type="password" {...on('password')} autoComplete="new-password" minLength={MIN_PASSWORD} placeholder={`Ít nhất ${MIN_PASSWORD} ký tự`} /></label><label>Nhập lại mật khẩu<input className="inp" type="password" {...on('again')} autoComplete="new-password" /></label>
      {!(first && given) && <><label>{first ? 'Mã cài đặt' : 'Mã đội'}<input className="inp m" {...on('code')} placeholder={first ? '' : 'Ví dụ 7K4M-9QXP'} autoComplete="off" spellCheck={false} /></label>
        <p className="note">{first ? 'Mã nằm trong cửa sổ đang chạy server, ở dòng "mã cài đặt". Không thấy thì tắt server rồi bật lại, mã mới sẽ hiện ra.' : 'Hỏi người đã có tài khoản. Mã nằm ở mục Đội, bấm Kết nối thêm máy.'}</p></>}</div>
    <p className="note er gap" role="alert">{err}</p>
    <footer><Txt onClick={() => { void go('/login'); void attempt(signIn); }}>Đăng nhập</Txt><span className="note" /><Cta type="submit">Đăng ký</Cta></footer></Card></Plain>;
}

export function Login({ first }: { first?: boolean }) {
  const [email, setE] = useState(''), [password, setP] = useState(''), [err, bad] = useState(''), go = useNavigate();
  const send = async () => { bad(''); try { await api('POST', '/auth/sign-in/email', { email, password }); } catch (e) { return bad((e as Error).message.startsWith('Chưa') ? 'Email hoặc mật khẩu chưa đúng.' : (e as Error).message); } await attempt(signIn); };
  if (first) return <Plain><div className="none"><Glass name="register" size={88} /><h2>Chưa có tài khoản nào</h2><p className="lead">Server này mới cài. Hãy đăng ký tài khoản đầu tiên.</p><Cta onClick={() => go('/register')}>Đăng ký</Cta></div></Plain>;
  return <Plain><Card onSubmit={send}><Glass name="login" /><h2>Đăng nhập</h2>
    <div className="fs g"><label>Email<input className="inp" type="email" value={email} onChange={e => setE(e.target.value)} autoComplete="username" autoFocus required /></label><label>Mật khẩu<input className="inp" type="password" value={password} onChange={e => setP(e.target.value)} autoComplete="current-password" required /></label></div>
    <p className="note er gap" role="alert">{err}</p>
    <footer><Txt onClick={() => go('/register')}>Đăng ký</Txt><span className="note" /><Cta type="submit">Đăng nhập</Cta></footer></Card></Plain>;
}
