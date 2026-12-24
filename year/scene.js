// The 3D world of the recap: one voxel shaft you fall down, a set piece per chapter, and the player's avatar at the end.
import * as THREE from './lib/three.module.min.js';
import { Mob, Sparks, TEX, bake, blockCube, blockParts, item, itemMat, known, loadModels } from './mobs.js';

export const GAP = 46;               // blocks between chapters
const R = 13, FRONT = 9;             // shaft radius, camera distance from its axis
export const PX = 1 / 16;
const V = THREE.Vector3;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fold = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
  const c = (a, b, d) => hash(i + a, j + b, k + d);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w); };

// Strata: fog, light and which blocks make the wall. `mix` is [texture, weight].
export const LAYERS = {
  sky:     { fog: 0x7fb4e6, far: 120, amb: 2.5, lamp: 0x000000, sky: 0xffffff, ground: 0x9fc4e8 },
  surface: { fog: 0x8fbfe8, far: 80, amb: 2.2, lamp: 0xffe2b0, sky: 0xffffff, ground: 0x8a9a78, mix: [['dirt', 5], ['stone', 3], ['andesite', 1]] },
  stone:   { fog: 0x23272c, far: 46, amb: 1.0, lamp: 0xffd9a0, sky: 0xcfdcec, ground: 0x4c4742, mix: [['stone', 9], ['andesite', 2], ['diorite', 1], ['granite', 1], ['coal_ore', .5], ['iron_ore', .35], ['copper_ore', .3]] },
  deep:    { fog: 0x101318, far: 42, amb: .75, lamp: 0xbfe9ff, sky: 0xaec6e0, ground: 0x2b2e36, mix: [['deepslate', 9], ['tuff', 1.6], ['deepslate_diamond_ore', .55], ['deepslate_redstone_ore', .4], ['deepslate_gold_ore', .4], ['deepslate_lapis_ore', .3], ['deepslate_emerald_ore', .15]] },
  nether:  { fog: 0x3a0f0c, far: 44, amb: 1.25, lamp: 0xff8a3c, sky: 0xffb48a, ground: 0x7a1f10, mix: [['netherrack', 10], ['nether_quartz_ore', .5], ['nether_gold_ore', .35], ['magma', .4], ['glowstone', .12]] },
  bastion: { fog: 0x1c1113, far: 42, amb: 1.0, lamp: 0xffa25a, sky: 0xe8b8a0, ground: 0x46201a, mix: [['blackstone', 6], ['basalt_side', 4], ['polished_blackstone_bricks', 1.2], ['magma', .3], ['gold_block', .08]] },
  soul:    { fog: 0x0d1a22, far: 40, amb: .85, lamp: 0x6fe0ff, sky: 0x9fd4e8, ground: 0x2a2520, mix: [['soul_sand', 5], ['basalt_side', 4], ['blackstone', 2]] },
  sculk:   { fog: 0x03161a, far: 40, amb: .6, lamp: 0x27e0d0, sky: 0x4fc7c4, ground: 0x04262b, mix: [['sculk', 12], ['deepslate', 2], ['sculk_catalyst_top', .3]] },
  flight:  { fog: 0x1a1030, far: 90, amb: 1.5, lamp: 0xc9a4ff, sky: 0xe5d4ff, ground: 0x3a2a5a },
  end:     { fog: 0x120d1c, far: 90, amb: 1.25, lamp: 0xe6c7ff, sky: 0xf2e6ff, ground: 0x4c4360 },
};
// What hangs in the air of each layer: colour, drift per second, size, sway, share of the pool.
const AIR = { sky: [0xffffff, .3, .05, .8, .35], surface: [0xa8d060, -1.3, .15, 1.6, .5], stone: [0xd8ccb4, .15, .045, .5, .8], deep: [0x8ff0ff, .35, .05, .4, .7], nether: [0xff8a2a, 2.1, .085, .9, 1], bastion: [0xffb04a, 2.8, .07, .9, .8], soul: [0x5fe8ff, 1.5, .08, .8, .8], sculk: [0x35d6cc, .8, .07, .6, .8], flight: [0xe9dcff, -.6, .06, .5, .7], end: [0xc77dff, .7, .09, 1, .9] };
const FACES = { grass: 'grass', grass_block_side: 'grass', ancient_debris_side: 'debris', basalt_side: 'basalt', dark_oak_log: 'log', purpur_pillar: 'pillar' };      // blocks whose sides differ
const GLOW = { magma: 0xff5a14, glowstone: 0xffc36b, sculk_catalyst_top: 0x1fd6c8 };
export const BOX = new THREE.BoxGeometry(1, 1, 1);
const loader = new THREE.TextureLoader();
const texCache = new Map();
export const pixel = (url) => {
  if (!texCache.has(url)) texCache.set(url, new Promise((ok) => loader.load(url, (t) => {
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.colorSpace = THREE.SRGBColorSpace;
    const im = t.image; if (im.height > im.width && im.width <= 32) { t.repeat.y = im.width / im.height; t.offset.y = 1 - t.repeat.y; }  // animated textures: first frame
    ok(t);
  }, undefined, () => ok(null))));
  return texCache.get(url);
};

/* ---------- avatars ---------- */
function part(w, h, d, u, v, H, grow = 0) {
  const g = new THREE.BoxGeometry((w + grow) * PX, (h + grow) * PX, (d + grow) * PX), uv = g.attributes.uv;
  const faces = [[u + d + w, v + d, d, h], [u, v + d, d, h], [u + d, v, w, d], [u + d + w, v, w, d], [u + d, v + d, w, h], [u + 2 * d + w, v + d, w, h]]; // +x -x +y -y +z -z
  faces.forEach(([x, y, fw, fh], i) => {
    const a = x / 64, b = (x + fw) / 64, t = 1 - y / H, s = 1 - (y + fh) / H;
    [[a, t], [b, t], [a, s], [b, s]].forEach(([p, q], k) => uv.setXY(i * 4 + k, p, q));
  });
  return g;
}
export class Avatar {
  constructor(tex, slim, headOnly = false) {
    this.root = new THREE.Group();
    const H = tex.image.height, old = H === 32, mat = new THREE.MeshLambertMaterial({ map: tex }), over = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: .1, side: THREE.DoubleSide });
    this.mats = [mat, over];
    const joint = (x, y, z, geo, dy, hat) => { const j = new THREE.Group(); j.position.set(x * PX, y * PX, z * PX); for (const [g, m] of [[geo, mat], [hat, over]]) if (g) { const o = new THREE.Mesh(g, m); o.position.y = dy * PX; j.add(o); } this.root.add(j); return j; };
    this.head = joint(0, headOnly ? -4 : 24, 0, part(8, 8, 8, 0, 0, H), 4, part(8, 8, 8, 32, 0, H, 1));
    if (headOnly) return;
    const a = slim ? 3 : 4;
    this.body = joint(0, 24, 0, part(8, 12, 4, 16, 16, H), -6, old ? null : part(8, 12, 4, 16, 32, H, .5));
    this.armR = joint(-(4 + a / 2), 22, 0, part(a, 12, 4, 40, 16, H), -4, old ? null : part(a, 12, 4, 40, 32, H, .5));
    this.armL = joint(4 + a / 2, 22, 0, old ? part(a, 12, 4, 40, 16, H) : part(a, 12, 4, 32, 48, H), -4, old ? null : part(a, 12, 4, 48, 48, H, .5));
    this.legR = joint(-2, 12, 0, part(4, 12, 4, 0, 16, H), -6, old ? null : part(4, 12, 4, 0, 32, H, .5));
    this.legL = joint(2, 12, 0, old ? part(4, 12, 4, 0, 16, H) : part(4, 12, 4, 16, 48, H), -6, old ? null : part(4, 12, 4, 0, 48, H, .5));
    this.pose = {}; this.name = 'idle';
  }
  // Puts a thing in the right hand; it stays an arm's length away from the palm, like in the game.
  hold(geo, { size = .95, tool = true } = {}) {
    if (this.tool) this.tool.removeFromParent(); this.tool = null; if (!geo) return this;
    const m = new THREE.Mesh(geo, itemMat), turn = new THREE.Group(), out = this.tool = new THREE.Group(); m.scale.setScalar(size); m.position.set(size * (tool ? .3 : .1), size * (tool ? .3 : .1), 0); turn.rotation.y = -Math.PI / 2; turn.add(m); out.rotation.x = tool ? .85 : .3; out.position.set(0, -9.5 * PX, 1.5 * PX); out.add(turn); this.armR.add(out); return this;
  }
  wings(tex) { this.elytra = new Mob('elytra', tex, { centre: false }); this.elytra.root.position.set(0, 24 * PX, -2.2 * PX); this.root.add(this.elytra.root); return this; }
  // A full set of armour over the skin: `a` is the outer sheet, `b` the leggings.
  armor(a, b) {
    const [A, B] = [a, b].map((map) => new THREE.MeshLambertMaterial({ map, alphaTest: .1, side: THREE.DoubleSide })), on = (j, g, m, dy) => { const o = new THREE.Mesh(g, m); o.position.y = dy * PX; j.add(o); };
    on(this.head, part(8, 8, 8, 0, 0, 32, 2), A, 4); on(this.body, part(8, 12, 4, 16, 16, 32, 2.04), A, -6); on(this.body, part(8, 12, 4, 16, 16, 32, 1), B, -6);
    for (const j of [this.armR, this.armL]) on(j, part(4, 12, 4, 40, 16, 32, 2), A, -4); for (const j of [this.legR, this.legL]) { on(j, part(4, 12, 4, 0, 16, 32, 2), A, -6); on(j, part(4, 12, 4, 0, 16, 32, 1), B, -6); } return this;
  }
  tint(c) { for (const m of this.mats) m.color.lerp(new THREE.Color(c), .12); }
  // Named poses blended every frame. Angles in radians.
  animate(name, t, dt) {
    const s = Math.sin, P = { hx: 0, hy: 0, ax: 0, az: .06, bx: 0, bz: -.06, lx: 0, mx: 0, rx: 0, rz: 0, y: 0, lz: 0, mz: 0, sn: 0, by: 0, bz2: 0 };
    if (name === 'idle') { P.hy = s(t * .7) * .25; P.az = .07 + s(t * 1.6) * .03; P.bz = -.07 - s(t * 1.6) * .03; P.y = s(t * 1.6) * .012; }
    if (name === 'wave') { P.az = 2.55 + s(t * 7) * .28; P.az *= -1; P.hy = .12; P.hx = -.08; P.bz = .06; }
    if (name === 'walk') { const w = s(t * 6) * .75; P.ax = w; P.bx = -w; P.lx = -w; P.mx = w; P.y = Math.abs(s(t * 6)) * .05; }
    if (name === 'mine') { const w = (t * 2.6) % 1, k = w < .45 ? s(w / .45 * Math.PI / 2) : 1 - (w - .45) / .55; P.ax = -2.5 + k * 1.7; P.hx = .3; P.lx = -.12; P.mx = .16; P.bx = -.3; }
    if (name === 'fight') { const w = s(t * 9); P.ax = -1.45 + w * .55; P.az = w * .25; P.bx = -.6; P.lx = -.45; P.mx = .5; P.hy = -.2; P.y = Math.abs(s(t * 4.5)) * .06; }
    if (name === 'fall') { P.rz = 1.45; P.y = -.2; P.az = -.5; P.bz = .5; P.lz = -.15; P.mz = .15; P.hx = .3; }
    if (name === 'fly') { P.rx = 1.35; P.ax = .25; P.bx = .25; P.az = -.3; P.bz = .3; P.hx = -1.0; P.y = .5 + s(t * 1.4) * .16; P.rz = s(t * .9) * .22; P.lx = .08 + s(t * 8) * .04; P.mx = .08 - s(t * 8) * .04; }
    if (name === 'cheer') { const b = Math.abs(s(t * 5)); P.az = -2.6 - b * .3; P.bz = 2.6 + b * .3; P.y = b * .28; P.hx = -.2; }
    if (name === 'run') { const w = s(t * 11) * 1.05; P.ax = w; P.bx = -w; P.lx = -w; P.mx = w; P.y = Math.abs(s(t * 11)) * .1; P.rx = .14; P.hx = -.1; }
    if (name === 'sneak') { const w = s(t * 3.2) * .45; P.sn = 1; P.ax = .4 + w; P.bx = .4 - w; P.lx = -w; P.mx = w; P.hy = s(t * .9) * .5; }
    if (name === 'crawl') { const w = s(t * 5); P.rx = 1.46; P.y = .16; P.ax = -2.5 + w * .5; P.bx = -2.5 - w * .5; P.az = .25; P.bz = -.25; P.hx = -1.1; P.lz = -.12 - w * .1; P.mz = .12 - w * .1; }
    if (name === 'sit') { P.lx = P.mx = -1.42; P.lz = -.18; P.mz = .18; P.y = -.62; P.ax = -.35; P.bx = -.35; P.hy = s(t * .8) * .3; }
    if (name === 'eat') { P.lx = P.mx = -1.42; P.lz = -.18; P.mz = .18; P.y = -.62; P.ax = -1.5 + s(t * 14) * .12; P.az = -.35; P.bx = -.35; P.hx = .15 + s(t * 14) * .05; }
    if (name === 'carry') { P.ax = P.bx = -2.95 + s(t * 2) * .05; P.az = -.12; P.bz = .12; P.hx = -.25; P.y = Math.abs(s(t * 3)) * .04; }
    if (name === 'give') { P.ax = P.bx = -1.4 + s(t * 2) * .08; P.az = .12; P.bz = -.12; P.hx = .12; }
    if (name === 'build') { const w = s(t * 7.85); P.ax = -1.1 + w * .5; P.hx = .55; P.bx = -.2; }
    if (name === 'air') { P.ax = P.bx = -.4; P.az = -2.2 + s(t * 20) * .3; P.bz = 2.2 - s(t * 20) * .3; P.lx = s(t * 14) * .7; P.mx = -s(t * 14) * .7; P.hx = -.3; }
    if (name === 'dance') { const w = s(t * 7), v = s(t * 3.5); P.az = -1.5 + w * .9; P.bz = 1.5 + w * .9; P.by = v * .35; P.hy = v * .5; P.rz = v * .1; P.y = Math.abs(w) * .1; P.lz = -.1; P.mz = .1; }
    if (name === 'five') { P.ax = -2.6; P.az = .1; P.y = .32; P.hx = -.15; P.bx = .4; P.lx = -.3; P.mx = .4; }
    if (name === 'cast') { P.ax = P.bx = -1.55; P.az = -.55 + s(t * 3) * .15; P.bz = .55 - s(t * 3) * .15; P.hx = -.2; P.y = .12 + s(t * 2) * .08; P.lz = -.06; P.mz = .06; }
    const k = 1 - Math.exp(-dt * (name === 'five' ? 18 : 9)), q = this.pose;
    for (const n in P) q[n] = lerp(q[n] ?? P[n], P[n], k);
    this.head.rotation.set(q.hx, q.hy, 0); this.armR.rotation.set(q.ax, 0, q.az); this.armL.rotation.set(q.bx, 0, q.bz);
    this.legR.rotation.set(q.lx, 0, q.lz); this.legL.rotation.set(q.mx, 0, q.mz); this.root.rotation.x = q.rx; this.root.rotation.z = q.rz;
    const n = q.sn; this.body.rotation.set(.5 * n, q.by, 0); this.body.position.y = (24 - 3.2 * n) * PX; this.head.position.y = (24 - 4.2 * n) * PX; this.armR.position.y = this.armL.position.y = (22 - 3.2 * n) * PX; this.legR.position.z = this.legL.position.z = -4 * n * PX;
    if (this.elytra) { this.spread = lerp(this.spread ?? 0, name === 'fly' ? 1 : 0, k); const e = this.elytra, f = s(t * 9) * .07 * this.spread; e.rot('left_wing', .1 * this.spread, 0, -(.95 * this.spread + f)); e.rot('right_wing', .1 * this.spread, 0, .95 * this.spread + f); }
    this.root.position.y = (this.baseY || 0) + q.y;
  }
}

/* ---------- world ---------- */
export class World {
  constructor(canvas, data, order, still) {
    this.data = data; this.order = order; this.still = still;      // order: [{id, layer}] top to bottom
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 1.75));
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0x7fb4e6, 4, 120); this.scene.background = new THREE.Color(0x7fb4e6);
    this.cam = new THREE.PerspectiveCamera(58, 1, .1, 260);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 2); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.2); this.sun.position.set(4, 9, 7); this.scene.add(this.sun, this.sun.target);
    this.lamp = new THREE.PointLight(0xffd9a0, 0, 40, 1.3); this.scene.add(this.lamp);
    this.groups = order.map((o, i) => { const g = new THREE.Group(); g.position.y = -i * GAP; this.scene.add(g); return g; });
    this.pieces = {}; this.sets = []; this.tags = []; this.note = null; this.pos = 0; this.speed = 0; this.mouse = [0, 0]; this.t = 0; this.shake = 0; this.dummy = new THREE.Object3D(); this.col = new THREE.Color(); this.ray = new THREE.Raycaster(); this.airY = 0; this.sparks = new Sparks(this.scene);
    this.air = this.inst(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), 230, this.scene);
    this.resize(); addEventListener('resize', () => this.resize());
    const aim = (e) => { this.aimed = true; this.mouse = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, drop = () => { const d = this.drag; if (d) { d.o.y += d.dx; d.o.x += d.dy; } this.drag = null; };
    addEventListener('pointermove', (e) => { aim(e); const d = this.drag; if (!d) return; const k = 5.2 / Math.min(innerWidth, innerHeight); d.dx += (e.clientX - d.x) * k; if (e.pointerType === 'mouse') d.dy += (e.clientY - d.y) * k; d.way += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y); d.moved = d.way > 6; d.x = e.clientX; d.y = e.clientY; }, { passive: true });
    // a drag turns the net on the screen; a finger that goes up or down still scrolls the page
    addEventListener('pointerdown', (e) => { aim(e); if (this.orb && e.button === 0 && !e.target.closest?.('button,a,input,select')) this.drag = { o: this.orb, x: e.clientX, y: e.clientY, dx: 0, dy: 0, way: 0, moved: false }; });
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 74 : 58; this.cam.updateProjectionMatrix();
    this.wide = w / h > 1.1; this.side = this.wide ? Math.min(6, w / h * 3.1) : 0;
  }
  // Moves a set piece away from the text: beside it on a wide screen, above it on a phone.
  place(g, side) { g.position.x = side * this.side; g.position.y = this.wide ? 0 : 4.2; const k = this.wide ? 1 : .68; g.scale.setScalar(k); }

  async mats(names) { const m = {}; await Promise.all(names.map(async (n) => { const t = await pixel(FACES[n] ? `tex/model/${FACES[n]}.png` : `tex/${n}.png`); m[n] = new THREE.MeshLambertMaterial({ map: t, color: 0xffffff, ...(GLOW[n] ? { emissive: GLOW[n], emissiveMap: t, emissiveIntensity: .9 } : {}) }); m[n].geo = FACES[n] ? blockCube(FACES[n]) : BOX; })); return m; }
  inst(mat, n, parent) { const m = new THREE.InstancedMesh(mat.geo || BOX, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(m); return m; }
  cube(k, g, s = 1) { const m = new THREE.Mesh(this.m[k].geo, this.m[k]); m.scale.setScalar(s); g.add(m); return m; }
  // A block with a model of its own (an egg, a beacon): it stands on y = 0. `parts` are its pieces, bottom last.
  block(k, g, s = 1) { const o = new THREE.Group(), mat = this.bm[k]; o.parts = blockParts(k).map((q) => { const m = new THREE.Mesh(q, mat); o.add(m); return m; }); o.scale.setScalar(s); g.add(o); return o; }
  // Ground made of cells: under grass there is dirt.
  ground(mat, l, g, shade) { const has = new Set(l.map((q) => q.join())), top = (q) => mat !== this.m.grass || !has.has([q[0], q[1] + 1, q[2]].join()); let first = null; for (const [a, L] of [[mat, l.filter(top)], [this.m.dirt, l.filter((q) => !top(q))]]) if (L.length) { const m = this.inst(a, L.length, g); L.forEach((q, i) => { this.put(m, i, ...q); m.setColorAt(i, this.col.setScalar(shade(i, q))); }); first ??= m; } first.cells = l; return first; }
  put(m, i, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) { const d = this.dummy; d.position.set(x, y, z); d.rotation.set(rx, ry, rz); if (Array.isArray(s)) d.scale.set(...s); else d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
  async mobTex(k) { return pixel(`tex/mob/${TEX[k] || k}.png`); }
  async loadMob(k) { if (known(k)) (this.mt ??= {})[k] ??= await this.mobTex(k); return known(k); }
  mob(k, o) { return new Mob(k, this.mt[k], o); }
  // A player standing somewhere in the shaft: `wrap` places it, `animate` moves it.
  actor(who, g, { scale = 1.3, tool, wings } = {}) {
    const p = typeof who === 'string' ? this.data.players.find((q) => q.name === who) : who, a = new Avatar(this.heads[this.data.players.indexOf(p)], p.slim); a.p = p; a.wrap = new THREE.Group(); a.wrap.add(a.root); a.wrap.scale.setScalar(scale); g.add(a.wrap);
    if (tool) a.hold(this.items[tool]); if (wings) a.wings(this.mt.elytra); return a;
  }
  // The centre of a set piece in world space, to throw sparks from.
  spot(o, x = 0, y = 0, z = 0) { return o.localToWorld(new V(x, y, z)); }
  async skin(p) { return pixel(`skins/${encodeURIComponent(p.skinFile)}.png`); }

  async build(progress) {
    const names = new Set(['grass', 'dark_oak_log', 'purpur_pillar', 'iron_block', 'grass_block_side', 'gold_block', 'diamond_block', 'obsidian', 'crying_obsidian', 'end_stone', 'purpur_block', 'glowstone', 'bedrock', 'diamond_ore', 'ancient_debris_side', 'emerald_ore', 'gold_ore', 'nether_quartz_ore', 'cobblestone', 'deepslate_tiles', 'cobbled_deepslate', 'dark_oak_planks', 'blackstone', 'soul_sand', 'sculk', 'polished_blackstone_bricks']);
    for (const l of Object.values(LAYERS)) for (const [n] of l.mix || []) names.add(n);
    const things = ['heart_container', 'heart_full', 'heart_half', 'fire_charge', 'diamond', 'netherite_pickaxe', 'netherite_sword', 'enchanted_book', 'cake', 'totem_of_undying', ...this.data.server.trims[1].map(([k]) => `${k}_armor_trim_smithing_template`)]; this.items = {}; this.mt = {};
    await loadModels(); progress(.1); this.bm = {}; this.portal = await pixel('tex/nether_portal.png'); await Promise.all(['dragon_egg', 'sniffer_egg', 'beacon', 'enchanting_table', 'end_rod'].map(async (k) => { this.bm[k] = new THREE.MeshLambertMaterial({ map: await pixel(`tex/model/${k}.png`), alphaTest: .1, side: THREE.DoubleSide }); })); { const e = this.bm.dragon_egg; e.color.setScalar(1.7); e.emissive.set(0xffffff); e.emissiveMap = e.map; e.emissiveIntensity = 1.7; }
    await Promise.all([this.mats([...names]).then((m) => { this.m = m; }), ...things.map(async (k) => { this.items[k] = await item(`tex/item/${k}.png`); }), ...['warden', 'warden_glow', 'ghast', 'ghast_shooting', 'happy_ghast', 'ender_dragon', 'dragon_eyes', 'creeper', 'blaze', 'vex', 'bell', 'bat', 'parrot', 'elytra', 'enderman', 'zombie', 'vindicator', 'wither', 'end_crystal', 'shulker', 'silverfish', 'diamond_armor', 'diamond_legs', 'beacon_beam'].map(async (k) => { this.mt[k] = await this.mobTex(k); })]); progress(.35);
    let done = 0;
    const heads = await Promise.all(this.data.players.map(async (p) => { const t = await this.skin(p); progress(.35 + .4 * ++done / this.data.players.length); return t; }));
    this.heads = heads;
    this.walls(); progress(.85);
    for (const [i, o] of this.order.entries()) if (this['make_' + o.id]) { const g = new THREE.Group(); g.position.y = -i * GAP; this.scene.add(g); this.sets[i] = g; this.pieces[o.id] = this['make_' + o.id](g); }
    this.stage(); progress(1);
  }

  /* The shaft wall: every cell of a noisy ring around the axis, coloured by depth, with the next layer dithered in. */
  walls() {
    this.order.forEach((o, i) => {
      const L = LAYERS[o.layer]; if (!L.mix) return;
      const next = LAYERS[this.order[i + 1]?.layer], first = !LAYERS[this.order[i - 1]?.layer]?.mix, lists = {};
      const pick = (mix, h) => { const sum = mix.reduce((a, b) => a + b[1], 0); let k = h * sum; for (const [n, w] of mix) if ((k -= w) <= 0) return n; return mix[0][0]; };
      const topY = first ? -4 : GAP / 2;
      for (let y = Math.floor(topY); y > -GAP / 2; y--) {
        const wy = y - i * GAP;
        for (let x = -R - 6; x <= R + 6; x++) for (let z = -R - 6; z <= 6; z++) {
          const d = Math.hypot(x, z), rim = first ? Math.max(0, y + 10) * .8 : 0, edge = R - 2 + rim + fold(x * .16 + 40, wy * .12 + 900, z * .16 + 40) * 5.2;
          if (d < edge || d > edge + 1.45) continue;
          const h = hash(x, wy, z), blend = next?.mix && y < -GAP / 2 + 9 ? (9 - (y + GAP / 2)) / 9 : 0;
          const n = first && y === topY ? 'grass_block_side' : pick(blend > hash(z, wy, x) ? next.mix : L.mix, h);
          (lists[n] ??= []).push([x, y, z, .62 + hash(x + 9, wy, z) * .5]);
        }
      }
      if (first) for (let x = -34; x <= 34; x++) for (let z = -40; z <= 4; z++) {          // the ground around the hole
        const d = Math.hypot(x, z); if (d < R + 4 || d > 42) continue;
        (lists.grass ??= []).push([x, topY + Math.round(fold(x * .09, 3, z * .09) * 3 - 1), z, .75 + hash(x, 1, z) * .35]);
      }
      for (const [n, cells] of Object.entries(lists)) {
        const mat = this.m[n];
        const mesh = this.inst(mat, cells.length, this.groups[i]);
        cells.forEach(([x, y, z, c], k) => { this.put(mesh, k, x, y, z); mesh.setColorAt(k, this.col.setScalar(c)); });
      }
    });
  }

  /* ---- set pieces: each returns update(p, t, dt), p = 0..1 through the chapter ---- */
  make_title(g) {
    const n = 420, m = this.inst(new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .92 }), n, g), c = [];
    for (let i = 0; i < 46; i++) { const x = (hash(i, 1, 0) - .5) * 110, y = 14 - hash(i, 2, 0) * 60, z = -14 - hash(i, 3, 0) * 60; for (let k = 0; k < 9; k++) c.push([x + (hash(i, k, 4) - .5) * 13, y + (hash(i, k, 6) - .5) * 1.5, z + (hash(i, k, 5) - .5) * 9, [4 + hash(i, k, 7) * 5, 1.4, 3 + hash(i, k, 8) * 4]]); }
    const sun = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 1), new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false })); sun.position.set(20, 17, -90); g.add(sun);
    return (p, t) => { for (let i = 0; i < n; i++) { const a = c[i % c.length]; this.put(m, i, a[0] + Math.sin(t * .05 + i) * .6 + t * .25 % 6, a[1], a[2], a[3]); } m.instanceMatrix.needsUpdate = true; };
  }
  // every player's head: a loose cloud, which the next chapter sorts by race
  make_people(g) {
    const P = this.data.players; this.crowd = P.map((p, i) => { const a = new Avatar(this.heads[i], p.slim, true); a.p = p; a.root.scale.setScalar(2.1 + clamp(p.hours / 90) * 1.5); g.add(a.root); return a; });
    const known = this.data.server.races.map(([r]) => r); this.raceRows = known.slice(0, 7);
    const count = {}; this.crowd.forEach((a, i) => {
      const k = i / P.length, ang = i * 2.399963, rad = 4.6 + Math.sqrt(k) * 11;
      a.cloud = new V(Math.cos(ang) * rad * 1.25, Math.sin(ang) * rad * .72, -7 - hash(i, 5, 5) * 9);
      const row = this.raceRows.indexOf(a.p.race); a.row = row; a.slot = row < 0 ? 0 : (count[row] = (count[row] ?? -1) + 1); a.phase = hash(i, 8, 1) * 6; a.root.userData.s = a.root.scale.x;
    });
    return (p, t, dt) => {
      let best = 1, found = null; const cur = this.pos, sort = smooth((cur - 1.72) / .5), leave = smooth((cur - 2.86) / .3), W = this.wide;
      this.crowd.forEach((a, i) => {
        const o = a.root, drop = smooth((cur - .72 - i * .0016) / .3), s = a.cloud, k = W ? 1 : .55;
        let x = s.x * k, y = s.y + (1 - drop) * 34 + Math.sin(t * .9 + a.phase) * .35, z = s.z, size = 1;
        if (sort > 0) {
          const rx = W ? .1 + a.slot * .95 : -4.6 + a.slot * .8, ry = (W ? 5.4 : 8.4) - a.row * (W ? 1.75 : 1.35) - GAP, rz = W ? -4 : -7;
          const q = smooth(sort * 1.5 - i * .5 / P.length);
          if (a.row < 0) { x = lerp(x, x * 3.4, q); y = lerp(y, y * 1.5 - GAP * .4, q); z -= q * 30; size = 1 - q; } else { x = lerp(x, rx, q); y = lerp(y, ry, q); z = lerp(z, rz, q); size = lerp(1, (W ? .54 : .4) * 2.4 / a.root.userData.s, q); }
        }
        if (leave > 0) y -= leave * leave * (24 + hash(i, 3, 3) * 26);
        if (cur > .85 && cur < 2.75 && size > .3) {
          const v = this.tmp ??= new V(), dx = (v.set(x, y - GAP, z).project(this.cam).x - this.mouse[0]) * this.cam.aspect, dy = v.y + this.mouse[1], d = Math.hypot(dx, dy), near = Math.max(0, 1 - d / .3); if (d < .085 && d < best) { best = d; found = a; }
          a.push = lerp(a.push ?? 0, sort > .5 ? 0 : near, 1 - Math.exp(-dt * 8)); x += dx / (d + .05) * a.push * 1.5; y += dy / (d + .05) * a.push * 1.5; z += a.push * 1.2; if (a === this.hover) size *= 1.25;
        }
        a.spin = Math.max(0, (a.spin || 0) - dt * 1.2); o.position.set(x, y, z); o.scale.setScalar(Math.max(.001, a.root.userData.s * size));
        const look = Math.sin(t * .5 + a.phase) * .5 * (1 - sort * .8); o.rotation.set(-.05 + Math.sin(t * .7 + a.phase) * .08, look + smooth(a.spin) * 12.566, 0); o.visible = cur > .6 && cur < 3.3;
      });
      this.hover = found;
    };
  }
  // 24 days as columns of blocks, height = hours played that day
  make_days(g) {
    const box = new THREE.Group(); g.add(box); const D = this.data.server.days, max = Math.max(...D.map((d) => d[2])), best = D.findIndex((d) => d[2] === max);
    const per = 14, a = this.inst(this.m.grass, D.length, box), e = this.inst(this.m.dirt, D.length * per, box), b = this.inst(this.m.gold_block, per, box); this.dayBox = box; this.dayBest = best;
    return (p) => {
      this.place(box, .15); box.position.y -= this.wide ? 5.4 : 3.4; box.rotation.y = lerp(.38, -.2, p);
      D.forEach(([, , h], i) => { const H = h / max * 9.5 * smooth((p - .06 - i * .008) / .24), x = (i - D.length / 2 + .5) * .84;
        // whole blocks from the top down: the lowest one sinks, nothing is squeezed
        const gold = i === best, S = H > .02 ? .68 : .0001; this.put(a, i, x, H - .35, -3, gold ? .0001 : S);
        for (let k = 0; k < per; k++) { const y = H - .35 - k * .7, z = y > -.35 ? S : .0001; if (gold) this.put(b, k, x, y, -3, z); this.put(e, i * per + k, x, y, -3, gold || !k ? .0001 : z); } });
      e.instanceMatrix.needsUpdate = true; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
    };
  }
  // a dial of 24 hours, each arm as long as the hour was busy
  make_clock(g) {
    const box = new THREE.Group(); g.add(box); const C = this.data.server.clock, max = Math.max(...C), top = C.indexOf(max), per = 9;
    const dim = this.inst(this.m.deepslate, 24 * per, box), lit = this.inst(this.m.glowstone, 24 * per, box), hub = new THREE.Mesh(BOX, this.m.gold_block); box.add(hub);
    return (p, t) => {
      this.place(box, .95); box.rotation.set(-.12, .28 - p * .3, 0); const hand = smooth((p - .05) / .6) * (24 + top);
      for (let h = 0; h < 24; h++) { const ang = Math.PI / 2 - h / 24 * Math.PI * 2, n = Math.max(1, C[h] / max * per), on = hand >= 24 + h || (hand >= h && hand < h + 3);
        for (let k = 0; k < per; k++) { const s = clamp(n - k) * .46 * smooth((p + .15 - h * .003) / .16), r = 1.75 + k * .53, x = Math.cos(ang) * r, y = Math.sin(ang) * r, bump = h === top && hand > 24 + h ? 1 + Math.sin(t * 5 - k * .6) * .12 : 1;
          this.put(dim, h * per + k, x, y, 0, on ? .0001 : Math.max(.0001, s), 0, 0, ang); this.put(lit, h * per + k, x, y, on ? .12 : 0, on ? Math.max(.0001, s * bump) : .0001, 0, 0, ang); } }
      hub.rotation.set(t * .5, t * .7, 0); dim.instanceMatrix.needsUpdate = lit.instanceMatrix.needsUpdate = true;
    };
  }
  // loose blocks leave the walls and assemble into one cube
  make_mined(g) {
    const box = new THREE.Group(); g.add(box); const S = 9, n = S ** 3, kinds = ['netherrack', 'deepslate', 'stone', 'basalt_side'], T = this.data.server.topMined, sum = T.slice(0, 4).reduce((a, b) => a + b[1], 0); let acc = 0; const lim = T.slice(0, 4).map(([, v]) => (acc += v / sum) * n);
    const list = [[], [], [], []]; for (let i = 0; i < n; i++) { const x = i % S, z = Math.floor(i / S) % S, y = Math.floor(i / S / S), k = lim.findIndex((l) => i < l); const f = hash(i, 2, 9) * 6.28; list[k < 0 ? 3 : k].push([x - 4, y - 4, z - 4, i / n, Math.cos(f) * (11 + hash(i, 4, 4) * 5), (hash(i, 7, 7) - .5) * 34, Math.sin(f) * 11]); }
    const M = kinds.map((k, i) => this.inst(this.m[k], Math.max(1, list[i].length), box));
    return (p, t) => { this.place(box, 1); box.position.z = -4.5; box.rotation.set(.42, t * .22, 0); if (!this.wide) box.position.y += 1.4;
      M.forEach((m, a) => { list[a].forEach(([x, y, z, o, fx, fy, fz], i) => { const q = smooth((p - .02 - o * .4) / .24), e = 1 - (1 - q) ** 3; this.put(m, i, lerp(fx, x * .66, e), lerp(fy, y * .66, e), lerp(fz, z * .66, e), .655 * smooth(q * 6 + .15), (1 - e) * 7, (1 - e) * 5, 0); }); m.instanceMatrix.needsUpdate = true; }); };
  }
  make_ores(g) {
    const kinds = ['diamond_ore', 'ancient_debris_side', 'gold_ore', 'emerald_ore', 'nether_quartz_ore'], box = new THREE.Group(); g.add(box);
    const M = kinds.map((k) => this.inst(this.m[k], 26, box));
    return (p, t) => { this.place(box, 1); M.forEach((m, a) => { for (let i = 0; i < 26; i++) { const o = (i + a / 5) / 26, ang = o * 25 + t * .25, r = 2 + o * 5.4, q = smooth((p + .08 - o * .28) / .2); this.put(m, i, Math.cos(ang) * r, (o - .5) * 15 + Math.sin(t + i) * .3, Math.sin(ang) * r - 3, (.62 + (i % 5 === 0) * .6) * q + .0001, t * .5 + i, t * .4 + a, 0); } m.instanceMatrix.needsUpdate = true; }); };
  }
  // three million netherrack: a rockfall that does not stop
  make_nether(g) {
    const n = 900, m = this.inst(this.m.netherrack, n, g), a = Array.from({ length: n }, (_, i) => { const f = hash(i, 1, 1) * 6.28, r = 2.4 + Math.sqrt(hash(i, 2, 2)) * 8.4; return [Math.cos(f) * r, hash(i, 3, 3) * 60, Math.min(Math.sin(f) * r - 4, (i % 9 ? -10 : -3) - hash(i, 7, 7) * 5), .5 + hash(i, 4, 4) * .9, hash(i, 5, 5) * 6, 11 + hash(i, 6, 6) * 9]; });
    return (p, t) => { const on = smooth((p + .1) / .4); for (let i = 0; i < n; i++) { const b = a[i], y = 30 - ((b[1] + t * b[5]) % 60); this.put(m, i, b[0], y, b[2], i / n < on ? b[3] : .0001, t * 1.4 + b[4], t + b[4], 0); } m.instanceMatrix.needsUpdate = true; };
  }
  // silverfish: the game's own model, a whole whirl of them, bending as they run
  make_mobs(g) {
    const n = 150, box = new THREE.Group(), time = { value: 0 }, mat = new THREE.MeshLambertMaterial({ map: this.mt.silverfish, alphaTest: .1, side: THREE.DoubleSide, color: 0xb4c4d8, emissive: 0xffffff, emissiveMap: this.mt.silverfish, emissiveIntensity: .28 }); g.add(box); mat.geo = bake('silverfish');
    mat.onBeforeCompile = (q) => { q.uniforms.time = time; q.vertexShader = `uniform float time;\n${q.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += sin(time * 13. + position.z * 7. + float(gl_InstanceID) * 1.7) * .09 * (.35 + abs(position.z - .25) * 1.5);`); };
    const m = this.inst(mat, n, box); for (let i = 0; i < n; i++) m.setColorAt(i, this.col.setScalar(1 + hash(i, 1, 2) * .5));
    return (p, t) => { this.place(box, .5); time.value = t; const on = smooth((p + .12) / .45);
      for (let i = 0; i < n; i++) { const r = 3.2 + hash(i, 1, 1) * 7.3, h = (hash(i, 2, 2) - .5) * 17, a = hash(i, 4, 4) * 6.28 + t * (1.1 + hash(i, 3, 3)) * 3.2 / r; this.put(m, i, Math.cos(a) * r, h + Math.sin(a * 2 + i) * .7, Math.sin(a) * r - 7.5, i / n < on ? 1.2 + hash(i, 5, 5) * .4 : .0001, -Math.cos(a * 2 + i) * 1.4 / r, -a, 0); }
      m.instanceMatrix.needsUpdate = true; };
  }
  // bodies tip over, turn red and puff away, the way it looks in the game
  make_deaths(g) {
    const box = new THREE.Group(); g.add(box); const top = [...this.data.players].sort((a, b) => b.deaths - a.deaths).slice(0, 9);
    const A = top.map((p) => { const i = this.data.players.indexOf(p), a = new Avatar(this.heads[i], p.slim); a.wrap = new THREE.Group(); a.wrap.add(a.root); box.add(a.wrap); a.mats.forEach((m) => { m.transparent = true; }); return a; });
    const smoke = this.inst(new THREE.MeshLambertMaterial({ color: 0xe8eef2, transparent: true, opacity: .75 }), 9 * 10, box);
    return (p, t, dt) => { this.place(box, 1); A.forEach((a, i) => { const c = (t * .42 + i / 9 * 2.4 + i * .37) % 2.4, col = i % 3 - 1, row = Math.floor(i / 3) - 1; a.wrap.position.set(col * 2.5, row * -3.1 - 1, -3 + (row + 1) * .5); a.wrap.scale.setScalar(1.12);
        const dead = c > 1.3, k = smooth((c - 1.3) / .22); a.animate(dead ? 'idle' : 'walk', t + i, dt); a.root.rotation.z = k * 1.55; a.root.rotation.y = .3; const gone = c > 1.85; a.wrap.visible = !gone && c > .06;
        a.mats.forEach((m) => { m.color.setRGB(1, dead ? .36 : 1, dead ? .36 : 1); });
        for (let j = 0; j < 10; j++) { const q = clamp((c - 1.82) / .5), s = q > 0 && q < 1 ? (.34 * (1 - q)) * (0.6 + hash(i, j, 1)) : .0001; this.put(smoke, i * 10 + j, a.wrap.position.x + (hash(i, j, 2) - .5) * 2.4, a.wrap.position.y + hash(i, j, 3) * 1.4 + q * 1.3, a.wrap.position.z + (hash(i, j, 4) - .5), s); } });
      smoke.instanceMatrix.needsUpdate = true; };
  }
  // sonic boom rings travelling along the shaft
  make_sculk(g) {
    const n = 7, rings = Array.from({ length: n }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 6, 40), new THREE.MeshBasicMaterial({ color: 0x4ff5e6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(m); return m; });
    const k = 260, motes = this.inst(new THREE.MeshBasicMaterial({ color: 0x35d6cc }), k, g);
    return (p, t) => { rings.forEach((m, i) => { const q = (t * .45 + i / n) % 1; m.position.set(this.side * .8, this.wide ? 0 : 4, -13 + q * 19); m.scale.setScalar(.6 + q * 7); m.material.opacity = Math.sin(q * Math.PI) * .75 * smooth(p * 5); });
      const beat = Math.exp(-((t % 1.9) * 3)) + .7 * Math.exp(-(Math.max(0, t % 1.9 - .26) * 3)) * (t % 1.9 > .26); this.lamp.userData.beat = beat;
      for (let i = 0; i < k; i++) { const y = (hash(i, 2, 1) * 30 + t * (.5 + hash(i, 4, 1))) % 30 - 15; this.put(motes, i, (hash(i, 1, 1) - .5) * 21, y, -hash(i, 3, 1) * 13 + 2, .05 + hash(i, 5, 1) * .07); } motes.instanceMatrix.needsUpdate = true; };
  }
  // elytra: speed streaks and a flock
  make_flight(g) {
    const n = 520, m = this.inst(new THREE.MeshBasicMaterial({ color: 0xd9c4ff, transparent: true, opacity: .8 }), n, g), flock = [...this.data.players].sort((a, b) => b.flown - a.flown).slice(0, 5);
    const A = flock.map((p, i) => { const a = new Avatar(this.heads[this.data.players.indexOf(p)], p.slim); a.wrap = new THREE.Group(); a.wrap.add(a.root); a.wrap.scale.setScalar(1.35); g.add(a.wrap);
      a.wings(this.mt.elytra); return a; });
    return (p, t, dt) => { for (let i = 0; i < n; i++) { const f = hash(i, 1, 6) * 6.28, r = 3 + hash(i, 2, 6) * 17, z = (hash(i, 3, 6) * 100 + t * 46) % 100 - 86; this.put(m, i, Math.cos(f) * r, Math.sin(f) * r, z, [.05, .05, 2.6]); } m.instanceMatrix.needsUpdate = true;
      A.forEach((a, i) => { a.animate('fly', t + i * 1.7, dt); const e = smooth((p + .1 - i * .05) / .3); a.wrap.rotation.y = Math.PI + .5; a.wrap.position.set((this.wide ? this.side * .8 : 0) + [0, -2.8, 2.7, -4.8, 4.6][i] * (this.wide ? 1 : .6) + Math.sin(t * .6 + i) * .4, (this.wide ? -1.2 : 2.6) + [0, 1.3, 1.7, 3, 3.3][i] + Math.sin(t * .8 + i * 2) * .4, lerp(16, [-1, -3.4, -4, -6.5, -7][i], e)); if (this.on(p) && Math.random() < dt * 26) { const q = this.spot(a.wrap, 0, .2, -.8); this.sparks.emit(q.x, q.y, q.z, { n: 1, color: [0xffd9a0, 0xffffff, 0xd9b8ff], speed: .6, g: 1.5, size: .12, life: .9, vz: -5 }); } }); };
  }
  // the End: pillars with crystals and the egg
  make_dragon(g) {
    const pil = [], n = 9; for (let i = 0; i < n; i++) { const a = -2.75 + i / (n - 1) * 2.36, h = 13 + hash(i, 1, 1) * 13, r = 21 + hash(i, 2, 3) * 8; pil.push([Math.cos(a) * r, Math.sin(a) * r, h]); }
    const ob = []; pil.forEach(([x, z, h]) => { for (let y = 0; y < h; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) ob.push([x + dx, y - 10, z + dz]); });
    const o = this.inst(this.m.obsidian, ob.length, g); ob.forEach((c, i) => this.put(o, i, ...c));
    const fl = []; for (let x = -26; x <= 26; x++) for (let z = -30; z <= 6; z++) { const d = Math.hypot(x, z + 4); if (d < 29 + hash(x, 1, z) * 3) fl.push([x, -10.5 - Math.round(fold(x * .15, 7, z * .15) * 1.4), z]); }
    const f = this.inst(this.m.end_stone, fl.length, g); fl.forEach((c, i) => { this.put(f, i, ...c); f.setColorAt(i, this.col.setScalar(.6 + hash(i, 1, 1) * .35)); });
    const cap = this.inst(this.m.bedrock, n, g), cr = pil.map(([x, z, h], i) => { const y = Math.ceil(h) - 10.5, m = this.mob('end_crystal', { scale: 3, centre: false }); this.put(cap, i, x, y, z); m.root.position.set(x, y + .5, z); m.mat.emissive.set(0xffffff); m.mat.emissiveMap = m.mat.map; m.mat.emissiveIntensity = .8; g.add(m.root); return m; }); this.crystals = [1, 4, 6].map((i) => cr[i].root.position);
    // the egg comes together layer by layer on its bedrock
    const box = new THREE.Group(); g.add(box); const l = []; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) for (let y = 0; y > -3; y--) if (Math.hypot(x, z) < 2.9 + y * .75 + hash(x, y, z) * .4) l.push([x, y, z]); this.ground(this.m.bedrock, l, box, (i) => .9 + hash(i, 3, 1) * .5); const egg = this.block('dragon_egg', box, 4), L = egg.parts.length; egg.position.y = .5;
    return (p, t) => { this.place(box, 1); box.scale.setScalar(this.wide ? 1 : .6); box.position.y += this.wide ? -2.6 : -1.2; box.position.z = -2; box.rotation.set(.1, t * .3, 0); const q = smooth(p / .34);
      egg.parts.forEach((m, i) => { const e = smooth(q * 1.9 - (L - 1 - i) / L * .9), o = 1 - e, a = i * 2.4; m.position.set(Math.cos(a) * o * 2.6, o * (2 + (L - i) * .5), Math.sin(a) * o * 2.6); m.rotation.set(o * 2.5, o * 4, 0); m.scale.setScalar(Math.max(.0001, Math.min(1, e * 3))); });
      cr.forEach((m, i) => m.animate('idle', t + i * .7)); };
  }
  make_firsts(g) { const n = 240, m = this.inst(this.m.crying_obsidian, n, g); return (p, t) => { for (let i = 0; i < n; i++) { const f = hash(i, 1, 2) * 6.28, r = 12 + hash(i, 2, 2) * 24; this.put(m, i, Math.cos(f) * r, (hash(i, 3, 2) * 60 + t * .7) % 60 - 30, -Math.abs(Math.sin(f)) * r - 7, .3 + hash(i, 4, 2) * 1.5, t * .2 + i, t * .15 + i, 0); } m.instanceMatrix.needsUpdate = true; }; }

  atmos(a, b, k) {
    const f = this.scene.fog; f.color.set(a.fog).lerp(this.col.set(b.fog), k); this.scene.background.copy(f.color); f.far = lerp(a.far, b.far, k); f.near = f.far * .12;
    this.hemi.intensity = lerp(a.amb, b.amb, k); this.hemi.color.set(a.sky).lerp(this.col.set(b.sky), k); this.hemi.groundColor.set(a.ground).lerp(this.col.set(b.ground), k); this.lamp.color.set(a.lamp).lerp(this.col.set(b.lamp), k);
  }

  /* pos: chapter index + progress through it. act: the player's chapter, or null while in the shaft. */
  frame(pos, dt, act, actP) {
    this.t += this.still ? dt * .35 : dt; const t = this.t;
    if (act) { this.orb = null; this.tags = []; this.note = null; for (const g of this.groups) g.visible = false; this.sets.forEach((g) => { g.visible = false; }); this.air.visible = false; this.frameStage(act, actP, t, dt); this.sparks.tick(this.still ? dt * .35 : dt); this.r.render(this.scene, this.cam); return; }
    const n = this.order.length, i = clamp(Math.floor(pos), 0, n - 1), p = clamp(pos - i), j = Math.min(n - 1, i + 1), fall = i === j ? 0 : smooth((p - .74) / .26);
    this.speed = lerp(this.speed, Math.abs(pos - this.pos) / Math.max(dt, .001), 1 - Math.exp(-dt * 6)); this.pos = pos;
    const y = -(i + fall) * GAP + (p - .4) * -1.6 * (1 - fall), dive = this.still ? 0 : Math.sin(fall * Math.PI);
    this.airy(this.order[i].layer, this.order[j].layer, fall, dt, y); this.hover = null; this.orb = null; this.tags = []; this.note = null;
    this.groups.forEach((g, k) => { g.visible = Math.abs(-k * GAP - y) < GAP * 1.35; });
    this.sets.forEach((g, k) => { g.visible = k === 0 ? pos < 1.8 : k === 1 ? pos > .5 && pos < 3.4 : pos > k - .3 && pos < k + 1.03; });   // set pieces cost more than walls: only the one we see
    for (const [k, o] of this.order.entries()) { const u = this.pieces[o.id]; if (u && this.sets[k].visible) u(clamp(pos - k + .12, 0, 1.12), t, dt * (this.still ? .35 : 1)); }
    this.shake *= Math.exp(-dt * 4); const sh = this.still ? 0 : this.shake * .35 + dive * Math.min(.06, this.speed * .03), m = this.still ? 0 : 1;
    this.cam.position.set(this.mouse[0] * .7 * m + (Math.random() - .5) * sh, y + .6 - this.mouse[1] * .4 * m + (Math.random() - .5) * sh, FRONT); this.cam.rotation.set(-.03 - dive * .85, -this.mouse[0] * .035 * m, dive * .1 * (i % 2 ? 1 : -1));
    this.atmos(LAYERS[this.order[i].layer], LAYERS[this.order[j].layer], fall);
    const beat = this.order[i].id === 'sculk' ? this.lamp.userData.beat || 0 : 0; this.lamp.position.set(this.cam.position.x + 2, y + 3, 4); this.lamp.intensity = 60 + beat * 150 + Math.sin(t * 9) * 2;
    this.sun.position.set(4, y + 9, 7); this.sun.target.position.set(0, y, 0); this.sun.intensity = LAYERS[this.order[i].layer].mix && this.order[i].layer !== 'surface' ? .5 : 1.3;
    this.sparks.tick(this.still ? dt * .35 : dt); this.r.render(this.scene, this.cam);
  }
  on(p) { return p > .02 && p < .92; }                   // the piece is on screen, not above or below
  airy(a, b, k, dt, y) {
    const A = AIR[a], B = AIR[b], v = lerp(A[1], B[1], k), size = lerp(A[2], B[2], k), sway = lerp(A[3], B[3], k), n = lerp(A[4], B[4], k) * 230, t = this.t; this.airY += v * dt; this.air.visible = true; this.air.material.color.set(A[0]).lerp(this.col.set(B[0]), k);
    for (let i = 0; i < 230; i++) { const h = hash(i, 3, 77) * 26 + this.airY * (.6 + hash(i, 4, 77) * .8) - y, yy = y + ((h % 26) + 26) % 26 - 13, f = hash(i, 1, 77) * 6.28, r = 1.5 + Math.sqrt(hash(i, 2, 77)) * 11; this.put(this.air, i, Math.cos(f) * r + Math.sin(t * .9 + i) * sway, yy, -Math.abs(Math.sin(f)) * r + 4 + Math.cos(t * .7 + i * 2) * sway * .3, i < n ? size * (.6 + hash(i, 5, 77) * .9) * (.75 + Math.sin(t * 5 + i) * .25) : .0001, t + i, t * .7 + i, 0); }
    this.air.instanceMatrix.needsUpdate = true;
  }
  // The feet touch the ground of a new layer.
  land(layer) {
    if (this.still) return; const L = LAYERS[layer], y = this.cam.position.y - 4.6; this.shake = Math.max(this.shake, .55); const c = [L.ground, L.fog, 0xffffff];
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; this.sparks.emit(Math.cos(a) * 4, y, 1 + Math.sin(a) * 3.4, { n: 3, color: c, speed: 1.4, up: 4.5, g: 11, size: .17, life: .9, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3 }); }
  }
  // A click: whoever is under the cursor reacts, and a small firework goes off there.
  touch(nx, ny) {
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.cam); let hit = null;
    if (this.st.visible) { if (this.me && this.ray.intersectObject(this.me.wrap, true).length) { this.poke = 1; hit = 'me'; } } else if (this.hover) { this.hover.spin = 1; hit = 'head'; }
    const q = this.ray.ray.at(this.st.visible ? 5.5 : 11, new V()); this.sparks.emit(q.x, q.y, q.z, { n: this.still ? 14 : 46, color: hit ? [0xff6b61, 0xffd24a, 0xffffff] : [0xffd24a, 0x7fe3b0, 0x8fd0ff, 0xf09bff], speed: 4.5, g: 5, size: .12, life: .9, ball: true }); return hit;
  }
  project(x, y, z) { const v = new V(x, y, z).project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z < 1]; }
}
