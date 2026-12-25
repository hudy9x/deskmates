// Chụp ảnh cho trang hướng dẫn: đi trọn luồng thật trong thư mục tạm, với bot giả.   node docs/src/shots.mjs
// Cần chạy "pnpm build" và build bridge trước, như pnpm demo.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until, world } from '../../e2e/lib.mjs';

const at = p => fileURLToPath(new URL(p, import.meta.url)), KEEP = at('shots'), OUT = KEEP + '.new', sleep = ms => new Promise(r => setTimeout(r, ms));
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
/* cổng 8787 để địa chỉ trong ảnh giống khi chạy thật */
const free = await new Promise(r => { const s = createServer().once('error', () => r(false)).listen(8787, () => s.close(() => r(true))); }), w = await world({ port: free ? 8787 : 18840 }), kids = [], tmp = mkdtempSync(join(tmpdir(), 'vo-chrome-')), APP = 'http://127.0.0.1:5186/';
const end = c => { for (const k of kids) k.kill(); w.close(); setTimeout(() => { try { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Chrome còn đang tắt */ } process.exit(c); }, 500); };
process.on('unhandledRejection', e => { console.error(e); end(1); }); process.on('uncaughtException', e => { console.error(e); end(1); });

const plays = [
  { title: 'Viết API đăng nhập', steps: ['do: say Tôi sẽ thêm **một** đường dẫn `POST /auth/login` và viết test cho nó.', "do: write api/login.ts export const login = (email: string) => ({ ok: !!email });", "do: write api/login.test.ts test('có email', () => expect(login('a@b.vn').ok).toBe(true));", 'do: run npm test'],
    result: 'Đã có API đăng nhập bằng email.\n\n**Đã làm**\n- Thêm `POST /auth/login`, sai mật khẩu thì trả 401.\n- Viết 4 test, tất cả đều đạt.\n\n**Còn mở:** chưa khoá tài khoản khi nhập sai nhiều lần.' },
  { title: 'Làm trang đăng nhập', steps: ['do: say Tôi dựng form trước, rồi nối vào API.', 'do: write web/dang-nhap.tsx export const DangNhap = () => <form><input name="email" /><button>Vào</button></form>;', 'do: sleep 600000'], result: '' },
  { title: 'Khách đặt được hoa trên web', steps: ['do: plan ' + JSON.stringify([
    { title: 'API đơn hàng', description: 'Tạo đơn, xem đơn và đổi trạng thái đơn. Chưa làm thanh toán.\n\nKiểm tra: có test cho từng đường dẫn.', teammate: 'Bot Tuấn', repository: 'nhom-a/du-an-a', after: [] },
    { title: 'Trang đặt hàng', description: 'Form tên, địa chỉ và ngày giao, gửi vào API đơn hàng.', teammate: 'Bot Hưng', repository: 'nhom-a/giao-dien', after: [1] },
    { title: 'Trang xem lại đơn', description: 'Khách mở link trong email để xem đơn đang ở đâu.', teammate: 'Bot Hưng', repository: 'nhom-a/giao-dien', after: [1] }])], result: 'API đi trước vì cả hai trang đều cần. Sau đó hai trang làm nối nhau trên cùng một bot.' },
  { title: 'Báo lỗi khi đăng nhập sai', steps: ['do: ask Bot Tuấn | Sai mật khẩu thì `POST /auth/login` trả về mã lỗi nào, và có kèm số lần còn được thử không?'], result: '' }];
writeFileSync(join(w.dir, 'fake/plays.json'), JSON.stringify(plays));

await w.server();
const PATH = [at('bin'), process.execPath.replace(/\/node$/, ''), '/usr/bin', '/bin'].join(':'), tuan = await w.client('tuan', 18841, { PATH, BRIDGE_ORIGIN: APP.slice(0, -1) }), hung = await w.client('hung', 18842, { PATH });
/* giao diện app: build bản phát triển ra thư mục tạm, để không đụng tới pnpm dev:desktop đang chạy */
const ui = join(w.dir, 'ui'), TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', 'development', '--outDir', ui, '--logLevel', 'error'], { cwd: at('../../apps/desktop-client'), env: { ...process.env, NODE_ENV: 'development', VITE_BRIDGE: 'http://127.0.0.1:18841' }, stdio: 'inherit' });
createServer((q, r) => { const f = join(ui, q.url === '/' ? 'index.html' : new URL(q.url, APP).pathname); try { r.setHeader('content-type', TYPES[f.split('.').at(-1)] ?? 'application/octet-stream'); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); } }).listen(5186, '127.0.0.1');

/* Chrome riêng, hồ sơ tạm, không đụng tới Chrome đang dùng */
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${tmp}`, '--no-first-run', '--no-default-browser-check', '--use-angle=metal', '--hide-scrollbars', '--lang=vi', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }); kids.push(chrome);
let log = ''; chrome.stderr.on('data', d => { log += d; });
const port = (await until('Chrome', () => log.match(/ws:\/\/127\.0\.0\.1:(\d+)/)))[1];
async function tab(url, width, height) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0;
  await new Promise(r => { ws.onopen = r; }); ws.onmessage = m => { const x = JSON.parse(m.data); if (x.id) { wait.get(x.id)(x); wait.delete(x.id); } };
  const cdp = (method, params = {}) => new Promise((ok, no) => { wait.set(++n, x => x.error ? no(new Error(method + ': ' + x.error.message)) : ok(x.result)); ws.send(JSON.stringify({ id: n, method, params })); });
  const size = (width, height) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false }); await size(width, height); await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  const js = async expression => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const see = text => until(`"${text}" ở ${url}`, () => js(`!!document.body?.innerText.includes(${JSON.stringify(text)})`));
  /* tìm nút theo chữ hoặc nhãn, đúng như người dùng thấy */
  const FIND = `s=>[...document.querySelectorAll('button,a')].filter(b=>!b.disabled&&b.offsetParent).find(b=>b.getAttribute('aria-label')===s||b.innerText.trim()===s)??[...document.querySelectorAll('button')].find(b=>!b.disabled&&b.innerText.includes(s))`;
  const click = async s => { await until(`nút "${s}"`, () => js(`!!(${FIND})(${JSON.stringify(s)})`)); await js(`(${FIND})(${JSON.stringify(s)}).click()`); await sleep(250); };
  const type = async (sel, text) => { await until(sel, () => js(`!!document.querySelector(${JSON.stringify(sel)})`)); await js(`(e=>{e.focus();e.select?.()})(document.querySelector(${JSON.stringify(sel)}))`); await cdp('Input.insertText', { text }); };
  const shot = async (name, { blur = true, wait: ms = 500 } = {}) => {
    if (blur) await js('document.activeElement?.blur()');
    for (const theme of ['light', 'dark']) { await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] }); await sleep(ms); const { data } = await cdp('Page.captureScreenshot', { format: 'webp', quality: 82 }); writeFileSync(join(OUT, `${name}-${theme}.webp`), Buffer.from(data, 'base64')); }
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }); console.log('✓', name);
  };
  return { js, see, size, click, type, shot, to: u => cdp('Page.navigate', { url: u }).then(() => sleep(600)) };
}

const web = await tab(w.URL, 860, 600), wide = () => web.size(1120, 700), small = () => web.size(860, 600), app = await tab(APP, 420, 640);
/* 1. cài đặt lần đầu */
await web.see('Nhập lại mật khẩu'); await web.type('input[type=email]', 'lan@cong-ty.vn'); await web.type('input[autocomplete=new-password]', 'mat-khau-cua-lan'); await web.type('label:nth-of-type(3) input', 'mat-khau-cua-lan'); await web.shot('register');
await web.click('Đăng ký'); await web.see('Nhấn Enter để tiếp tục'); await wide(); await web.type('input.nmx', 'Trang bán hoa'); await web.click('Nhấn Enter để tiếp tục'); await web.see('Chọn văn phòng'); await web.shot('new-project', { wait: 1800 });
await web.click('Tạo dự án'); await until('vào dự án', () => web.js(`location.pathname.startsWith('/p/')`)); const P = w.URL + await web.js('location.pathname');
await small(); await web.to(P + '/settings?tab=repo'); await web.type('.rp:not(.hd) input', 'https://github.com/nhom-a/du-an-a'); await web.click('Thêm repo'); await web.type('.rps>div:nth-of-type(3) input', 'https://github.com/nhom-a/giao-dien'); await web.type('.rps>div:nth-of-type(3) .br input', 'dev'); await web.shot('repo'); await web.click('Lưu'); await web.see('Đã lưu');
await web.to(P + '/team/connect'); await web.see('Mã đội'); await wide(); await web.shot('connect', { wait: 900 }); await small();
/* web chỉ gửi cookie trong trình duyệt, nên script đăng nhập riêng để đọc mã đội */
await w.web('POST', '/auth/sign-in/email', { email: 'lan@cong-ty.vn', password: 'mat-khau-cua-lan' }); const { address, code: team } = (await w.state()).team;
/* 2. máy của member */
await app.see('Kết nối vào dự án'); await app.type('[aria-label="Địa chỉ web"]', address); await app.type('[aria-label="Mã đội"]', team); await app.type('[aria-label="Tên bạn"]', 'Tuấn'); await app.shot('join');
await app.click('Kết nối'); await app.see('Tạo bot của bạn'); await app.type('[aria-label="Phụ trách"]', 'Backend'); await app.shot('make-bot', { wait: 900 }); await app.click('Tạo bot'); await app.see('Chờ chủ dự án thêm vào');
await hung.connect('Hưng', { name: 'Bot Hưng', role: 'Frontend', shape: 'leaf', color: '#E9A453' });
await web.to(P + '/team'); await web.see('Bot Hưng'); await web.shot('hire', { wait: 900 }); await web.click('Thêm Bot Tuấn'); await web.click('Thêm Bot Hưng');
/* các ảnh sau cần thấy bước bấm nhận việc và xin quyền, nên chọn tự bấm */
await app.see('Để bot tự làm ở'); await app.shot('auto', { wait: 900 }); await app.click('Tôi tự bấm từng việc');
/* 3. một việc trọn vẹn */
await wide(); await web.to(P); await web.see('Trang bán hoa'); await sleep(2500); await web.type('.ask input', 'Viết API đăng nhập'); await web.shot('give', { blur: false, wait: 900 });
await web.click('Giao việc'); await app.see('Việc mới: Viết API đăng nhập'); await app.shot('new-job', { wait: 900 }); await app.click('Việc mới'); await app.see('Nhận việc'); await app.shot('accept', { wait: 900 });
await app.click('Nhận việc'); await app.see('Code nằm ở đâu?'); await app.shot('folder'); await app.click('Chưa có code?'); await app.see('Bot đang chờ bạn'); await app.click('Trả lời'); await app.see('Cho chạy lệnh này?'); await app.shot('ask', { wait: 900 });
await app.click('Cho phép'); await app.see('Chờ chủ dự án duyệt'); await app.shot('log', { wait: 900 });
/* bot thứ hai đang làm, để văn phòng có hai cửa sổ */
await until('thấy repo', async () => (await hung.view()).projects[0]?.repos.length); const st = await w.state(), P1 = st.projects[0], front = P1.repos.find(r => /giao-dien/.test(r.url)).url; await hung.call('clone', { url: front, path: hung.pick });
const j = await w.web('POST', '/tasks', { projectId: P1.id, title: 'Làm trang đăng nhập', body: 'Nối vào API mà Bot Tuấn vừa viết.', botId: st.bots.find(b => b.name === 'Bot Hưng').id, repo: front }); await until('việc tới', () => hung.task(j.id)); await hung.call('start', { id: j.id });
await w.web('POST', '/tasks', { projectId: P1.id, title: 'Khoá tài khoản sau 5 lần sai', body: '', botId: st.bots.find(b => b.name === 'Bot Tuấn').id, repo: P1.repos[0].url });
await web.to(P); await sleep(2500); const names = await web.js(`[...document.querySelectorAll('.stage button,.stage [role=button]')].map(b=>b.getAttribute('aria-label')||b.innerText).filter(Boolean)`); console.log(names);
await web.click('Bot Hưng'); await sleep(400); await web.shot('office', { wait: 1200 });
await web.to(P + '/tasks'); await web.see('Chờ bạn duyệt'); await web.shot('board', { wait: 900 });
await small(); await web.click('Viết API đăng nhập'); await web.see('Đã có API đăng nhập'); await web.shot('review'); await web.click('Code thay đổi'); await web.see('login.ts'); await web.click('Yêu cầu sửa'); await web.type('.fx textarea', 'Sai mật khẩu thì báo rõ còn mấy lần thử.'); await web.shot('fix', { blur: false }); await web.click('Thôi'); await web.click('Duyệt'); await web.see('Đã duyệt');
/* 4. phần còn lại của app */
await app.click('Quay lại'); await app.click('Thư mục'); await app.see('Dọn'); await app.shot('folders', { wait: 900 }); await app.click('Quyền'); await app.see('Bot tự làm ở dự án'); await app.shot('rules'); await app.click('Khi nào bot phải hỏi bạn'); await app.see('Chạy lệnh'); await app.shot('limits'); await app.click('Quay lại');
for (const [name, about] of [['viet-api', 'Cách viết API của đội: chia trang, mã lỗi, câu báo cho người dùng.'], ['viet-test', 'Viết test cho trường hợp dễ hỏng trước.'], ['dung-giao-dien', 'Cách dựng màn hình: khoảng cách, màu, trạng thái trống và lỗi.']]) { const d = join(w.home, '.claude/skills', name); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'SKILL.md'), `---\ndescription: ${about}\n---\n`); }
await app.click('Bot'); await app.click('Sửa Bot Tuấn'); await app.click('Chọn kỹ năng'); await app.click('viet-api'); await app.click('viet-test'); await until('chọn kỹ năng', async () => (await tuan.view()).bots[0].skills.length === 2); await app.shot('skills'); await app.click('Quay lại'); await app.click('Quay lại');
/* 5. hai bot phối hợp */
const botId = n => st.bots.find(b => b.name === n).id, give = (title, bot, repo, more) => w.web('POST', '/tasks', { projectId: P1.id, title, body: '', botId: botId(bot), repo, ...more }).then(t => t.id);
await web.size(860, 800); await web.to(P + '/tasks/new'); await web.click('Cả đội'); await web.type('main input,form input', 'Khách đặt được hoa trên web'); await web.shot('goal', { wait: 900 }); await small();
const g = await give('Khách đặt được hoa trên web', 'Bot Tuấn', P1.repos[0].url, { kind: 'plan' }); await until('mục tiêu tới', () => tuan.task(g)); await tuan.call('start', { id: g });
await web.to(`${P}/tasks/${g}`); await web.see('Duyệt và giao việc'); await web.shot('plan', { wait: 900 });
await hung.call('stop', { id: j.id }); const q = await give('Báo lỗi khi đăng nhập sai', 'Bot Hưng', front); await until('việc tới', () => hung.task(q)); await hung.call('start', { id: q });
await app.click('Bot'); await app.click('Bot Hưng hỏi Bot Tuấn'); await app.see('Tôi tự trả lời'); await app.shot('mate', { wait: 900 });
await small(); await web.to(P + '/team/' + botId('Bot Tuấn')); await web.see('Làm trưởng nhóm'); await web.shot('leader', { wait: 900 });
await w.project({ name: 'App giao hoa', template: 'garden' }); await wide(); await web.to(P); await sleep(2500); await web.click('Đổi dự án, đang mở Trang bán hoa'); await web.shot('switch', { wait: 900 });
/* chụp đủ rồi mới thay ảnh cũ */
rmSync(KEEP, { recursive: true, force: true }); renameSync(OUT, KEEP); end(0);
