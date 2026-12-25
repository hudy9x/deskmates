import { repoKey, repoPath, STATUS, type Task } from '@vo/shared';
import { attempt, BotFace, Chip, Cta, Icon, RepoIcon, Row } from '@vo/ui';
import { useState } from 'react';
import { call, pickFolder } from '../bridge.ts';
import { Back, Empty, Foot, Main, Win } from '../frame.tsx';
import { allRepos, go, useView } from '../store.ts';

export function Folders() {
  const v = useView(), [sure, ask] = useState(''), jobs = v.tasks.filter(t => v.jobs[t.id] && !v.jobs[t.id]!.tidied);
  /* repo đã bỏ khỏi dự án vẫn hiện khi còn worktree chưa dọn */
  const live = allRepos(v), keys = new Set(live.map(r => repoKey(r.url))), repos = [...live, ...jobs.map(t => t.repo).filter(r => !keys.has(repoKey(r.url)) && keys.add(repoKey(r.url)))];
  const change = (url: string) => attempt(async () => { const path = await pickFolder(`Chọn thư mục chứa ${repoPath(url)}`); if (path) await call('set_folder', { url, path }); });
  /* việc bị huỷ có thể còn code chưa đẩy lên, nên phải bấm hai lần */
  const tidy = (id: string, lost: boolean) => { if (lost && sure !== id) return ask(id); ask(''); void attempt(() => call('tidy', { id }), 'Đã dọn'); };
  const kid = (t: Task) => { const b = v.bots.find(x => x.id === t.botId), end = t.status === 'done' || t.status === 'cancelled'; return <div className="kid" key={t.id}><div className="row"><button type="button" onClick={() => go({ at: 'task', id: t.id, from: 'folders' })}>{b && <BotFace bot={b} size={40} />}<span><b>{t.title}</b>{`Nhánh ${v.jobs[t.id]!.branch}`}</span></button>{end ? <button className="pill s" type="button" onClick={() => tidy(t.id, t.status === 'cancelled')}>{sure === t.id ? 'Xoá luôn?' : 'Dọn'}</button> : <Chip tone={STATUS[t.status].tone}>{t.status === 'review' ? 'Chờ duyệt' : t.status === 'asking' ? 'Đang hỏi' : t.status === 'changes' ? 'Cần sửa' : t.status === 'stopped' ? 'Tạm dừng' : STATUS[t.status].label}</Chip>}</div></div>; };
  if (!repos.length) return <Main><Empty title={v.projects.length ? 'Dự án chưa có repo' : 'Bot chưa vào dự án'} lead={v.projects.length ? 'Chủ dự án thêm repo trên web thì repo hiện ở đây.' : 'Chủ dự án thêm bot của bạn trên web là xong.'} /></Main>;
  return <Main><h2>Thư mục</h2><div className="ls scroll">{repos.map(r => { const at = v.folders[r.url]; return <div key={r.url}>
    <Row icon={<u><RepoIcon url={r.url} /></u>} title={repoPath(r.url)} sub={at ? `${at}, nhánh ${r.branch}` : 'Chưa chọn thư mục'} end={<button className="pill s" type="button" onClick={() => at ? change(r.url) : go({ at: 'repo', url: r.url })}>{at ? 'Đổi' : 'Chọn'}</button>} />
    {jobs.filter(t => repoKey(t.repo.url) === repoKey(r.url)).map(kid)}</div>; })}</div>
    <p className="note">{sure ? 'Việc này đã huỷ. Code chưa đẩy lên repo sẽ mất.' : jobs.length ? 'Bot chỉ sửa trong worktree, không đụng tới code gốc.' : 'Khi bạn nhận việc, app tự tạo một worktree riêng.'}</p>
    <button className="more" type="button" onClick={() => go({ at: 'files' })}>File riêng trên máy<Icon name="next" /></button></Main>;
}

export function FilesPage() {
  const v = useView(), [f, set] = useState(v.copyFiles.join(', ')), back = { at: 'folders' } as const;
  return <Win head={<Back to={back} title="File riêng trên máy" />}><p className="over">App chép những file này sang worktree của mỗi việc.</p>
    <div className="fs"><label>Tên file<input className="inp m" value={f} onChange={e => set(e.target.value)} spellCheck={false} autoComplete="off" placeholder=".env" /></label></div><p className="note">Nhiều file thì cách nhau bằng dấu phẩy. File và giá trị trong đó không gửi lên web.</p>
    <Foot><Cta arrow={false} onClick={async () => { if (await attempt(() => call('set_copy_files', { files: f.split(',').map(x => x.trim()).filter(Boolean) }), 'Đã lưu')) go(back); }}>Lưu</Cta></Foot></Win>;
}
