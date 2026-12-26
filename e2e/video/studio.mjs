// Quay video demo: web bên trái, app của member bên phải, phụ đề ở trên. Chạy với bot giả nên không tốn lượt Claude.
// Kịch bản nằm ở file riêng, ví dụ leader.mjs. Cần Chrome, ffmpeg, "pnpm build" và bridge đã build.
//   node e2e/video/leader.mjs              ra docs/NN-leader-demo.mp4, NN là số lớn nhất: video mới quay đứng cuối
//   SNAP=/tmp/x node e2e/video/leader.mjs   không quay, chỉ chụp vài màn ở nền sáng và tối để xem giao diện
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until, world } from '../lib.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), sleep = ms => new Promise(r => setTimeout(r, ms)), SNAP = process.env.SNAP, CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const W = [40, 180, 1360, 850], A = [1440, 180, 440, 850], IN = 3.2, OUTRO = 5, FPS = 30;
/* con trỏ chuột giả, vì khung hình của Chrome không có con trỏ */
const CURSOR = `(()=>{const go=()=>{if(!document.documentElement)return setTimeout(go,5);const c=document.createElement('div');c.innerHTML='<svg width="30" height="30" viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';c.style.cssText='position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transition:transform .55s cubic-bezier(.3,.7,.2,1);transform:translate(-60px,-60px);filter:drop-shadow(0 2px 4px #0005)';document.documentElement.append(c);
window.__to=(x,y)=>{c.style.transform='translate('+x+'px,'+y+'px)'};window.__hit=(x,y)=>{const r=document.createElement('div');r.style.cssText='position:fixed;z-index:2147483646;pointer-events:none;width:44px;height:44px;border-radius:50%;background:#3b82f655;left:'+(x-22)+'px;top:'+(y-22)+'px';document.documentElement.append(r);r.animate([{transform:'scale(.2)',opacity:1},{transform:'scale(1.3)',opacity:0}],{duration:450}).onfinish=()=>r.remove()}};go()})()`;
const FIND = `(s=>{if(s.startsWith('css:'))return document.querySelector(s.slice(4));const L=[...document.querySelectorAll('button,a,input,summary')].filter(b=>!b.disabled&&b.getClientRects().length);return L.find(b=>b.getAttribute('aria-label')===s||b.innerText?.trim()===s)??L.find(b=>[...b.querySelectorAll('b')].some(x=>x.innerText?.trim()===s))??L.find(b=>b.innerText?.includes(s))??null})`;

async function chrome(tmp, name, width, height) {
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(tmp, name)}`, `--window-size=${width},${height}`, '--no-first-run', '--no-default-browser-check', '--use-angle=metal', '--hide-scrollbars', '--lang=vi', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }); let log = ''; p.stderr.on('data', d => { log += d; });
  const port = (await until('Chrome', () => log.match(/ws:\/\/127\.0\.0\.1:(\d+)/)))[1], t = await until('tab', async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page')), ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0, frame = () => {};
  await new Promise(r => { ws.onopen = r; });
  /* trang đang tải lại thì Chrome có khi không trả lời nữa: phải báo lỗi, không được đứng im */
  const cdp = (method, params = {}) => new Promise((ok, no) => { const slow = setTimeout(() => no(new Error(`${method}: Chrome không trả lời sau 40 giây (${name})`)), 40000); wait.set(++n, x => (clearTimeout(slow), x.error) ? no(new Error(`${method}: ${x.error.message}`)) : ok(x.result)); ws.send(JSON.stringify({ id: n, method, params })); });
  ws.onmessage = m => { const x = JSON.parse(m.data); if (x.id) { wait.get(x.id)?.(x); wait.delete(x.id); } else if (x.method === 'Page.screencastFrame') { frame(x.params); void cdp('Page.screencastFrameAck', { sessionId: x.params.sessionId }); } };
  await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  return { p, cdp, onFrame: f => { frame = f; } };
}

/** Một trang Chrome có con trỏ giả, và các thao tác như người dùng. onFrame nhận từng khung hình khi đang quay. */
export async function openTab(tmp, name, [, , width, height], save) {
  const { p, cdp, onFrame } = await chrome(tmp, name, width, height); onFrame(save);
  const theme = value => cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
  await cdp('Page.enable'); await cdp('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }); await cdp('Emulation.setFocusEmulationEnabled', { enabled: true }); await theme('light'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: CURSOR });
  const js = async expression => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const see = (text, ms = 40000) => until(`"${text}" ở ${name}`, () => js(`!!document.body?.innerText.includes(${JSON.stringify(text)})`), ms), nap = ms => sleep(SNAP ? Math.min(ms, 400) : ms);
  const click = async (s, rest = 350) => { await until(`nút "${s}" ở ${name}`, () => js(`!!${FIND}(${JSON.stringify(s)})`), 40000); const at = () => js(`(e=>{e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return[r.x+Math.min(r.width/2,r.width-14),r.y+r.height/2]})(${FIND}(${JSON.stringify(s)}))`);
    /* trang còn đang chạy hiệu ứng hoặc danh sách vừa dài ra thì nút đã dời chỗ, nên xem lại trước khi bấm */
    let [x, y] = await at(); await js(`__to(${x},${y})`); await nap(650); for (let i = 0; i < 5; i++) { const [a, b] = await at(); if (Math.hypot(a - x, b - y) < 3) break; [x, y] = [a, b]; await js(`__to(${x},${y})`); await nap(450); }
    await js(`__hit(${x},${y})`); for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await nap(rest); };
  const type = async (sel, text) => { await click(sel, 200); for (const c of SNAP ? [text] : text) { await cdp('Input.insertText', { text: c }); await nap(42); } await nap(300); };
  const KEYS = { Enter: 13, ArrowRight: 39, ArrowDown: 40 }, key = async (k, rest = 500) => { for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: KEYS[k], ...(k === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) }); await nap(rest); };
  /* dán như người dùng dán, để đi qua đúng phần tự tách địa chỉ và mã */
  const paste = async (sel, text) => { await click(sel, 400); await js(`(e=>{const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(text)});e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})(document.activeElement)`); await nap(600); };
  const scroll = async (sel, top, rest = 900) => { await js(`document.querySelector(${JSON.stringify(sel)}).scrollTo({top:${top},behavior:'smooth'})`); await nap(rest); };
  /* chỉ chụp khi có SNAP: cùng một màn ở hai nền */
  const snap = async id => { if (!SNAP) return; mkdirSync(SNAP, { recursive: true }); for (const v of ['light', 'dark']) { await theme(v); await sleep(700); writeFileSync(join(SNAP, `${id}-${v}.png`), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); } await theme('light'); };
  return { p, cdp, js, see, click, type, key, paste, scroll, snap, to: u => cdp('Page.navigate', { url: u }).then(() => sleep(700)), start: () => cdp('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 }), stop: () => cdp('Page.stopScreencast') };
}

/** people: { key, name, bot }. repos: [link, nhánh]. plays: các bước của bot giả, tìm theo chữ có trong đề bài.
    fresh: bắt đầu từ server trống, app chưa kết nối. Khi đó chỉ có web, app, member và w, kịch bản tự đăng ký và tạo dự án. */
export async function studio({ out, port = 18860, project, repos = [], people, plays = [], intro, outro, fresh }) {
  const w = await world({ port }), tmp = mkdtempSync(join(tmpdir(), 'vo-video-')), kids = [];
  const end = c => { for (const k of kids) k.kill('SIGKILL'); w.close(); setTimeout(() => { try { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Chrome còn đang tắt */ } process.exit(c); }, 500); };
  for (const e of ['unhandledRejection', 'uncaughtException']) process.on(e, x => { console.error(x); end(1); });
  appendFileSync(join(w.home, '.gitconfig'), repos.map(([url], i) => `[url "file://${w.dir}/remote/${['du-an-a', 'giao-dien'][i]}.git"]\n\tinsteadOf = ${url}\n`).join(''));
  writeFileSync(join(w.dir, 'fake/plays.json'), JSON.stringify(plays));
  const srv = await w.server(), code = (await until('mã cài đặt', () => srv.log().match(/mã cài đặt: (\w+)/)))[1], login = { email: 'chu@example.test', password: 'mat-khau-thu-1' }, PATH = [join(ROOT, 'docs/src/bin'), process.execPath.replace(/\/node$/, ''), '/usr/bin', '/bin'].join(':');
  if (!fresh) await w.web('POST', '/register', { code, ...login }); const P = fresh ? '' : await w.project({ ...project, repos: repos.map(([url, branch]) => ({ url, branch })) }), member = {}, ids = {};
  await Promise.all(people.map(async ({ key, name, bot }, i) => {
    const api = port + 1 + i, ui = port + 11 + i, at = `http://127.0.0.1:${ui}`, dir = join(w.dir, 'ui-' + key), c = member[key] = await w.client(key, api, { PATH, BRIDGE_ORIGIN: at });
    if (!fresh) { await c.connect(name, bot); ids[key] = await w.hire(P, bot.name); await until('repo', async () => (await c.view()).projects[0]?.repos.length); for (const [url] of repos) await c.call('clone', { url, path: c.pick }); }
    await new Promise((ok, no) => spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', 'development', '--outDir', dir, '--logLevel', 'error'], { cwd: join(ROOT, 'apps/desktop-client'), env: { ...process.env, NODE_ENV: 'development', VITE_BRIDGE: `http://127.0.0.1:${api}` }, stdio: 'inherit' }).on('exit', c => c ? no(new Error('vite ' + c)) : ok()));
    createServer((q, r) => { const f = join(dir, q.url === '/' ? 'index.html' : new URL(q.url, at).pathname); try { r.setHeader('content-type', { html: 'text/html', js: 'text/javascript', css: 'text/css' }[f.split('.').at(-1)] ?? 'application/octet-stream'); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); } }).listen(ui, '127.0.0.1');
  }));

  const tabs = {}, steps = [];
  const tab = async (name, size) => {
    const frames = []; mkdirSync(join(tmp, 'f-' + name));
    const t = await openTab(tmp, name, size, x => { const f = join(tmp, 'f-' + name, `${frames.length}.jpg`); writeFileSync(f, Buffer.from(x.data, 'base64')); frames.push([x.metadata.timestamp, f]); });
    kids.push(t.p); return tabs[name] = { ...t, frames };
  };
  const web = await tab('web', W), app = {}, H = `${w.URL}/p/${P}`;
  for (const [i, { key, bot }] of people.entries()) { app[key] = await tab(key, A); await app[key].to(`http://127.0.0.1:${port + 11 + i}/`); await app[key].see(fresh ? 'Kết nối vào dự án' : bot.name); }
  await web.to(w.URL); if (fresh) await web.see('Nhập lại mật khẩu'); else { await web.js(`fetch('/api/auth/sign-in/email',{method:'POST',headers:{'content-type':'application/json'},body:${JSON.stringify(JSON.stringify(login))}}).then(r=>r.status)`); await web.to(H); await web.see(project.name); } await sleep(fresh ? 800 : 3000);

  /** active: khung đang được thao tác, web hoặc app. right: đang xem máy của ai. */
  const cap = (title, sub, active, right) => { steps.push({ t: Date.now() / 1000, title, sub, active, right }); console.log((steps.at(-1).t - steps[0].t).toFixed(1).padStart(6), title); };
  const task = async title => (await w.state()).tasks.find(t => t.title === title), is = (title, ...s) => until(`${title}: ${s}`, async () => s.includes((await task(title))?.status), 60000);
  return {
    w, P, H, ids, member, web, app, cap, task, is, until, nap: ms => sleep(SNAP ? 200 : ms),
    start: async () => { if (!SNAP) for (const t of Object.values(tabs)) await t.start(); await sleep(600); },
    finish: async () => {
      if (SNAP) return end(0);
      steps.push({ t: Date.now() / 1000 }); for (const t of Object.values(tabs)) await t.stop(); await sleep(300);
      await compose({ tmp, steps, tabs, people, intro, outro, out: join(ROOT, 'docs', out) }); end(0);
    },
  };
}

/** Tên video có số thứ tự theo thời gian quay. Quay lại một video thì nó thành mới nhất, nên lấy số mới và bỏ bản cũ. */
export function numbered(out) {
  const dir = dirname(out), name = basename(out).replace(/^\d+-/, ''), all = readdirSync(dir).flatMap(f => { const m = f.match(/^(\d+)-(.+\.mp4)$/); return m ? [{ f, n: +m[1], name: m[2] }] : []; });
  const top = Math.max(0, ...all.map(v => v.n)), same = all.filter(v => v.name === name), n = same.find(v => v.n === top)?.n ?? top + 1, to = `${String(n).padStart(2, '0')}-${name}`;
  return { out: join(dir, to), old: same.filter(v => v.f !== to).map(v => join(dir, v.f)) };
}

/** Bơm từng hình vào ffmpeg theo cùng một đồng hồ, 30 hình mỗi giây. */
export async function compose({ tmp, steps, tabs, people, intro, outro, out: want }) {
  const { out, old } = numbered(want);
  const S = steps.slice(0, -1), t0 = S[0].t, t1 = steps.at(-1).t, len = t1 - t0, total = IN + len + OUTRO, N = Math.round(total * FPS), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
  const hole = ([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#000"/>`, ring = ([x, y, w, h], on) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="none" stroke="${on ? '#3b82f6' : '#c9ced8'}" stroke-width="${on ? 5 : 1.5}"/>`;
  const css = `<style>*{margin:0;box-sizing:border-box}body{width:1920px;height:1080px;position:relative;font-family:-apple-system,"SF Pro Display",sans-serif;color:#14161a;overflow:hidden}svg{position:absolute;inset:0}h1{position:absolute;left:40px;top:28px;font-size:44px;font-weight:700;letter-spacing:-.02em}p{position:absolute;left:40px;top:88px;font-size:25px;color:#59606c}.l{position:absolute;top:142px;font-size:19px;font-weight:600;color:#59606c}.c{position:absolute;inset:0;background:#eef0f4;display:grid;place-content:center;text-align:center}.c h1,.c p{position:static}.c h1{font-size:76px;margin-bottom:22px}.c p{font-size:32px;line-height:1.5}</style>`;
  const shot = s => `${css}<svg width="1920" height="1080"><mask id="m"><rect width="1920" height="1080" fill="#fff"/>${hole(W)}${hole(A)}</mask><rect width="1920" height="1080" fill="#e9ecf1" mask="url(#m)"/>${ring(W, s.active === 'web')}${ring(A, s.active === 'app')}</svg><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p><span class="l" style="left:44px">${esc(s.web ?? 'Web của bạn')}</span><span class="l" style="left:1444px">Máy của ${esc(people.find(p => p.key === s.right).name)}</span>`;
  const card = ([a, b]) => `${css}<div class="c"><h1>${esc(a)}</h1><p>${esc(b)}</p></div>`, pages = [card(intro), ...S.map(shot), card(outro)], { p, cdp } = await chrome(tmp, 'caps', 1920, 1080), png = i => join(tmp, `cap${i}.png`);
  await cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); const { frameTree } = await cdp('Page.getFrameTree');
  for (const [i, html] of pages.entries()) { await cdp('Page.setDocumentContent', { frameId: frameTree.frame.id, html }); await sleep(120); writeFileSync(join(tmp, 'raw.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(tmp, 'raw.png'), '-pix_fmt', 'rgba', png(i)]); } p.kill();
  const marks = k => { const F = tabs[k].frames.filter(f => f[0] < t1).map(f => [f[0] - t0 + IN, f[1]]); F[0][0] = 0; return F; }, caps = pages.map((_, i) => [i === 0 ? 0 : i <= S.length ? S[i - 1].t - t0 + IN : IN + len, png(i)]);
  const feed = async (L, stream) => { let i = 0, last = -1, buf; for (let n = 0; n < N; n++) { while (L[i + 1] && L[i + 1][0] <= n / FPS) i++; if (i !== last) { buf = readFileSync(L[i][1]); last = i; } if (!stream.write(buf)) await new Promise(r => stream.once('drain', r)); } stream.end(); };
  const on = k => S.map((s, i) => [s, i]).filter(([s]) => s.right === k).map(([s, i]) => `between(t,${(i ? s.t - t0 + IN : 0).toFixed(3)},${((S[i + 1]?.t ?? t1 + OUTRO) - t0 + IN - .001).toFixed(3)})`).join('+'), keys = people.map(p => p.key).filter(k => on(k)), pipe = (n, codec) => ['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', codec, '-i', `pipe:${n}`];
  const lays = keys.map((k, i) => `[v${i}][${i + 1}:v]overlay=${A[0]}:${A[1]}:enable='${on(k)}'[v${i + 1}];`).join(''), all = ['web', ...keys];
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', ...all.flatMap((_, i) => pipe(i + 3, 'mjpeg')), ...pipe(all.length + 3, 'png'), '-filter_complex', `color=c=0xe9ecf1:s=1920x1080:r=${FPS}:d=${total.toFixed(2)}[b];[${all.length}:v]format=rgba[c];[b][0:v]overlay=${W[0]}:${W[1]}[v0];${lays}[v${keys.length}][c]overlay=0:0,fade=in:0:12,fade=out:st=${(total - .5).toFixed(2)}:d=0.5,format=yuv420p[v]`, '-map', '[v]', '-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', out], { stdio: ['ignore', 'inherit', 'inherit', ...Array(all.length + 1).fill('pipe')] });
  for (const s of ff.stdio.slice(3)) s.on('error', () => {}); void Promise.all([...all.map(marks), caps].map((L, i) => feed(L, ff.stdio[i + 3]))); const bad = await new Promise(r => ff.on('exit', r)); if (bad) throw new Error('ffmpeg ' + bad); for (const f of old) rmSync(f, { force: true }); console.log(`${out}, dài ${total.toFixed(0)} giây`);
}
