// pnpm test:real: giao một việc nhỏ cho Claude Code thật, trong một repo tạm. Tốn một chút lượt dùng Claude của người chạy.
// WAIT=350 để câu hỏi đầu tiên nằm chờ 350 giây, như khi member đi vắng.
// AUTO=1 để thử dự án đã bật tự làm: bot tự nhận việc và Claude Code tự xét lệnh.
// Mọi lệnh bot xin chạy được in ra; script chỉ cho phép đúng lệnh kiểm thử đã giao.
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { until, world } from './lib.mjs';

const w = await world({ port: 18820 }), t0 = Date.now();
let wait = Number(process.env.WAIT ?? 0) * 1000;
try {
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1];
  await w.web('POST', '/register', { code, email: 'chu@example.test', password: 'mat-khau-thu-1' });
  const P = await w.project({ name: 'Thử thật', description: 'Bộ hàm tiếng Việt nhỏ, viết bằng JavaScript thuần.', workflow: '1. Đọc README trước.\n2. Tên file viết thường.\n3. Tóm tắt cuối cùng bắt đầu bằng chữ KẾT QUẢ.', repos: [{ url: 'https://github.com/nhom-a/du-an-a', branch: 'main' }] });
  /* Claude cần đăng nhập thật trong HOME thật; Git vẫn dùng cấu hình tạm nên không đụng tới repo nào của máy */
  const c = await w.client('that', 18821, { HOME: homedir(), USER: process.env.USER, PATH: process.env.PATH, GIT_CONFIG_GLOBAL: join(w.home, '.gitconfig') });
  await c.connect('Tuấn', { name: 'Bot Tuấn', role: 'Backend', shape: 'drop', color: '#A794D6' }); const bot = await w.hire(P, 'Bot Tuấn'); await until('thấy repo', async () => (await c.view()).projects[0]?.repos.length);
  await c.call('clone', { url: 'https://github.com/nhom-a/du-an-a', path: c.pick });
  const { id } = await w.web('POST', '/tasks', { projectId: P, title: 'Hàm chào', body: 'Tạo file greet.mjs export hàm greet(name) trả về `Xin chào, ${name}!`, và greet.test.mjs kiểm tra hàm đó bằng node:test. Chạy đúng một lệnh `node --test` để kiểm tra. Chỉ làm vậy thôi.', botId: bot });
  /* bật tự làm sau khi việc đã tới, để thấy bot tự nhận */
  await until('việc tới', () => c.task(id)); const AUTO = !!process.env.AUTO, begin = async () => { if (AUTO) { await c.call('set_auto', { project: P, on: true }); await until('bot tự nhận', async () => (await c.view()).jobs[id]?.running); } else await c.call('start', { id }); }; await begin();
  const run = async () => { let s; await until('xong', async () => { const v = await c.view(); for (const a of v.asks) { if (wait) { await new Promise(r => setTimeout(r, wait)); wait = 0; } const yes = /^node --test( \S+\.mjs)?$/.test(a.text.trim()); console.log(yes ? '  cho phép:' : '  từ chối:', a.tool, a.text); await c.call('answer', { id: a.id, yes }); } s = v.tasks.find(t => t.id === id); return !['working', 'asking'].includes(s.status) && !v.jobs[id]?.running; }, 240000 + wait); return s; };
  const show = async () => { const d = await w.web('GET', `/tasks/${id}`); for (const e of d.events) console.log('  ', JSON.stringify(e).slice(0, 220)); return d; };
  let s = await run(), d = await show(); console.log(`lần 1: ${s.status}, ${((Date.now() - t0) / 1000).toFixed(0)}s`); assert.equal(s.status, 'review'); assert.match(s.summary ?? (await w.state()).tasks[0].summary, /KẾT QUẢ/i); assert.match(d.diff, /greet\.mjs/); assert.match(d.diff, /Xin chào/);
  await w.web('POST', `/tasks/${id}/changes`, { note: 'Nếu name rỗng thì trả về "Xin chào bạn!". Thêm một test cho trường hợp đó.' }); await until('yêu cầu sửa', async () => (await c.task(id)).status === 'changes' || AUTO); if (!AUTO) await begin(); else await until('bot tự sửa', async () => (await c.view()).jobs[id]?.running);
  s = await run(); d = await show(); console.log(`lần 2: ${s.status}, ${((Date.now() - t0) / 1000).toFixed(0)}s`); assert.equal(s.status, 'review'); assert.match(d.diff, /Xin chào bạn/);
  if (AUTO) { const v = await c.view(); assert.equal(v.unchecked, false, 'Claude Code không tự xét lệnh được'); assert.ok(!d.events.some(e => e.kind === 'ask'), 'bot vẫn hỏi quyền'); }
  console.log(d.diff); console.log(w.git(w.dir, '--git-dir=remote/du-an-a.git', 'log', '--all', '--format=%h %an %s'));
} finally { w.close(); }
