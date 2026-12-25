// Một renderer dùng chung cho mọi cửa sổ; mỗi khung nhìn vẽ ra canvas 2D riêng.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ASSETS, M, blob, makeAgent, poseAgent, paintTheme, box, cyl, mat } from './models.js';

export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.setClearColor(0, 0);
const env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .05).texture;
let dark = false, gw = 0, gh = 0;
const views = new Set();
export function setDark(d) { dark = d; paintTheme(d); views.forEach(v => { v.light(); v.dirty = true; }); }

function paint(v, w, h, ctx) {
  if (w > gw || h > gh) { gw = Math.max(gw, w); gh = Math.max(gh, h); R.setSize(gw, gh, false); }
  R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.clear(); R.render(v.scene, v.cam);
  ctx.clearRect(0, 0, w, h); ctx.drawImage(R.domElement, 0, gh - h, w, h, 0, 0, w, h);
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.target._view) e.target._view.seen = e.isIntersecting; }), { rootMargin: '80px' });

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

class View {
  constructor() {
    this.root = document.createElement('div'); this.root.className = 'view'; this.root._view = this;
    this.cv = document.createElement('canvas'); this.root.append(this.cv); this.ctx = this.cv.getContext('2d');
    this.scene = new THREE.Scene(); this.scene.environment = env;
    this.cam = new THREE.OrthographicCamera(-5, 5, 5, -5, -60, 120);
    this.key = new THREE.DirectionalLight('#FFF6EA', 1.5); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 5; this.key.shadow.intensity = 1; this.key.shadow.bias = -.0004; this.key.shadow.normalBias = .03;
    this.fill = new THREE.DirectionalLight('#F1F0F2', .5); this.fill.position.set(10, .8, 1);
    this.scene.add(this.key, this.key.target, this.fill);
    this.c = { az: Math.PI / 4, el: .58, zoom: 1, t: V(0, 1, 0), span: 5 }; this.g = { ...this.c, t: V(0, 1, 0) };
    this.time = Math.random() * 20; this.light(); views.add(this); io.observe(this.root);
  }
  light() { this.key.intensity = dark ? 2.3 : 2.9; this.fill.intensity = dark ? .7 : 1.3; this.scene.environmentIntensity = dark ? .24 : .34; }
  /* đèn chính đặt phía trên bên trái màn hình, nên bóng đổ sang phải, nằm trong tầm nhìn */
  sun(c, r) { this.key.position.set(c.x - 7, 12.5, c.z + 7); this.key.target.position.copy(c); const s = this.key.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 40; s.updateProjectionMatrix(); }
  size() { return [this.root.clientWidth, this.root.clientHeight]; }
  place(dt) {
    const c = this.c, g = this.g, k = still || this.snap ? 1 : 1 - Math.exp(-dt * 6); this.snap = false;
    c.az += (g.az - c.az) * k; c.el += (g.el - c.el) * k; c.zoom += (g.zoom - c.zoom) * k; c.span += (g.span - c.span) * k; c.t.lerp(g.t, k);
    const [w, h] = this.size(), a = w / h, hh = c.span / c.zoom; this.cam.top = hh; this.cam.bottom = -hh; this.cam.left = -hh * a; this.cam.right = hh * a; this.cam.updateProjectionMatrix();
    this.cam.position.set(c.t.x + Math.cos(c.el) * Math.sin(c.az) * 20, c.t.y + Math.sin(c.el) * 20, c.t.z + Math.cos(c.el) * Math.cos(c.az) * 20); this.cam.lookAt(c.t); this.cam.updateMatrixWorld();
  }
  px(v) { const [w, h] = this.size(), p = v.clone().project(this.cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; }
  draw(dt) {
    const r = this.root.getBoundingClientRect(), d = clamp(devicePixelRatio, 1.5, 2); if (r.width < 2) return;
    const w = Math.round(r.width * d), h = Math.round(r.height * d); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.time += dt; this.place(dt); this.update(dt); paint(this, w, h, this.ctx);
  }
  update() {}
  ray(e) { const r = this.root.getBoundingClientRect(), n = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), rc = new THREE.Raycaster(); rc.setFromCamera(n, this.cam); return rc; }
  ground(e) { const p = V(0, 0, 0); return this.ray(e).ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), p) || p; }
  inside(e) { const r = this.root.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; }
}
let last = performance.now(), rr = 0;
(function loop(now) {
  requestAnimationFrame(loop); if (now - last < 24) return;
  const on = [...views].filter(v => v.seen && v.root.isConnected), dt = Math.min(.1, (now - last) / 1000); last = now;
  on.forEach(v => v.lag = (v.lag || 0) + dt);
  const n = Math.min(on.length, 3); for (let i = 0; i < n; i++) { const v = on[(rr + i) % on.length]; v.draw(Math.min(.12, v.lag)); v.lag = 0; } rr += n;
})(last);

/* ---------- ảnh tĩnh cho danh sách ---------- */
export function shot(obj, w, h, { az = .5, el = .22, cy = 1, span = 1.2, cx = 0 } = {}) {
  const v = Object.assign(Object.create(View.prototype), {}), s = new THREE.Scene(); s.environment = env; s.environmentIntensity = .42;
  const k = new THREE.DirectionalLight('#FFF6EA', 2.3), q = k.shadow; k.position.set(-1.7, 10, 3.6); k.castShadow = true; q.mapSize.set(1024, 1024); q.radius = 5; q.bias = -.0004; q.normalBias = .03; q.camera.left = q.camera.bottom = -3.2; q.camera.right = q.camera.top = 3.2; q.camera.near = 1; q.camera.far = 24;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: .24 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(k, f, obj);
  const a = w / h, cam = new THREE.OrthographicCamera(-span * a, span * a, span, -span, -40, 80); cam.position.set(cx + Math.cos(el) * Math.sin(az) * 20, cy + Math.sin(el) * 20, Math.cos(el) * Math.cos(az) * 20); cam.lookAt(cx, cy, 0); cam.updateMatrixWorld();
  v.scene = s; v.cam = cam; const c = document.createElement('canvas'); c.width = w; c.height = h; paint(v, w, h, c.getContext('2d')); q.dispose(); return c.toDataURL('image/webp', .92);
}
export const assetShot = id => { const a = ASSETS[id], s = Math.max(a.size[0], a.size[1], a.h); return shot(a.make(), 240, 180, { az: .7, el: .5, cy: a.flat ? 0 : a.h * .48, span: s * .56 + .12 }); };
export const agentShot = (o, full) => { const b = makeAgent(o); poseAgent(b, full ? 'wave' : 'idle', 1, true); const t = b.userData.top; return full ? shot(b, 360, 400, { az: .35, cy: t * .52, span: 1.35 }) : shot(b, 160, 160, { az: .35, el: .12, cy: t - .62, span: .84 }); };

/* ---------- văn phòng ---------- */
export const MOD = 6; // một ô phòng = 6 x 6
const key = (i, j) => i + ',' + j;
export const LAYOUT = [
  ['rug', 6.2, 7, 0], ['whiteboard', .9, 6.7, 1], ['vault', 1.2, 3, 1], ['design', 4.2, .75, 0], ['shelf', 7.1, .6, 0], ['kanban', 10, .5, 0],
  ['desk', 6, 7.1, 0], ['chair', 6.45, 5.95, 0], ['gate', 10, 8.4, 0], ['sofa', .95, 10.1, 1], ['plant', .8, .8, 0], ['bush', 11.3, 3.4, 0], ['pouf', 10.6, 4.8, 0],
];
let uid = 1;
const fresh = l => l.map(([type, x, z, rot]) => ({ id: 'i' + uid++, type, x, z, rot }));

export class Office extends View {
  constructor({ layout = LAYOUT, cells = [[0, 0], [1, 0], [0, 1], [1, 1]], agents = [] } = {}) {
    super(); this.items = fresh(layout); this.cells = cells.map(c => [...c]); this.mode = 'live'; this.on = {}; this.sel = null; this.hist = [];
    this.gRoom = new THREE.Group(); this.gItems = new THREE.Group(); this.gAgents = new THREE.Group(); this.gEdit = new THREE.Group(); this.scene.add(this.gRoom, this.gItems, this.gAgents, this.gEdit);
    this.tags = document.createElement('div'); this.tags.className = 'tags'; this.root.append(this.tags); this.tagEls = new Map();
    this.objs = new Map(); this.agents = []; this.buildRoom(); this.buildItems(); this.setAgents(agents); this.fit(true); this.bind();
  }
  /* phòng: sàn cho mỗi ô, tường chỉ mọc ở hai cạnh phía sau */
  buildRoom() {
    this.gRoom.clear(); const has = new Set(this.cells.map(c => key(...c)));
    for (const [i, j] of this.cells) {
      const x = i * MOD, z = j * MOD, W = .22, f = new THREE.Mesh(new THREE.BoxGeometry(MOD, .5, MOD), M.floor); f.position.set(x + MOD / 2, -.25, z + MOD / 2); f.receiveShadow = true; this.gRoom.add(f);
      const top = this.mode === 'rooms' ? .5 : has.has(key(i - 1, j - 1)) ? .9 : 3.1, wall = (w, d, px, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, top + .5, d), M.wall); m.position.set(px, (top - .5) / 2, pz); m.castShadow = m.receiveShadow = true; this.gRoom.add(m); };
      const l = !has.has(key(i - 1, j)), b = !has.has(key(i, j - 1));
      if (l) { wall(W, MOD, x - W / 2, z + MOD / 2); const s = box(.05, .16, MOD, M.white, x + .025, .08, z + MOD / 2, .01); this.gRoom.add(s); }
      if (b) { wall(MOD, W, x + MOD / 2, z - W / 2); this.gRoom.add(box(MOD, .16, .05, M.white, x + MOD / 2, .08, z + .025, .01)); }
      if (l && b) wall(W, W, x - W / 2, z - W / 2);
    }
    this.bounds(); this.grid = null; if (this.mode === 'rooms') this.pads();
    this.drawGrid();
  }
  bounds() { const xs = this.cells.map(c => c[0]), zs = this.cells.map(c => c[1]); this.b = { x0: Math.min(...xs) * MOD, x1: (Math.max(...xs) + 1) * MOD, z0: Math.min(...zs) * MOD, z1: (Math.max(...zs) + 1) * MOD }; const c = V((this.b.x0 + this.b.x1) / 2, 0, (this.b.z0 + this.b.z1) / 2); this.sun(c, Math.max(this.b.x1 - this.b.x0, this.b.z1 - this.b.z0) * .82); }
  inRoom(x, z) { return this.cells.some(([i, j]) => x >= i * MOD - .001 && x <= (i + 1) * MOD + .001 && z >= j * MOD - .001 && z <= (j + 1) * MOD + .001); }
  /* camera vừa khít phòng, chừa lề cho UI đè lên */
  fit(now, pad = this.pad || {}) {
    this.pad = pad; const { x0, x1, z0, z1 } = this.b, e = this.mode === 'rooms' ? MOD * .75 : .3, [w, h] = this.size(), W = w || 900, H = h || 640, L = pad.l || 24, Rr = pad.r || 24, T = pad.t || 24, B = pad.b || 24, g = this.g;
    g.az = Math.PI / 4; g.el = .58; g.zoom = 1; const s = Math.SQRT1_2, se = Math.sin(g.el), ce = Math.cos(g.el); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const x of [x0 - e, x1 + e]) for (const z of [z0 - e, z1 + e]) for (const y of [-.5, x === x1 + e && z === z1 + e ? 0 : 3.1]) { const u = (x - z) * s, v = y * ce - (x + z) * s * se; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    const upp = Math.max((a1 - a0) / (W - L - Rr), (b1 - b0) / (H - T - B)); g.span = upp * H / 2;
    const cu = (a0 + a1) / 2 - (L - Rr) / 2 * upp, cv = (b0 + b1) / 2 + (T - B) / 2 * upp; // tâm màn hình
    const sum = -cv / (s * se); g.t.set((cu / s + sum) / 2, 0, (sum - cu / s) / 2); this.focusId = null; if (now) this.snap = true;
  }
  focus(type, { zoom = 2.2, dx = 0, dy = 0, now } = {}) { const it = this.items.find(i => i.type === type); if (!it) return; this.fit(false, this.pad); this.g.t.set(it.x + dx, .9 + dy, it.z - dx); this.g.zoom = zoom; if (now) this.snap = true; }

  /* đồ đạc */
  dims(it) { const [w, d] = ASSETS[it.type].size; return it.rot % 2 ? [d, w] : [w, d]; }
  buildItems() { this.gItems.clear(); this.objs.clear(); this.items.forEach(i => this.addObj(i)); this.grid = null; }
  addObj(it) { const a = ASSETS[it.type], o = a.make(); if (!a.flat) o.add(blob(a.size[0] * 1.15, a.size[1] * 1.35, .3)); o.traverse(c => c.userData.item = it.id); this.objs.set(it.id, o); this.gItems.add(o); this.syncObj(it); return o; }
  syncObj(it) { const o = this.objs.get(it.id); o.position.set(it.x, 0, it.z); o.rotation.y = it.rot * Math.PI / 2; this.grid = null; }
  clash(it) {
    const [w, d] = this.dims(it), a = ASSETS[it.type]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (!this.inRoom(it.x + sx * w / 2, it.z + sz * d / 2)) return true;
    return !a.flat && this.items.some(o => { if (o === it || ASSETS[o.type].flat) return false; const [w2, d2] = this.dims(o); return Math.abs(o.x - it.x) < (w + w2) / 2 - .06 && Math.abs(o.z - it.z) < (d + d2) / 2 - .06 && !(it.type === 'chair' && o.type === 'desk') && !(it.type === 'desk' && o.type === 'chair'); });
  }
  save() { this.hist.push(JSON.stringify([this.items, this.cells])); if (this.hist.length > 40) this.hist.shift(); }
  undo() { const h = this.hist.pop(); if (!h) return; const n = this.cells.length;[this.items, this.cells] = JSON.parse(h); this.sel = null; this.buildRoom(); this.buildItems(); if (n !== this.cells.length) this.fit(); this.on.change?.(); }
  add(type, x, z) {
    this.save(); const it = { id: 'i' + uid++, type, x: 0, z: 0, rot: 0 }; this.items.push(it);
    if (x === undefined) { let best = null; const c = V((this.b.x0 + this.b.x1) / 2, 0, (this.b.z0 + this.b.z1) / 2 + 2); for (let a = this.b.x0 + .5; a < this.b.x1; a += .5) for (let b = this.b.z0 + .5; b < this.b.z1; b += .5) { it.x = a; it.z = b; const q = Math.hypot(a - c.x, b - c.z); if ((!best || q < best[0]) && !this.clash(it)) best = [q, a, b]; } if (best) [, it.x, it.z] = best; else { it.x = c.x; it.z = c.z; } } else { it.x = x; it.z = z; }
    this.addObj(it); this.sel = it.id; this.on.change?.(); return it;
  }
  cur() { return this.items.find(i => i.id === this.sel); }
  rotate() { const it = this.cur(); if (!it) return; this.save(); it.rot = (it.rot + 1) % 4; this.syncObj(it); this.on.change?.(); }
  remove() { const it = this.cur(); if (!it) return; this.save(); this.items = this.items.filter(i => i !== it); this.gItems.remove(this.objs.get(it.id)); this.objs.delete(it.id); this.sel = null; this.grid = null; this.on.change?.(); }
  dup() { const it = this.cur(); if (!it) return; const r = it.rot, n = this.add(it.type); n.rot = r; this.syncObj(n); this.on.change?.(); }

  /* ô phòng mới */
  setMode(m) { if (this.mode === m) return; const low = m === 'rooms' || this.mode === 'rooms'; this.mode = m; this.sel = null; if (low) this.buildRoom(); this.gAgents.visible = m === 'live'; this.drawGrid(); this.gEdit.clear(); this.hover = null; if (m === 'rooms') this.pads(); }
  pads() {
    this.gEdit.clear(); const has = new Set(this.cells.map(c => key(...c))), done = new Set();
    for (const [i, j] of this.cells) for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const k = key(i + a, j + b); if (has.has(k) || done.has(k)) continue; done.add(k); const m = new THREE.Mesh(new THREE.BoxGeometry(MOD - .3, .1, MOD - .3), new THREE.MeshBasicMaterial({ color: '#2F7BFF', transparent: true, opacity: .13 })); m.position.set((i + a + .5) * MOD, -.3, (j + b + .5) * MOD); m.userData.cell = [i + a, j + b]; const p = new THREE.MeshBasicMaterial({ color: '#2F7BFF' }); m.add(box(1.3, .06, .22, p, 0, .12, 0, .03), box(.22, .06, 1.3, p, 0, .12, 0, .03)); m.children.forEach(c => { c.castShadow = false; c.rotation.y = Math.PI / 4; }); this.gEdit.add(m); }
  }
  grow(c) { this.save(); this.cells.push(c); this.buildRoom(); this.fit(); this.on.change?.(); }
  drawGrid() {
    if (this.gl) this.scene.remove(this.gl); this.gl = null; if (this.mode !== 'edit') return; const p = [];
    for (const [i, j] of this.cells) for (let k = 0; k <= MOD; k++) p.push(i * MOD + k, .012, j * MOD, i * MOD + k, .012, (j + 1) * MOD, i * MOD, .012, j * MOD + k, (i + 1) * MOD, .012, j * MOD + k);
    this.gl = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: '#5B8DEF', transparent: true, opacity: .32 })); this.scene.add(this.gl);
  }
  mark() {
    const it = this.cur(); if (!this.foot) { this.foot = new THREE.Mesh(new THREE.BoxGeometry(1, .02, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .35 })); this.scene.add(this.foot); }
    this.foot.visible = !!it && this.mode === 'edit'; if (!it) return; const [w, d] = this.dims(it); this.foot.scale.set(w + .3, 1, d + .3); this.foot.position.set(it.x, .03, it.z); this.foot.material.color.set(this.clash(it) ? '#E5383B' : '#2F7BFF');
    const o = this.objs.get(it.id); o.position.y += ((this.drag?.item === it ? .22 : 0) - o.position.y) * .4;
  }

  /* đường đi: A* trên lưới 0,5 */
  nav() {
    if (this.grid) return this.grid; const { x0, x1, z0, z1 } = this.b, s = .5, w = Math.round((x1 - x0) / s), h = Math.round((z1 - z0) / s), a = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + .5) * s, z = z0 + (j + .5) * s; if (!this.inRoom(x, z)) { a[j * w + i] = 1; continue; } for (const it of this.items) { if (ASSETS[it.type].flat) continue; const [iw, id] = this.dims(it); if (Math.abs(x - it.x) < iw / 2 + .3 && Math.abs(z - it.z) < id / 2 + .3) { a[j * w + i] = 1; break; } } }
    return this.grid = { w, h, a, s, x0, z0 };
  }
  route(p, q) {
    const G = this.nav(), { w, h, a, s, x0, z0 } = G, near = v => { let b = null, bd = 1e9; for (let k = 0; k < a.length; k++) if (!a[k]) { const d = Math.hypot(x0 + (k % w + .5) * s - v.x, z0 + ((k / w | 0) + .5) * s - v.z); if (d < bd) { bd = d; b = k; } } return b; };
    const A = near(p), B = near(q); if (A === null || B === null) return [q.clone()]; const bx = B % w, bz = B / w | 0, H = k => Math.hypot(k % w - bx, (k / w | 0) - bz), G0 = new Map([[A, 0]]), from = new Map(), open = [[H(A), A]];
    while (open.length) { let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [, k] = open.splice(m, 1)[0]; if (k === B) break; const x = k % w, z = k / w | 0; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const nx = x + dx, nz = z + dz, n = nz * w + nx; if (nx < 0 || nz < 0 || nx >= w || nz >= h || a[n] || (dx && dz && (a[z * w + nx] || a[nz * w + x]))) continue; const c = G0.get(k) + Math.hypot(dx, dz); if (c < (G0.get(n) ?? 1e9)) { G0.set(n, c); from.set(n, k); open.push([c + H(n), n]); } } }
    if (A !== B && !from.has(B)) return [q.clone()]; const o = [q.clone()]; for (let k = B; k !== A && k !== undefined; k = from.get(k)) o.unshift(V(x0 + (k % w + .5) * s, 0, z0 + ((k / w | 0) + .5) * s));
    return o.filter((v, i) => i === 0 || i >= o.length - 2 || i % 2 === 0);
  }

  /* nhân vật */
  setAgents(list) { this.gAgents.clear(); this.agents = []; list.forEach((a, i) => { const o = makeAgent(a); o.traverse(c => c.userData.agent = a.id); this.gAgents.add(o); const ag = { ...a, o, path: [], pose: 'idle', yaw: .8, step: -1, wait: 0, i }; o.position.set(this.b.x0 + 3 + i * 1.2, 0, this.b.z1 - 2); this.agents.push(ag); this.next(ag, true); }); }
  spot(type, by) { const c = []; for (const it of this.items.filter(i => i.type === type)) (ASSETS[type].slots || []).forEach((s, k) => { const id = it.id + k; if (!this.agents.some(a => a !== by && a.slot === id)) c.push({ id, it, s }); }); return c[0]; }
  /* plan: [món đồ, câu mô tả, số giây, tư thế?] */
  next(ag, now) {
    if (!ag.plan?.length) return; for (let n = 0; n < ag.plan.length; n++) { ag.step = (ag.step + 1) % ag.plan.length; const [type, say, sec, pose] = ag.plan[ag.step], f = this.spot(type, ag) || (n === ag.plan.length - 1 && !ag.slot && ['pouf', 'sofa', 'table', 'whiteboard', 'design'].map(t => this.spot(t, ag)).find(Boolean)); if (!f) continue; const { it, s, id } = f, a = it.rot * Math.PI / 2, p = V(it.x + s.x * Math.cos(a) + s.z * Math.sin(a), 0, it.z - s.x * Math.sin(a) + s.z * Math.cos(a)); ag.slot = id; ag.say = say; ag.wait = sec; ag.end = { p, y: s.y || 0, yaw: s.r + a, pose: pose || s.pose }; if (now || still) { ag.o.position.set(p.x, s.y || 0, p.z); ag.yaw = ag.end.yaw; ag.path = []; ag.pose = ag.end.pose; } else ag.path = this.route(ag.o.position, p); this.on.step?.(ag); return; } ag.wait = 4;
  }
  update(dt) {
    if (this.mode === 'live') for (const a of this.agents) {
      const o = a.o; if (a.path.length) { const q = a.path[0], dx = q.x - o.position.x, dz = q.z - o.position.z, d = Math.hypot(dx, dz), v = 1.9 * dt; a.pose = 'walk'; const near = a.path.length === 1 && d < .9; o.position.y += ((near ? a.end.y : 0) - o.position.y) * Math.min(1, dt * 7); if (d <= v) { o.position.x = q.x; o.position.z = q.z; a.path.shift(); if (!a.path.length) { a.pose = a.end.pose; } } else { o.position.x += dx / d * v; o.position.z += dz / d * v; a.want = Math.atan2(dx, dz); } }
      else { a.want = a.end?.yaw ?? a.yaw; if (a.end) o.position.y += (a.end.y - o.position.y) * Math.min(1, dt * 8); if (!a.hold && (a.wait -= dt) < 0) this.next(a); }
      let e = (a.want ?? a.yaw) - a.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); a.yaw += e * Math.min(1, dt * 9); o.rotation.y = a.yaw; poseAgent(o, a.pose, this.time + a.i * 1.7, still);
    }
    for (const it of this.items) if (it.type === 'gate') { const o = this.objs.get(it.id), [a, b] = o.userData.doors, t = this.gateOpen ? 1.45 : 0; a.rotation.y += (-t - a.rotation.y) * Math.min(1, dt * 6); b.rotation.y += (t - b.rotation.y) * Math.min(1, dt * 6); const c = this.gateOpen ? '#25B06A' : '#E23B3B'; o.userData.lamp.color.set(c); o.userData.lamp.emissive.set(c); }
    this.mark(); this.layTags();
  }
  /* nhãn nổi trên nhân vật hoặc đồ vật */
  layTags() {
    const L = []; if (this.mode === 'live' && this.show !== 'none') { if (this.show === 'items') for (const it of this.items) { const a = ASSETS[it.type]; if (a.page) L.push([it.id, V(it.x, a.h + .25, it.z), `<b>${a.name}</b><span>${a.fn}</span>`, `data-obj="${it.type}"`, a.page === 'gate' ? 'var(--red)' : 'var(--pri)']); } else for (const a of this.agents) { if (this.only && !this.only.includes(a.id)) continue; const p = a.o.position; L.push([a.id, V(p.x, p.y + a.o.userData.top + .22, p.z), `<b>${a.name}</b><span>${a.pose === 'walk' ? 'Đang di chuyển' : a.say}</span>`, `data-agent="${a.id}" ${this.only || ['wait', 'stuck'].includes(a.pose) ? '' : 'data-short'}`, { ok: 'var(--ok)', wait: 'var(--warn)', bad: 'var(--red)', off: 'var(--faint)' }[a.pose === 'wait' ? 'wait' : a.pose === 'stuck' ? 'bad' : a.pose === 'sit' ? 'off' : 'ok']]); } }
    const keep = new Set(), [w, h] = this.size(), pos = [];
    for (const [id, v, html, attr, col] of L) { keep.add(id); let e = this.tagEls.get(id); if (!e) { e = document.createElement('div'); this.tags.append(e); this.tagEls.set(id, e); } const k = html + attr + col; if (e._k !== k) { e._k = k; e.innerHTML = `<button class="tag" ${attr}><i style="background:${col}"></i>${html}</button>`; e._w = 0; } if (!e._w) { e._w = e.firstChild.offsetWidth; e._h = e.firstChild.offsetHeight; } const [x, y] = this.px(v); pos.push({ e, x: clamp(x, e._w / 2 + 6, w - e._w / 2 - 6), y, w: e._w, h: e._h }); }
    pos.sort((a, b) => b.y - a.y); for (let i = 0; i < pos.length; i++) { for (let j = 0; j < i; j++) { const a = pos[i], b = pos[j]; if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 4 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 4) a.y = b.y - (a.h + b.h) / 2 - 5; } const p = pos[i]; p.e._y = p.e._y === undefined ? p.y : p.e._y + (p.y - p.e._y) * .35; p.e.style.transform = `translate(${p.x.toFixed(1)}px,${p.e._y.toFixed(1)}px)`; }
    for (const [id, e] of this.tagEls) if (!keep.has(id)) { e.remove(); this.tagEls.delete(id); }
    if (this.tool) { const it = this.cur(); this.tool.hidden = !it || this.mode !== 'edit' || !!this.drag; if (it) { const [x, y] = this.px(V(it.x, ASSETS[it.type].h + .3, it.z)); this.tool.style.transform = `translate(${x}px,${Math.max(y, 60)}px)`; } }
  }
  /* chuột: kéo nền để xoay, kéo món đồ để dời, lăn để phóng */
  bind() {
    const cv = this.cv; cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); const d = this.drag = { x: e.clientX, y: e.clientY, az: this.g.az, el: this.g.el, moved: false };
      if (this.mode === 'edit') { const hit = this.ray(e).intersectObjects(this.gItems.children, true).map(h => this.items.find(i => i.id === h.object.userData.item)); const it = hit.find(i => !ASSETS[i.type].flat) || hit[0]; if (it) { const p = this.ground(e); d.item = it; d.ox = it.x - p.x; d.oz = it.z - p.z; d.from = JSON.stringify([this.items, this.cells]); d.bx = it.x; d.bz = it.z; } if (this.sel !== (it?.id ?? null)) { this.sel = it?.id ?? null; this.on.change?.(); } }
    });
    cv.addEventListener('pointermove', e => {
      const d = this.drag; if (!d) { const h = this.mode === 'rooms' ? this.ray(e).intersectObjects(this.gEdit.children, true)[0]?.object : null; if (this.mode === 'rooms') { this.gEdit.children.forEach(m => m.material.opacity = .13); const m = h && (h.userData.cell ? h : h.parent); if (m) m.material.opacity = .32; cv.style.cursor = m ? 'pointer' : ''; } else cv.style.cursor = this.pick(e) ? 'pointer' : ''; return; }
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return; d.moved = true;
      if (d.item) { const p = this.ground(e); d.item.x = Math.round((p.x + d.ox) * 4) / 4; d.item.z = Math.round((p.z + d.oz) * 4) / 4; const o = this.objs.get(d.item.id); o.position.x = d.item.x; o.position.z = d.item.z; }
      else { this.g.az = clamp(d.az - (e.clientX - d.x) * .005, .15, 1.42); this.g.el = clamp(d.el + (e.clientY - d.y) * .004, .3, 1.2); }
    });
    const up = e => {
      const d = this.drag; this.drag = null; if (!d) return;
      if (d.item && d.moved) { if (this.clash(d.item)) { d.item.x = d.bx; d.item.z = d.bz; this.on.bad?.(); } else this.hist.push(d.from); const o = this.objs.get(d.item.id); o.position.x = d.item.x; o.position.z = d.item.z; this.grid = null; this.on.change?.(); }
      if (!d.moved && this.mode === 'rooms') { const h = this.ray(e).intersectObjects(this.gEdit.children, true)[0]?.object, m = h && (h.userData.cell ? h : h.parent); if (m) this.grow(m.userData.cell); }
      if (!d.moved && this.mode === 'live') { const k = this.pick(e); if (k) this.on.pick?.(k); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => this.drag = null);
    this.root.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .01)); }, { passive: false });
  }
  zoom(k) { this.g.zoom = clamp(this.g.zoom * k, .6, 4); }
  pick(e) { const h = this.ray(e).intersectObjects([...(this.gAgents.visible ? this.gAgents.children : []), ...this.gItems.children], true).map(h => h.object.userData).find(u => u.agent || !ASSETS[this.items.find(i => i.id === u.item)?.type]?.flat); if (!h) return null; if (h.agent) return { agent: h.agent }; const t = this.items.find(i => i.id === h.item).type; return this.mode === 'edit' || ASSETS[t].page ? { item: t } : null; }
}

/* ---------- bệ xoay: xem một nhân vật hoặc một món đồ ---------- */
export class Turntable extends View {
  constructor() { super(); this.g.el = this.c.el = .3; this.g.az = this.c.az = .45; this.disc = cyl(1, 1, .06, M.white, 0, -.031, 0, 72); this.scene.add(this.disc); this.sun(V(0, 0, 0), 4); this.auto = !still; this.root.addEventListener('pointerdown', e => { this.root.setPointerCapture(e.pointerId); this.d = [e.clientX, e.clientY, this.g.az, this.g.el]; this.auto = false; }); this.root.addEventListener('pointermove', e => { if (this.d) { this.g.az = this.d[2] - (e.clientX - this.d[0]) * .01; this.g.el = clamp(this.d[3] + (e.clientY - this.d[1]) * .006, .05, 1.2); } }); this.root.addEventListener('pointerup', () => this.d = null); }
  agent(a) { this.set(makeAgent(a), 1.5, 1.05, 1.42); this.isAgent = true; }
  asset(type, scale = 1, side = 0) {
    const a = ASSETS[type], o = new THREE.Group(), m = a.make(), [w, d] = a.size; m.scale.setScalar(scale); o.add(m); this.isAgent = false;
    const f = new THREE.Mesh(new THREE.BoxGeometry(w * scale + .1, .02, d * scale + .1), new THREE.MeshBasicMaterial({ color: '#2F7BFF', transparent: true, opacity: .22 })); f.position.y = .012; o.add(f);
    const g = makeAgent({ shape: 'grain', color: '#EDE3D0' }); poseAgent(g, 'idle', 0, true); const q = [[0, 1, Math.PI], [0, -1, 0], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]][side]; g.position.set(q[0] * (w * scale / 2 + .85), 0, q[1] * (d * scale / 2 + .85)); g.rotation.y = q[2]; o.add(g); const r = cyl(.62, .62, .02, new THREE.MeshBasicMaterial({ color: '#2F7BFF', transparent: true, opacity: .3 }), g.position.x, .014, g.position.z, 48); r.castShadow = false; o.add(r);
    this.base = [1.05, .5, .4, -.3][side]; this.swing = .16; if (this.side !== side) { this.side = side; this.auto = !still; this.g.az = this.base; } this.set(o, 2.7, .85, 2.35);
  }
  set(o, r, y, span) { if (this.o) this.scene.remove(this.o); this.o = o; this.scene.add(o); this.disc.scale.set(r, 1, r); this.g.t.set(0, y, 0); this.g.span = span; if (!this.init) { this.init = this.snap = true; } }
  update(dt) { if (this.isAgent && this.o) poseAgent(this.o, this.pose || 'wave', this.time, still); if (this.auto) this.g.az = (this.base ?? .3) + Math.sin(this.time * .5) * (this.swing ?? .5); }
}
