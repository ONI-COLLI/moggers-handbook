// Mobs with the game's own models (models.json), things to hold made of voxels, and a pool of sparks.
import * as THREE from './lib/three.module.min.js';
const PX = 1 / 16, s = Math.sin, c = Math.cos, PI = Math.PI;
let models = null, blocks = null;
export const loadModels = async () => { [models, blocks] = await Promise.all(['models.json', 'blocks.json'].map(async (f) => (await fetch(f)).json())); };

const geos = new Map();
function geometry(quads) {
  if (geos.has(quads)) return geos.get(quads);
  const n = quads.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [], A = new THREE.Vector3(), B = new THREE.Vector3();
  quads.forEach((q, i) => {
    A.set(q[5] - q[0], q[6] - q[1], q[7] - q[2]); B.set(q[15] - q[0], q[16] - q[1], q[17] - q[2]); A.cross(B).normalize();
    for (let k = 0; k < 4; k++) { pos.set([q[k * 5], q[k * 5 + 1], q[k * 5 + 2]], i * 12 + k * 3); nor.set([A.x, A.y, A.z], i * 12 + k * 3); uv.set([q[k * 5 + 3], 1 - q[k * 5 + 4]], i * 8 + k * 2); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  geos.set(quads, g); return g;
}
// A block of the game, one geometry per part of its model; `whole` glues the parts together with the centre in the middle, the way a plain cube is.
export const blockParts = (name) => blocks[name].map((q) => geometry(q));
const cubes = new Map(); export const blockCube = (name) => { if (!cubes.has(name)) cubes.set(name, geometry(blocks[name].flat().map((q) => q.map((v, i) => (i % 5 === 1 ? v - .5 : v))))); return cubes.get(name); };
// A mob as one still geometry, for crowds: feet on the ground, looking along +z.
export function bake(kind) {
  const m = new Mob(kind, null), P = [], N = [], U = [], I = [], v = new THREE.Vector3(), n3 = new THREE.Matrix3(); m.root.updateMatrixWorld(true);
  m.root.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, a = g.attributes, base = P.length / 3; n3.getNormalMatrix(o.matrixWorld); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv.getX(i), a.uv.getY(i)); } for (const i of g.index.array) I.push(base + i); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
// Which model a mob uses when it is not its own, and how it moves.
const LIKE = { husk: 'zombie', drowned: 'zombie', bogged: 'skeleton', zombie_villager: 'zombie', cave_spider: 'spider', evoker: 'vindicator', piglin_brute: 'piglin', dragon: 'ender_dragon' };
export const TEX = { ender_dragon: 'dragon', cave_spider: 'spider', zombie_villager: 'zombie', evoker: 'vindicator', piglin_brute: 'piglin' };
export const known = (k) => !!models?.[LIKE[k] || k];
const UPRIGHT = new Set(['bell', 'end_crystal']), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), TILT = new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2), UP = new THREE.Vector3(0, 1, 0);
const ARMS_UP = new Set(['zombie', 'husk', 'drowned', 'zombie_villager', 'zombified_piglin']);

const smoothPeek = (t) => Math.max(0, s(t * 1.1)) ** 2;
export class Mob {
  constructor(kind, tex, { scale = 1, glow = null, centre = true } = {}) {
    this.kind = kind; this.root = new THREE.Group(); this.bones = {}; this.mats = [];
    const inner = this.inner = new THREE.Group(); inner.rotation.x = UPRIGHT.has(kind) ? 0 : PI; inner.scale.setScalar(PX); this.root.add(inner);   // the game draws models upside down, facing -z
    const mat = this.mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .1, side: THREE.DoubleSide }), over = glow && new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    this.glow = over;
    const build = (p, name, parent) => {
      const g = new THREE.Group(); g.position.set(...p.p); g.rotation.set(...p.r, 'ZYX'); if (p.s) g.scale.setScalar(p.s);
      if (p.q) for (const m of over ? [mat, over] : [mat]) g.add(new THREE.Mesh(geometry(p.q), m));
      this.bones[name] = { g, p: p.p, r: p.r }; parent.add(g); for (const [k, v] of Object.entries(p.c || {})) build(v, k, g);
    };
    build(models[LIKE[kind] || kind], 'root', inner);
    if (kind === 'slime') { const m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: .55, side: THREE.DoubleSide }); inner.add(new THREE.Mesh(geometry(models['slime#outer'].c.cube.q), m)); }
    const box = new THREE.Box3().setFromObject(inner); this.height = box.max.y - box.min.y;
    if (centre) inner.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, kind === 'ender_dragon' ? 0 : -(box.min.z + box.max.z) / 2);
    this.root.scale.setScalar(scale);
  }
  rot(n, x = 0, y = 0, z = 0) { const b = this.bones[n]; if (b) b.g.rotation.set(b.r[0] + x, b.r[1] + y, b.r[2] + z, 'ZYX'); }
  move(n, x = 0, y = 0, z = 0) { const b = this.bones[n]; if (b) b.g.position.set(b.p[0] + x, b.p[1] + y, b.p[2] + z); }
  hurt(k) { this.mat.color.setRGB(1, 1 - k * .65, 1 - k * .65); }
  // mode: idle | walk | attack (warden: also boom). k is a free 0..1 knob: a jaw, a swell, a charge
  animate(mode, t, k = 0) {
    const go = mode === 'idle' ? .12 : mode === 'walk' ? .75 : .45, w = s(t * 8) * go, K = LIKE[this.kind] || this.kind, r = (...a) => this.rot(...a);
    if (K === 'ender_dragon') {
      const f = t * 4.2, flap = (side, m) => { r(side + '_wing', .125 - c(f) * .2, -.25 * m, -(s(f) + .125) * .8 * m); r(side + '_wing_tip', 0, 0, (s(f + 2) + .5) * .75 * m); };
      flap('left', 1); flap('right', -1); for (let i = 0; i < 5; i++) this.move('neck' + i, s(f * .5 - i * .5) * 1.6 * i, c(f - i * .6) * 1.4); this.move('head', s(f * .5 - 2.5) * 8, c(f - 3) * 1.4); r('head', .1 + s(f) * .05, s(f * .5 - 2.6) * .25);
      for (let i = 0; i < 12; i++) this.move('tail' + i, s(f * .5 - i * .38) * i * 1.5, s(f - i * .45) * i * .5); r('jaw', .12 + (s(f) + 1) * .12 + k * .4); return;
    }
    if (K === 'ghast' || K === 'happy_ghast') { for (let i = 0; i < 9; i++) r('tentacle' + i, .4 + s(t * 3 + i) * .25); return; }
    if (K === 'warden') {
      r('right_leg', w * 1.1); r('left_leg', -w * 1.1); r('body', -.05 + s(t * 1.3) * .04 + k * .28, 0, w * .08); r('head', s(t * .9) * .1 - k * .5, s(t * .6) * .3 * (1 - k), w * .15);
      r('right_arm', -w * .7 - k * .9, 0, .12 + k * .75); r('left_arm', w * .7 - k * .9, 0, -.12 - k * .75); r('right_tendril', 0, 0, s(t * 12) * .12); r('left_tendril', 0, 0, -s(t * 12) * .12); r('right_ribcage', 0, k * 1.1); r('left_ribcage', 0, -k * 1.1); return;
    }
    if (K === 'blaze') { for (let i = 0; i < 12; i++) { const q = i >> 2, a = [t * -1.9, .79 + t * 1.9, .47 - t * 3.1][q] + i * PI / 2, R = [9, 7, 5][q], b = this.bones['part' + i]; b.g.position.set(c(a) * R, [-2, 2, 11][q] + c(t * 5 + i), s(a) * R); } r('head', .1, s(t) * .3); return; }
    if (K === 'silverfish') { for (let i = 0; i < 7; i++) { r('segment' + i, 0, c(t * 14 + i * .47) * .08 * (1 + Math.abs(i - 2))); this.move('segment' + i, s(t * 14 + i * .47) * .6 * Math.abs(i - 2)); } return; }
    if (K === 'slime' || K === 'magma_cube') { const h = Math.max(0, s(t * 5)); this.inner.scale.set(PX * (1.1 - h * .2), PX * (.85 + h * .3), PX * (1.1 - h * .2)); this.inner.position.y = (24 * (.85 + h * .3)) * PX + h * .7; return; }
    if (K === 'bat') { const f = s(t * 18); r('right_wing', 0, f * .7); r('left_wing', 0, -f * .7); r('right_wing_tip', 0, f * .5); r('left_wing_tip', 0, -f * .5); return; }
    if (K === 'parrot') { const f = .3 + (s(t * 16) + 1) * .7; r('left_wing', 0, 0, -f); r('right_wing', 0, 0, f); r('left_leg', .7); r('right_leg', .7); return; }
    if (K === 'vex') { const f = s(t * 22) * .5; r('body', .15); r('left_wing', 0, .6 + f, 0); r('right_wing', 0, -.6 - f, 0); r('right_arm', mode === 'attack' ? -1.9 + s(t * 9) * .5 : -.2, 0, .2); r('left_arm', -.2, 0, -.2); return; }
    if (K === 'spider') { const a = s(t * 12) * .35 * go * 2; for (const [n, d] of [['front', 1], ['middle_front', -1], ['middle_hind', 1], ['hind', -1]]) { r(`right_${n}_leg`, 0, a * d); r(`left_${n}_leg`, 0, a * d); } return; }
    if (K === 'salmon') { r('body_back', 0, s(t * 14) * .4); return; }
    if (K === 'end_crystal') { const f = s(t * 4) / 2 + .5, B = this.bones; this.move('outer_glass', 0, ((f * f + f) * .4 - 1.4) * 8); Q.setFromAxisAngle(UP, t * 1.05); Q2.setFromAxisAngle(TILT, PI / 3); B.outer_glass.g.quaternion.copy(Q).multiply(Q2); B.inner_glass.g.quaternion.copy(Q2).multiply(Q); B.cube.g.quaternion.copy(Q2).multiply(Q); return; }
    if (K === 'wither') { const w = c(t * 2), a = (.065 + .05 * w) * PI; this.bones.ribcage.g.rotation.x = a; this.bones.tail.g.position.set(-2, 6.9 + c(a) * 10, -.5 + s(a) * 10); this.bones.tail.g.rotation.x = (.265 + .1 * w) * PI; r('center_head', s(t * 1.3) * .12, s(t * .9) * .3); r('left_head', .15 + s(t * 1.7) * .15, s(t * 1.1 + 1) * .5); r('right_head', .15 + s(t * 1.5 + 2) * .15, s(t * 1.2 + 3) * .5); return; }
    if (K === 'shulker') { const k = smoothPeek(t); this.move('lid', 0, -k * 7); r('lid', 0, k * 1.6); return; }
    if (K === 'bell') { r('bell_body', s(t * 9) * k * .7); return; }
    if (this.bones.right_front_leg) { r('right_front_leg', w); r('left_hind_leg', w); r('left_front_leg', -w); r('right_hind_leg', -w); r('head', s(t * 1.2) * .08, s(t * .7) * .3); return; }
    // two legs
    r('right_leg', w); r('left_leg', -w); r('head', 0, s(t * .8) * .25); r('right_wing', 0, 0, .1 + go * Math.abs(s(t * 14))); r('left_wing', 0, 0, -.1 - go * Math.abs(s(t * 14)));
    const up = ARMS_UP.has(this.kind) ? -1.45 : 0, hit = mode === 'attack' ? s(t * 9) * .5 : 0;
    r('right_arm', up || (mode === 'attack' ? -1.5 : -w * .8), 0, .05 + s(t * 2) * .04); r('left_arm', up || w * .8, 0, -.05 - s(t * 2) * .04); if (hit) { r('right_arm', -1.5 + hit); if (up) r('left_arm', -1.5 + hit); }
    if (this.bones.arms) { this.bones.arms.g.visible = false; }
  }
}

/* A flat item texture as little cubes, one unit long: every visible pixel gets thickness. */
const items = new Map(); export const itemMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export function item(url) {
  if (!items.has(url)) items.set(url, new Promise((ok) => {
    const im = new Image(); im.onerror = () => ok(null); im.onload = () => {
      const cv = document.createElement('canvas'), W = cv.width = im.width, H = cv.height = Math.min(im.height, im.width), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, W, H).data;
      const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 90, P = [], N = [], C = [], I = [], col = new THREE.Color(), u = 1 / W, h = u / 2;
      const face = (a, n) => { const k = P.length / 3; for (const v of a) { P.push(...v); N.push(...n); C.push(col.r, col.g, col.b); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
        const o = (y * W + x) * 4; col.setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255, THREE.SRGBColorSpace); const a = x * u - .5, b = a + u, e = .5 - y * u, f = e - u;
        face([[a, f, h], [b, f, h], [b, e, h], [a, e, h]], [0, 0, 1]); face([[b, f, -h], [a, f, -h], [a, e, -h], [b, e, -h]], [0, 0, -1]);
        if (!on(x + 1, y)) face([[b, f, h], [b, f, -h], [b, e, -h], [b, e, h]], [1, 0, 0]); if (!on(x - 1, y)) face([[a, f, -h], [a, f, h], [a, e, h], [a, e, -h]], [-1, 0, 0]);
        if (!on(x, y - 1)) face([[a, e, h], [b, e, h], [b, e, -h], [a, e, -h]], [0, 1, 0]); if (!on(x, y + 1)) face([[a, f, -h], [b, f, -h], [b, f, h], [a, f, h]], [0, -1, 0]);
      }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); ok(G);
    }; im.src = url;
  }));
  return items.get(url);
}

/* Sparks: one pool for landings, sword hits, explosions and fireworks. */
export class Sparks {
  constructor(scene, n = 1100) {
    this.n = n; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), n); this.m.frustumCulled = false; scene.add(this.m);
    this.p = Array.from({ length: n }, () => ({ l: 0 })); this.i = 0; this.d = new THREE.Object3D(); this.c = new THREE.Color(); this.d.scale.setScalar(.0001); this.d.updateMatrix();
    for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, this.d.matrix); this.m.setColorAt(i, this.c); } this.rockets = [];
  }
  emit(x, y, z, { n = 20, color = 0xffffff, speed = 4, up = 0, g = 9, size = .12, life = .8, ball = false, spread = .2, vx = 0, vz = 0 } = {}) {
    const list = Array.isArray(color) ? color : [color], R = Math.random;
    for (let k = 0; k < n; k++) {
      const q = this.p[this.i], a = R() * 2 * PI, b = Math.acos(2 * R() - 1), v = speed * (ball ? .9 + R() * .15 : .3 + R() * .8);
      Object.assign(q, { x: x + (R() - .5) * spread, y: y + (R() - .5) * spread, z: z + (R() - .5) * spread, u: Math.sin(b) * c(a) * v + vx, v: c(b) * v + up * (.5 + R() * .7), w: Math.sin(b) * s(a) * v + vz, g, s: size * (.6 + R() * .8), l: 1, k: 1 / (life * (.7 + R() * .6)), drag: ball ? 2.2 : .4 });
      this.m.setColorAt(this.i, this.c.set(list[Math.floor(R() * list.length)])); this.i = (this.i + 1) % this.n;
    }
    this.m.instanceColor.needsUpdate = true;
  }
  rocket(x, y, z, color, rise = 6, life = .7) { this.rockets.push({ x, y, z, color, v: rise / life, l: life }); }
  tick(dt) {
    let any = this.live; this.live = false;
    this.rockets = this.rockets.filter((r) => { r.l -= dt; r.y += r.v * dt; this.emit(r.x, r.y, r.z, { n: 1, color: 0xffe9b0, speed: .4, g: 3, size: .09, life: .4 }); if (r.l > 0) return true; this.emit(r.x, r.y, r.z, { n: 64, color: [r.color, r.color, 0xffffff], speed: 7, g: 2.4, size: .17, life: 1.2, ball: true }); this.onboom?.(); return false; });
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i]; if (q.l <= 0) continue; q.l -= dt * q.k; const f = Math.exp(-q.drag * dt); q.u *= f; q.v = q.v * f - q.g * dt; q.w *= f; q.x += q.u * dt; q.y += q.v * dt; q.z += q.w * dt;
      this.d.position.set(q.x, q.y, q.z); this.d.rotation.set(q.l * 6 + i, q.l * 4, 0); this.d.scale.setScalar(q.l > 0 ? q.s * Math.min(1, q.l * 2) : .0001); this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix); this.live = true;
    }
    if (this.live || any) this.m.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const q of this.p) if (q.l > 0) q.l = .001; this.rockets = []; }
}
