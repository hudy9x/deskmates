// Vẽ bộ icon kính. Chạy: node design/glass-icons/make.mjs, rồi mở preview.html.
// Kiểu đã chọn (USED) được chép vào packages/ui/src/glass, app dùng bản ở đó.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const here = new URL('./', import.meta.url);

/* ---------- hình cơ bản ---------- */
const rr = (x, y, w, h, r, turn = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${turn ? ` transform="rotate(${turn} ${x + w / 2} ${y + h / 2})"` : ''}/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const path = d => `<path d="${d}"/>`;
/** Đa giác bo góc. */
const poly = (pts, r) => path(pts.map(([x, y], i) => {
  const to = ([a, b]) => { const l = Math.hypot(a - x, b - y), k = Math.min(r, l / 2) / l; return `${(x + (a - x) * k).toFixed(2)} ${(y + (b - y) * k).toFixed(2)}`; };
  return `${i ? 'L' : 'M'}${to(pts.at(i - 1))}Q${x} ${y} ${to(pts[(i + 1) % pts.length])}`;
}).join('') + 'Z');

/* ---------- màu: [đậm, sáng, kính] ---------- */
const HUE = { green: ['#0E9F5B', '#3FD98A', '#84DEB0'], blue: ['#0063E3', '#3AABFD', '#8AC3FF'], violet: ['#6A3DF0', '#A98BFF', '#BBA6FF'], orange: ['#F26A0A', '#FFAB4A', '#FFBE7D'], pink: ['#EE2C74', '#FF86AF', '#FF9DBE'] };

/* ---------- từng icon: back là khối đậm, glass là tấm kính (đúng một hình), top là chi tiết trắng ---------- */
const ICONS = {
  'register-a': { hue: 'green', back: dot(40, 27, 16) + path('M11 72c0-16 12-26 29-26s29 10 29 26c0 5-4 9-9 9H20c-5 0-9-4-9-9Z'), glass: rr(42, 40, 44, 44, 16), top: rr(61.25, 51, 5.5, 22, 2.75) + rr(53, 59.25, 22, 5.5, 2.75) },
  'register-b': { hue: 'green', back: rr(14, 15, 50, 58, 15, -12), glass: rr(32, 22, 50, 62, 16), top: rr(49, 29.5, 16, 4.5, 2.25) + dot(57, 48, 8) + path('M42 71c0-8 6.500-12 15-12s15 4 15 12c0 2-1.300 3.500-3.500 3.500h-23c-2.200 0-3.500-1.500-3.500-3.500Z') },
  'login-a': { hue: 'blue', back: '<path d="M31 56V31a17 17 0 0 1 34 0v25" fill="none" stroke="url(#b)" stroke-width="10.500"/>' + rr(27, 46, 42, 30, 13), glass: rr(15, 41, 66, 45, 17), top: dot(48, 59.5, 6) + rr(45.25, 60, 5.5, 15, 2.75) },
  'login-b': { hue: 'blue', back: rr(38, 10, 44, 76, 15), glass: rr(12, 26, 52, 44, 16), top: '<path d="M25 48h25M40.500 37.500 51 48 40.500 58.500" fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>' },
  'bot-a': { hue: 'violet', back: rr(16, 22, 50, 48, 17, -10) + dot(54, 11.5, 6) + rr(51.75, 12, 4.5, 16, 2), glass: rr(25, 33, 58, 50, 19), top: rr(40.5, 49, 8, 15, 4) + rr(59.5, 49, 8, 15, 4) },
  'bot-b': { hue: 'violet', back: path('M19 63c0-14 12-25 29-25s29 11 29 25c0 11-6 18-14 20H33c-8-2-14-9-14-20Z') + rr(27, 75, 17, 14, 6.5) + rr(52, 75, 17, 14, 6.5) + dot(63, 11, 5.5) + rr(60.5, 11, 5, 14, 2.5), glass: path('M14 38C13 24 27 16 45 14.500c21-1.800 36 6 37 20C83 48 70 57.500 52 59 31 60.700 15 53 14 38Z'), top: rr(35, 31.5, 8, 14.5, 4) + rr(54, 30, 8, 14.5, 4) },
  'name-a': { hue: 'orange', back: path('M12 29a11 11 0 0 1 11-11h13c3.500 0 6 1.200 8 3.700l3.300 4.300H73a11 11 0 0 1 11 11v24a11 11 0 0 1-11 11H23a11 11 0 0 1-11-11Z'), glass: rr(8, 39, 80, 45, 15), top: '<g transform="rotate(45 48 61)">' + rr(43.5, 42, 9, 7, 2.5) + path('M43.500 51.500h9V71L49.400 77.500a1.600 1.600 0 0 1-2.800 0L43.500 71Z') + '</g>' },
  'name-b': { hue: 'orange', back: rr(38, 11, 46, 48, 14, 12), glass: path('M39 30h34a12 12 0 0 1 12 12v26a12 12 0 0 1-12 12H39a13 13 0 0 1-9.500-4L14 61.500a9.500 9.500 0 0 1 0-13L29.500 34a13 13 0 0 1 9.500-4Z'), top: dot(30.5, 55, 5) + rr(44, 45, 29, 6, 3) + rr(44, 58.5, 18, 6, 3) },
  'office-a': { hue: 'pink', back: rr(14, 10, 42, 75, 13), glass: rr(36, 34, 48, 51, 14), top: rr(23, 21, 9, 8, 2.8) + rr(38, 21, 9, 8, 2.8) + rr(23, 35, 9, 8, 2.8) + rr(46.5, 45, 11, 10, 3.2) + rr(62.5, 45, 11, 10, 3.2) + rr(46.5, 61, 11, 10, 3.2) + rr(62.5, 61, 11, 10, 3.2) },
  'office-b': { hue: 'pink', back: poly([[48, 7], [88, 29], [88, 60], [48, 60], [8, 60], [8, 29]], 7) + '<path d="M48 8 82.500 27a6 6 0 0 1 3.500 5.500V60H48Z" fill="#fff" fill-opacity=".2"/>', glass: poly([[48, 33], [90, 59], [48, 86], [6, 59]], 10), top: poly([[18, 32], [33, 23.7], [33, 35.2], [18, 43.5]], 2.5) + poly([[63, 23.7], [78, 32], [78, 43.5], [63, 35.2]], 2.5) + poly([[48, 47], [66, 58], [48, 69], [30, 58]], 4) },
};

/* ---------- dựng một icon ---------- */
const svg = (id, { hue, back, glass, top }) => {
  const [deep, bright, tint] = HUE[hue], pane = 'x="0" y="0" width="96" height="96"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><defs>
<linearGradient id="b" gradientUnits="userSpaceOnUse" x1="16" y1="10" x2="76" y2="84"><stop stop-color="${deep}"/><stop offset="1" stop-color="${bright}"/></linearGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".16"/></linearGradient>
<linearGradient id="e" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></linearGradient>
<filter id="blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="lit" x="-20%" y="-20%" width="140%" height="140%"><feOffset in="SourceAlpha" dy="1.600" result="o"/><feGaussianBlur in="o" stdDeviation="1" result="s"/><feComposite in="SourceAlpha" in2="s" operator="out" result="rim"/><feFlood flood-color="#fff" flood-opacity=".5"/><feComposite in2="rim" operator="in" result="l"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="l"/></feMerge></filter>
<filter id="lift" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1.500" stdDeviation="1.500" flood-color="${deep}" flood-opacity=".5"/></filter>
<clipPath id="g">${glass}</clipPath>
<mask id="out" maskUnits="userSpaceOnUse" ${pane}><rect ${pane} fill="#fff"/><g fill="#000">${glass}</g></mask></defs>
<g mask="url(#out)"><g fill="url(#b)" filter="url(#lit)">${back}</g><g fill="${deep}" opacity=".28" filter="url(#blur)" transform="translate(0 3)">${glass}</g></g>
<g clip-path="url(#g)"><rect ${pane} fill="${tint}" opacity=".72"/><g fill="url(#b)" filter="url(#blur)">${back}</g><g fill="url(#t)" stroke="url(#e)" stroke-width="2.400">${glass}</g></g>
<g fill="#fff" filter="url(#lift)">${top}</g></svg>\n`;
};
for (const [id, icon] of Object.entries(ICONS)) writeFileSync(new URL(`${id}.svg`, here), svg(id, icon));

const USED = { register: 'register-a', login: 'login-a', bot: 'bot-b', project: 'name-a', office: 'office-b' }, out = new URL('../../packages/ui/src/glass/', here);
mkdirSync(out, { recursive: true });
for (const [name, id] of Object.entries(USED)) writeFileSync(new URL(`${name}.svg`, out), svg(id, ICONS[id]));

/* ---------- trang xem thử ---------- */
const SETS = [['register', 'Đăng ký', 'Người và dấu cộng', 'Thẻ thành viên'], ['login', 'Đăng nhập', 'Ổ khóa', 'Cửa vào'], ['bot', 'Tạo bot', 'Đầu robot', 'Bot đá cuội của app'], ['name', 'Đặt tên dự án', 'Thư mục và bút', 'Nhãn tên'], ['office', 'Chọn văn phòng mẫu', 'Tòa nhà', 'Căn phòng nhìn chéo']];
const img = (id, n) => `<img src="${id}.svg" width="${n}" height="${n}" alt="">`;
const field = (l, v = '') => `<label>${l}<input class="inp" value="${v}" tabindex="-1" readonly></label>`;
const cta = t => `<span class="cta">${t}</span>`;
writeFileSync(new URL('preview.html', here), `<!doctype html><html lang="vi" data-theme="light"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Icon kính, bản thử</title>
<style>${readFileSync(new URL('../../packages/ui/src/style.css', here), 'utf8')}
html,body{height:auto}body{overflow:auto;padding:36px 24px 64px}.w{max-width:1040px;margin:auto}h1{font-size:26px}h3{font-size:17px;margin:44px 0 14px}.hd{display:flex;justify-content:space-between;align-items:center}
.g{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}.g section{border-radius:24px;overflow:hidden;box-shadow:var(--sh1);background:var(--card)}.g h2{font-size:15px;padding:14px 16px 12px}.p{display:grid;grid-template-columns:1fr 1fr}.p figure{margin:0;padding:18px 0 12px;display:grid;justify-items:center;gap:8px}.l{background:#F8F9FB;color:#5F6572}.d{background:#191B20;color:#A5ABB7}figcaption{font-size:12px;font-weight:600}.g ul{padding:11px 16px 14px;font-size:13px;color:var(--muted)}.g li b{color:var(--ink)}
.sz{display:flex;flex-direction:column;gap:14px;border-radius:24px;padding:20px 26px}.sz div{display:flex;gap:20px;align-items:center}.two2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.m{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:stretch}.m .card{width:auto;display:flex;flex-direction:column}.m .card>img{margin:-4px 0 8px -6px}.m .fs{margin-top:10px}.m .card footer{justify-content:space-between;margin-top:auto;padding-top:20px}.ctr{align-items:center;text-align:center;justify-content:center}.ctr>img{margin:0 0 10px!important}.nm{font-size:36px;font-weight:650;letter-spacing:-.02em;color:var(--faint);margin:6px 0 14px}
@media(max-width:860px){.g{grid-template-columns:1fr 1fr}.m,.two2{grid-template-columns:1fr}}</style>
<div class="w"><div class="hd"><h1>Icon kính, bản thử</h1><button class="pill" onclick="const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark'">Đổi nền sáng, tối</button></div>
<h3>Mỗi màn hai kiểu</h3><div class="g">${SETS.map(([id, t, a, b]) => `<section><h2>${t}</h2>${['l', 'd'].map(c => `<div class="p ${c}">${['a', 'b'].map(k => `<figure>${img(`${id}-${k}`, 76)}<figcaption>${k.toUpperCase()}</figcaption></figure>`).join('')}</div>`).join('')}<ul><li><b>A</b> ${a}</li><li><b>B</b> ${b}</li></ul></section>`).join('')}</div>
<h3>Cỡ 64, 40, 28 và 20</h3><div class="two2">${['l', 'd'].map(c => `<div class="sz ${c}">${['a', 'b'].map(k => [64, 40, 28, 20].map(n => `<div>${SETS.map(([id]) => img(`${id}-${k}`, n)).join('')}</div>`).join('')).join('')}</div>`).join('')}</div>
<h3>Đặt thử vào màn hình</h3><div class="m">
<div class="card s">${img('register-a', 72)}<h2>Đăng ký</h2><div class="fs">${field('Email', 'minh@example.com')}${field('Mật khẩu')}${field('Mã đội')}</div><footer><span class="txt">Đăng nhập</span>${cta('Đăng ký')}</footer></div>
<div class="card s">${img('login-a', 72)}<h2>Đăng nhập</h2><div class="fs">${field('Email', 'minh@example.com')}${field('Mật khẩu')}</div><footer><span class="txt">Đăng ký</span>${cta('Đăng nhập')}</footer></div>
<div class="card s ctr">${img('name-a', 88)}<p class="nm">Tên dự án</p><p class="mut">Nhấn Enter để tiếp tục</p></div>
<div class="card s ctr">${img('bot-b', 88)}<h2>Chưa có bot nào</h2><p class="lead" style="margin-bottom:20px">Tạo bot đầu tiên để bắt đầu nhận việc.</p>${cta('Tạo bot')}</div></div></div></html>\n`);
