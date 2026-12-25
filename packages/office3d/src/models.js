// Vật liệu, nhân vật và đồ đạc. Mọi thứ dựng bằng code, sau này thay bằng file .glb.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* ---------- vật liệu ---------- */
const cache = new Map();
export const mat = (color, rough = .7, metal = 0, extra = {}) => {
  const k = [color, rough, metal, JSON.stringify(extra)].join();
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return cache.get(k);
};
export const clay = color => {
  const k = 'clay' + color;
  if (!cache.has(k)) cache.set(k, new THREE.MeshPhysicalMaterial({ color, roughness: .86, sheen: .35, sheenRoughness: .7, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), .6) }));
  return cache.get(k);
};
export const M = {
  floor: new THREE.MeshStandardMaterial({ color: '#F1EEEA', roughness: .55 }),
  wall: new THREE.MeshStandardMaterial({ color: '#EDEAE6', roughness: .9 }),
  white: new THREE.MeshStandardMaterial({ color: '#F6F5F3', roughness: .5 }),
  steel: mat('#D3D6DA', .42, .35), steelDark: mat('#A9ADB3', .48, .35), frame: mat('#A6AAB0', .5, .25),
  wood: mat('#A87150', .6), dark: mat('#3A3F49', .6), black: mat('#17181B', .35),
  leaf: mat('#4E8B4A', .6), leaf2: mat('#6BA55A', .6), soil: mat('#5B4636', .95),
  rug: new THREE.MeshStandardMaterial({ color: '#D5D0C9', roughness: 1 }), cream: mat('#EFE8DC', .85), blue: mat('#3D7BF2', .6),
  glass: new THREE.MeshStandardMaterial({ color: '#BFEFE0', roughness: .1, transparent: true, opacity: .32, side: THREE.DoubleSide }),
};
export function paintTheme(dark) {
  M.floor.color.set(dark ? '#4A4D55' : '#F1EEEA'); M.wall.color.set(dark ? '#3F424A' : '#EDEAE6');
  M.white.color.set(dark ? '#C9CBD1' : '#F6F5F3'); M.rug.color.set(dark ? '#5C5F69' : '#D5D0C9');
}

/* ---------- hình khối cơ bản ---------- */
const geo = new Map();
const g = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
const mesh = (ge, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const box = (w, h, d, m, x, y, z, r = .04) => mesh(g(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))), m, x, y, z);
export const cyl = (a, b, h, m, x, y, z, s = 28) => mesh(g(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s)), m, x, y, z);
export const ball = (r, m, x, y, z) => mesh(g(`s${r}`, () => new THREE.SphereGeometry(r, 32, 24)), m, x, y, z);
const caps = (r, h, m, x, y, z) => mesh(g(`p${r},${h}`, () => new THREE.CapsuleGeometry(r, h, 8, 20)), m, x, y, z);
const lathe = (pts, m) => mesh(g('l' + pts, () => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(48).map(v => (v.x = Math.max(0, v.x), v)), 48)), m);
const grp = (...c) => { const o = new THREE.Group(); o.add(...c); return o; };
const plane = (w, h, tex, x, y, z) => { const o = mesh(g(`f${w},${h}`, () => new THREE.PlaneGeometry(w, h)), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), x, y, z); o.castShadow = false; return o; };

/* ---------- mặt bảng vẽ bằng canvas ---------- */
const texes = new Map();
function tex(key, w, h, draw) {
  if (!texes.has(key)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texes.set(key, t);
  }
  return texes.get(key);
}
const rr = (c, x, y, w, h, r, f, s) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.stroke(); } };
const flowTex = () => tex('flow', 1024, 600, (c, w, h) => {
  c.fillStyle = '#FCFCFB'; c.fillRect(0, 0, w, h); c.lineWidth = 5; c.strokeStyle = '#7F858F'; c.lineCap = 'round';
  [[70, 90, 150, 90], [70, 300, 150, 90], [330, 190, 170, 100], [610, 80, 150, 100], [610, 320, 150, 100], [840, 200, 120, 90]].forEach(([x, y, a, b]) => { rr(c, x, y, a, b, 14, '#fff', '#7F858F'); c.beginPath(); c.moveTo(x + 22, y + b / 2 - 10); c.lineTo(x + a - 28, y + b / 2 - 10); c.moveTo(x + 22, y + b / 2 + 14); c.lineTo(x + a - 60, y + b / 2 + 14); c.stroke(); });
  c.beginPath();[[220, 135, 330, 220], [220, 345, 330, 260], [500, 225, 610, 140], [500, 255, 610, 360], [760, 135, 850, 200], [760, 365, 850, 290]].forEach(([a, b, d, e]) => { c.moveTo(a, b); c.bezierCurveTo((a + d) / 2, b, (a + d) / 2, e, d, e); }); c.stroke();
  c.fillStyle = '#FFD65C'; c.fillRect(350, 440, 100, 100); c.fillStyle = '#9FD0FF'; c.fillRect(480, 455, 90, 90);
});
const boardTex = () => tex('board', 1200, 640, (c, w, h) => {
  c.fillStyle = '#FBFBFA'; c.fillRect(0, 0, w, h);
  const cols = [['#F6C28B', '#E98A5B'], ['#F7E6C9', '#E8CFA0'], ['#C9DDF7', '#7FA9E4'], ['#EBD5F2', '#B796DD'], ['#F9D4D9', '#E88E9D'], ['#D6EBCB', '#8FBF7F'], ['#F3E3D2', '#B07F5B'], ['#CFE8EC', '#69A9B5']];
  cols.forEach(([a, b], i) => {
    const x = 60 + (i % 4) * 280, y = 50 + (i >> 2) * 290; c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
    const gr = c.createLinearGradient(x, y, x, y + 240); gr.addColorStop(0, a); gr.addColorStop(1, b); rr(c, x, y, 236, 240, 10, gr); c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); if (i % 3 === 0) c.arc(x + 118, y + 120, 60, 0, 7); else if (i % 3 === 1) c.ellipse(x + 118, y + 150, 84, 46, 0, Math.PI, 0); else c.roundRect(x + 40, y + 60, 156, 90, 12); c.fill();
  });
});
const kanbanTex = () => tex('kanban', 1300, 700, (c, w, h) => {
  c.fillStyle = '#F7F7F5'; c.fillRect(0, 0, w, h); c.font = '600 44px -apple-system,sans-serif';
  [['Chờ', ['#fff', '#BFDcFB', '#fff']], ['Đang làm', ['#FFE08A', '#FFE08A']], ['Duyệt', ['#D3C2F7', '#D3C2F7', '#fff']], ['Xong', ['#fff', '#BFE6B0']]].forEach(([t, cs], i) => {
    const x = 34 + i * 314; rr(c, x, 26, 292, h - 52, 18, '#EEEEEC'); c.fillStyle = '#33363C'; c.fillText(t, x + 24, 92);
    cs.forEach((k, j) => { const y = 124 + j * 172; rr(c, x + 20, y, 252, 148, 12, k); c.fillStyle = 'rgba(40,44,52,.35)'; c.fillRect(x + 42, y + 36, 170, 14); c.fillRect(x + 42, y + 66, 120, 14); });
  });
});
const codeTex = () => tex('code', 800, 480, (c, w, h) => {
  c.fillStyle = '#1D2129'; c.fillRect(0, 0, w, h); const C = ['#7FB2FF', '#C5CAD3', '#8FD6A8', '#E6B673', '#B99CF0'];
  for (let i = 0; i < 15; i++) { let x = 40 + [0, 1, 1, 2, 2, 1, 0, 0, 1, 2, 3, 2, 1, 0, 0][i] * 34; for (let k = 0; k < 3; k++) { const l = 40 + ((i * 53 + k * 97) % 130); rr(c, x, 28 + i * 29, l, 11, 5, C[(i * 2 + k) % 5]); x += l + 16; } }
});

/* ---------- nhân vật ---------- */
/* bóng mờ ngay dưới chân, để nhân vật và đồ đạc đứng chắc trên sàn */
let blobTex;
export const blob = (w, d, op = .42) => {
  if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(24,18,14,1)'); gr.addColorStop(.45, 'rgba(24,18,14,.62)'); gr.addColorStop(1, 'rgba(24,18,14,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); blobTex = new THREE.CanvasTexture(c); }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: op, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = .035; o.raycast = () => {}; return o;
};
export const SHAPES = { pebble: 'Sỏi', grain: 'Hạt gạo', tall: 'Mầm', bun: 'Búi', leaf: 'Lá', drop: 'Giọt' };
const ROUND = [[0, .1], [.42, .11], [.64, .36], [.66, .66], [.54, .98], [.34, 1.18], [0, 1.24]];
export function makeAgent({ shape, color, acc }) {
  const m = clay(color), eyeM = mat('#1B1B1E', .15), root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.add(head); root.add(blob(1.9, 1.9));
  let eyeY, eyeR, sh = [.56, .86], top = 1.9;
  const eyes = (y, r, a = .34, s = .048) => { for (const k of [-1, 1]) { const e = ball(s, eyeM, Math.sin(a * k) * r, y, Math.cos(a * k) * r); e.scale.set(1, 1.2, .7); head.add(e); } eyeY = y; eyeR = r; };
  if (shape === 'pebble') { body.add(lathe(ROUND, m)); const h = ball(.6, m, 0, 1.52, .04); h.scale.set(1.12, .68, .9); h.rotation.z = -.16; head.add(h); eyes(1.55, .555, .36); top = 1.98; }
  if (shape === 'grain') { body.add(lathe([[0, .1], [.44, .11], [.66, .4], [.64, .8], [.5, 1.22], [.43, 1.5], [.28, 1.8], [0, 1.9]], m)); eyes(1.47, .425, .36); sh = [.58, .92]; }
  if (shape === 'tall') { body.add(lathe([[0, .1], [.36, .11], [.52, .36], [.5, .85], [.42, 1.4], [.4, 1.75], [.27, 2.06], [0, 2.16]], m)); eyes(1.78, .385, .36); sh = [.47, .98]; const s = ball(.17, m, .12, 2.28, 0); s.scale.set(1, .5, .7); s.rotation.z = .5; const s2 = s.clone(); s2.position.x = -.1; s2.rotation.z = -.6; head.add(s, s2); top = 2.35; }
  if (shape === 'bun') { body.add(lathe([[0, .1], [.46, .11], [.68, .4], [.66, .8], [.52, 1.2], [.32, 1.5], [0, 1.58]], m)); head.add(ball(.21, m, 0, 1.68, -.03)); eyes(1.2, .515, .36); sh = [.6, .78]; top = 1.9; }
  if (shape === 'leaf') { body.add(lathe([[0, .1], [.44, .11], [.65, .4], [.62, .85], [.48, 1.25], [.28, 1.5], [0, 1.56]], m)); eyes(1.2, .485, .36); for (const k of [-1, 1]) { const l = ball(.34, m, .3 * k, 1.78, 0); l.scale.set(1.15, .56, .42); l.rotation.z = .62 * k; head.add(l); } sh = [.57, .82]; top = 2.05; }
  if (shape === 'drop') {
    body.add(lathe([[0, .1], [.46, .11], [.68, .38], [.62, .78], [.42, 1.2], [.25, 1.6], [.15, 1.86], [0, 1.9]], m)); eyes(1.13, .445, .4); sh = [.55, .74];
    head.add(mesh(g('curl', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.72, 0], [.02, 1.92, 0], [.14, 2.08, 0], [.31, 2.07, 0], [.35, 1.93, 0]].map(p => new THREE.Vector3(...p))), 24, .125, 16)), m), ball(.125, m, .35, 1.93, 0)); top = 2.25;
  }
  const mouth = caps(.012, .05, eyeM, 0, eyeY - .1, eyeR + .005); mouth.rotation.z = Math.PI / 2; mouth.castShadow = false; head.add(mouth);
  const arm = k => { const p = new THREE.Group(); p.position.set(sh[0] * k * .93, sh[1], .02); p.add(caps(.115, .34, m, 0, -.2, 0)); body.add(p); return p; };
  const foot = k => { const f = ball(.19, m, .25 * k, .1, .1); f.scale.set(1, .62, 1.3); root.add(f); return f; };
  const A = { l: arm(-1), r: arm(1) }, F = { l: foot(-1), r: foot(1) };
  const pen = grp(cyl(.025, .025, .34, M.black, 0, 0, 0, 10)); pen.position.set(0, -.46, .1); pen.rotation.x = 1.1; A.r.add(pen);
  const pad = box(.5, .36, .04, M.dark, 0, .82, .76); pad.rotation.x = -.7; body.add(pad);
  // phụ kiện
  if (acc === 'glasses') { for (const k of [-1, 1]) { const r = mesh(g('ring', () => new THREE.TorusGeometry(.105, .016, 10, 28)), M.black, Math.sin(.36 * k) * (eyeR + .05), eyeY, Math.cos(.36 * k) * (eyeR + .05)); r.rotation.y = .36 * k; head.add(r); } head.add(box(.1, .018, .018, M.black, 0, eyeY + .02, eyeR + .055, .008)); }
  if (acc === 'scarf') { const [y, r] = { pebble: [1.17, .4], grain: [1.14, .54], tall: [1.42, .43], bun: [.88, .64], leaf: [.88, .62], drop: [.82, .61] }[shape], c = clay('#C9483F'), s = mesh(g('scarf', () => new THREE.TorusGeometry(.47, .085, 14, 40)), c, 0, y, 0); s.rotation.x = Math.PI / 2; s.scale.set(r / .47, r / .47, 1); const e = box(.17, .36, .08, c, .2, y - .2, r + .08, .035); e.rotation.x = -.12; body.add(s, e); }
  if (acc === 'phones') { const s = mesh(g('band', () => new THREE.TorusGeometry(.5, .035, 10, 30, Math.PI)), M.dark, 0, eyeY + .02, 0); s.scale.set(eyeR / .46, (top - eyeY) / .56, 1); head.add(s); for (const k of [-1, 1]) { const c = cyl(.14, .14, .1, M.dark, eyeR * 1.09 * k, eyeY, 0); c.rotation.z = Math.PI / 2; head.add(c); } }
  root.userData = { body, head, A, F, pen, pad, top };
  return root;
}
/* tư thế: idle walk type write read wait sit stuck */
export function poseAgent(o, pose, t, still) {
  const { body, head, A, F, pen, pad } = o.userData, s = still ? 0 : Math.sin(t * 2), w = Math.sin(t * 9);
  pen.visible = pose === 'write'; pad.visible = pose === 'read';
  body.position.y = 0; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); body.scale.set(1 - s * .008, 1 + s * .012, 1 - s * .008);
  F.l.position.set(-.25, .1, .1); F.r.position.set(.25, .1, .1);
  let l = [0, 0, -.32], r = [0, 0, .32];
  if (pose === 'walk') { body.position.y = Math.abs(w) * .06; body.rotation.z = w * .06; l[0] = w * .6; r[0] = -w * .6; F.l.position.z = .1 - w * .2; F.r.position.z = .1 + w * .2; F.l.position.y = .1 + Math.max(0, -Math.cos(t * 9)) * .1; F.r.position.y = .1 + Math.max(0, Math.cos(t * 9)) * .1; }
  if (pose === 'type') { const k = still ? 0 : Math.sin(t * 13) * .12; l = [-1.15 + k, 0, .12]; r = [-1.15 - k, 0, -.12]; head.rotation.y = s * .04; F.l.position.set(-.25, .16, .42); F.r.position.set(.25, .16, .42); }
  if (pose === 'write') { r = [-1.95 + (still ? 0 : Math.sin(t * 5) * .16), 0, .15 + (still ? 0 : Math.cos(t * 3.1) * .2)]; body.rotation.y = s * .05; }
  if (pose === 'read') { l = [-1.02, 0, .3]; r = [-1.02, 0, -.3]; body.rotation.x = .05; }
  if (pose === 'wait') { body.rotation.y = still ? 0 : Math.sin(t * .9) * .28; r[2] = .5 + Math.max(0, s) * .3; }
  if (pose === 'sit') { F.l.position.set(-.25, .14, .5); F.r.position.set(.25, .14, .5); body.rotation.x = -.08; }
  if (pose === 'stuck') { body.rotation.set(.12, 0, .06); l[2] = -.12; r = [-2.35, 0, -.25]; }
  if (pose === 'wave') { r = [0, 0, 2.5 + (still ? 0 : Math.sin(t * 7) * .25)]; }
  A.l.rotation.set(...l); A.r.rotation.set(...r);
}

/* ---------- đồ đạc: size [rộng, sâu], slots là chỗ nhân vật đứng ---------- */
const rnd = i => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
const pot = (r, h, m = M.white) => grp(cyl(r, r * .78, h, m, 0, h / 2, 0), cyl(r * .88, r * .88, .02, M.soil, 0, h - .015, 0));
function leaves(n, len, y0, spread, m) {
  const o = new THREE.Group();
  for (let i = 0; i < n; i++) { const p = new THREE.Group(), l = ball(.5, i % 3 ? m : M.leaf2, 0, len / 2, 0); l.scale.set(len * .34, len, len * .07); p.add(l); p.position.y = y0; p.rotation.set(spread * (.45 + rnd(i) * .75), 0, 0); p.rotation.order = 'YXZ'; p.rotation.y = i / n * Math.PI * 2 + rnd(i + 9); p.scale.setScalar(.75 + rnd(i + 3) * .35); o.add(p); }
  return o;
}
const books = (n, w, x, y, z) => { const o = new THREE.Group(), C = ['#7C93AE', '#C9B79C', '#5E7F78', '#D8D3CB', '#A65F4B', '#3E4E68']; let p = 0; for (let i = 0; i < n && p < w; i++) { const t = .06 + rnd(i + x * 7 + y) * .06, h = .38 + rnd(i * 3 + y) * .14; o.add(box(t, h, .32, mat(C[Math.floor(rnd(i + y * 5) * 6)], .8), x + p + t / 2, y + h / 2, z, .012)); p += t + .012; } return o; };

export const ASSETS = {
  whiteboard: {
    name: 'Bảng trắng', group: 'Làm việc', size: [3.4, 1], fn: 'Ý tưởng và kế hoạch', page: 'plan', h: 2.6,
    slots: [{ x: -.7, z: 1.25, r: Math.PI, pose: 'write' }, { x: .85, z: 1.25, r: Math.PI, pose: 'write' }],
    make: () => grp(box(3.2, 1.9, .07, M.frame, 0, 1.55, 0, .03), plane(3.06, 1.77, flowTex(), 0, 1.55, .04), ...[-1.62, 1.62].flatMap(x => [cyl(.04, .04, 2.4, M.frame, x, 1.3, 0), box(.08, .07, .9, M.frame, x, .14, 0), ball(.07, M.dark, x, .07, .4), ball(.07, M.dark, x, .07, -.4)]), box(1.2, .05, .13, M.frame, 0, .58, .1)) },
  desk: {
    name: 'Bàn làm việc', group: 'Làm việc', size: [3.2, 1.4], fn: 'Phiên đang chạy', page: 'desk', h: 2,
    slots: [{ x: .45, z: -1.15, r: 0, pose: 'type', y: .5 }],
    make: () => { const mon = (x, r) => { const o = grp(box(1.35, .82, .05, M.steel, 0, .72, 0, .03), box(.12, .4, .05, M.steel, 0, .22, .04), box(.42, .03, .3, M.steel, 0, .015, .04, .01)); const p = plane(1.28, .74, codeTex(), 0, .72, -.03); p.rotation.y = Math.PI; o.add(p); o.position.set(x, 1.12, .3); o.rotation.y = r; return o; }; const pl = grp(pot(.13, .2), leaves(8, .34, .18, .9, M.leaf)); pl.position.set(1.3, 1.12, .35); return grp(box(3.2, .1, 1.4, M.wood, 0, 1.07, 0, .05), box(.1, 1.04, 1.3, M.wood, -1.54, .52, 0), box(.1, 1.04, 1.3, M.wood, 1.54, .52, 0), mon(-.82, -.12), box(.8, .03, .28, M.white, .45, 1.14, -.4, .015), cyl(.1, .09, .2, M.white, 1.15, 1.22, -.3), pl); } },
  chair: { name: 'Ghế', group: 'Làm việc', size: [1, 1], fn: 'Chỗ ngồi', h: 1.5, make: () => grp(box(.86, .16, .84, M.white, 0, .52, 0, .08), Object.assign(box(.84, .86, .14, M.white, 0, 1, -.42, .07)), cyl(.05, .05, .4, M.steelDark, 0, .28, 0), ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * 6.283, b = box(.42, .05, .07, M.steelDark, Math.cos(a) * .2, .09, Math.sin(a) * .2); b.rotation.y = -a; return b; })) },
  vault: {
    name: 'Két tri thức', group: 'Kho', size: [2.1, 1.9], fn: 'Tài liệu và bộ nhớ chung', page: 'vault', h: 2.3,
    slots: [{ x: -.2, z: 1.55, r: .5, pose: 'read' }],
    make: () => { const wheel = grp(...[0, 1, 2].map(i => { const b = cyl(.03, .03, .66, M.steel, 0, 0, 0, 10); b.rotation.z = i * Math.PI / 3; return b; }), mesh(g('wh', () => new THREE.TorusGeometry(.32, .045, 14, 40)), M.steel), ball(.09, M.steel, 0, 0, .02)); wheel.position.set(.05, 1.12, 1.06); return grp(box(2.1, 2.2, 1.85, M.steelDark, 0, 1.1, 0, .06), box(1.66, 1.78, .1, M.steel, 0, 1.12, .93, .04), box(1.5, 1.62, .04, M.steelDark, 0, 1.12, .985, .03), wheel, ...[.5, 1.72].map(y => cyl(.06, .06, .26, M.steel, .82, y, 1))); } },
  shelf: {
    name: 'Kệ kỹ năng', group: 'Kho', size: [1.9, .8], fn: 'Kỹ năng và kết nối', h: 2.7,
    slots: [{ x: 0, z: 1.05, r: Math.PI, pose: 'read' }],
    make: () => { const p = grp(pot(.12, .18), leaves(7, .3, .16, .9, M.leaf)); p.position.set(.5, .16, .05); return grp(box(1.9, 2.6, .06, M.dark, 0, 1.3, -.36), ...[-.92, .92].map(x => box(.07, 2.6, .76, M.dark, x, 1.3, 0)), ...[.1, .93, 1.76, 2.57].map(y => box(1.86, .07, .76, M.dark, 0, y, 0)), books(9, 1, -.82, .97, .1), books(6, .6, -.82, 1.8, .1), books(6, .62, .15, 1.8, .1), books(6, .7, -.82, .14, .1), box(.42, .3, .4, M.cream, .52, 1.12, .08), p); } },
  design: {
    name: 'Bảng thiết kế', group: 'Làm việc', size: [3.6, .8], fn: 'Ảnh, video và mẫu thiết kế', h: 2.7,
    slots: [{ x: -.6, z: 1.15, r: Math.PI, pose: 'write' }, { x: 1, z: 1.15, r: Math.PI, pose: 'read' }],
    make: () => grp(box(3.5, 2.05, .07, M.frame, 0, 1.55, 0, .03), plane(3.36, 1.92, boardTex(), 0, 1.55, .04), ...[-1.6, 1.6].flatMap(x => [cyl(.04, .04, .6, M.frame, x, .3, 0), box(.09, .07, .75, M.frame, x, .06, 0)])) },
  kanban: {
    name: 'Bảng việc', group: 'Làm việc', size: [3.6, .6], fn: 'Danh sách việc', page: 'board', h: 2.7,
    slots: [{ x: -.7, z: 1.1, r: Math.PI, pose: 'write' }, { x: .9, z: 1.1, r: Math.PI, pose: 'read' }],
    make: () => grp(box(3.5, 1.95, .07, M.white, 0, 1.6, -.12, .03), plane(3.4, 1.85, kanbanTex(), 0, 1.6, -.08), ...[-1.72, 1.72].map(x => cyl(.035, .035, 2.6, M.frame, x, 1.3, -.12)), ...[-1.72, 1.72].map(x => box(.09, .06, .55, M.frame, x, .04, 0))) },
  gate: {
    name: 'Cổng phê duyệt', group: 'Kiểm soát', size: [2.8, .8], fn: 'Việc cần bạn cho phép', page: 'gate', h: 1.7,
    slots: [{ x: 0, z: -1.05, r: 0, pose: 'wait' }],
    make: () => { const p = x => grp(box(.5, 1.5, .8, M.steel, x, .75, 0, .04), box(.3, .5, .02, M.black, x, 1.1, .41, .01), box(.34, .02, .5, M.black, x, 1.51, 0, .01)); const o = grp(p(-1.12), p(1.12)), w = (k) => { const d = grp(box(.8, .95, .035, M.glass, .4 * k, 0, 0, .015)); d.position.set(-.86 * k, .85, 0); return d; }; const a = w(1), b = w(-1); a.traverse(e => e.castShadow = false); b.traverse(e => e.castShadow = false); o.add(a, b); o.userData.doors = [a, b]; const lamp = new THREE.MeshStandardMaterial({ color: '#E23B3B', emissive: '#E23B3B', emissiveIntensity: .7 }); o.add(...[-1.12, 1.12].map(x => box(.22, .05, .02, lamp, x, 1.24, .425, .01))); o.userData.lamp = lamp; return o; } },
  table: { name: 'Bàn họp', group: 'Làm việc', size: [2.4, 2.4], fn: 'Trao đổi nhóm', h: 1.1, slots: [{ x: 0, z: 1.6, r: Math.PI, pose: 'idle' }, { x: 1.6, z: 0, r: -Math.PI / 2, pose: "idle" }], make: () => grp(cyl(1.15, 1.12, .09, M.white, 0, .98, 0, 56), cyl(.12, .16, .92, M.white, 0, .48, 0), cyl(.55, .6, .06, M.white, 0, .03, 0, 40), box(.5, .03, .34, M.dark, -.35, 1.04, .2, .012), cyl(.09, .08, .17, M.cream, .4, 1.11, .3)) },
  cabinet: { name: 'Tủ thấp', group: 'Kho', size: [2.8, .8], fn: 'Trang trí', h: 1.1, make: () => { const p = grp(pot(.16, .22, mat('#D9A98C', .8)), leaves(9, .44, .2, .85, M.leaf)); p.position.set(-1, 1, 0); return grp(box(2.8, .07, .78, M.white, 0, .97, 0), box(2.8, .07, .78, M.white, 0, .07, 0), box(2.8, .9, .05, M.white, 0, .5, -.36), ...[-1.37, -.46, .46, 1.37].map(x => box(.06, .9, .76, M.white, x, .5, 0)), books(7, .7, -1.3, .12, .05), books(7, .7, .55, .12, .05), box(.5, .09, .36, mat('#7C93AE', .8), .7, 1.05, 0, .015), box(.44, .08, .32, M.cream, .7, 1.135, 0, .015), p); } },
  sofa: { name: 'Sofa', group: 'Nghỉ', size: [2.6, 1.2], fn: 'Chỗ nghỉ khi rảnh', h: 1.2, slots: [{ x: -.55, z: .12, r: 0, pose: 'sit', y: .46 }, { x: .6, z: .12, r: 0, pose: 'sit', y: .46 }], make: () => grp(box(2.6, .42, 1.15, M.cream, 0, .28, 0, .14), box(1.08, .2, .86, M.cream, -.55, .55, .1, .09), box(1.08, .2, .86, M.cream, .55, .55, .1, .09), box(2.5, .72, .3, M.cream, 0, .78, -.45, .14), box(.28, .6, 1.12, M.cream, -1.24, .48, 0, .12), box(.28, .6, 1.12, M.cream, 1.24, .48, 0, .12)) },
  pouf: { name: 'Ghế đôn', group: 'Nghỉ', size: [1.3, 1.3], fn: 'Chỗ nghỉ khi rảnh', h: .6, slots: [{ x: 0, z: 0, r: 0, pose: 'sit', y: .4 }], make: () => grp(box(1.3, .46, 1.3, M.cream, 0, .25, 0, .22)) },
  coffee: { name: 'Quầy cà phê', group: 'Nghỉ', size: [1.8, .8], fn: 'Trang trí', h: 1.7, make: () => grp(box(1.8, .94, .76, M.white, 0, .47, 0), box(1.86, .07, .82, M.wood, 0, .97, 0), box(.62, .62, .5, M.dark, -.42, 1.31, 0, .06), box(.4, .06, .3, M.steel, -.42, 1.06, .2, .02), box(.2, .07, .16, M.steel, -.42, 1.4, .27, .02), ...[.25, .48, .71].map(x => cyl(.085, .075, .17, M.white, x, 1.09, .08))) },
  plant: { name: 'Cây lớn', group: 'Trang trí', size: [1, 1], fn: 'Trang trí', h: 2, make: () => grp(pot(.38, .62), leaves(13, 1.15, .55, .62, M.leaf)) },
  bush: { name: 'Cây nhỏ', group: 'Trang trí', size: [.8, .8], fn: 'Trang trí', h: 1.1, make: () => grp(pot(.27, .4, mat('#D9A98C', .8)), leaves(13, .62, .36, .95, M.leaf)) },
  lamp: { name: 'Đèn cây', group: 'Trang trí', size: [.8, .8], fn: 'Trang trí', h: 2.4, make: () => grp(cyl(.28, .3, .05, M.steelDark, 0, .03, 0), cyl(.025, .025, 1.9, M.steelDark, 0, .98, 0), mesh(g('shade', () => new THREE.CylinderGeometry(.24, .4, .46, 36, 1, true)), mat('#FFF3DA', .8, 0, { side: 2, emissive: '#FFD9A0', emissiveIntensity: .35 }), 0, 2, 0)) },
  rug: { name: 'Thảm', group: 'Trang trí', size: [5, 4], fn: 'Trang trí', h: .05, flat: true, make: () => grp(box(5, .035, 4, M.rug, 0, .018, 0, .016)) },
};
