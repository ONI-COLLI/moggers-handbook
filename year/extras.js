// More to look at in the shaft: mobs and players inside the old chapters, and the set pieces of the new ones.
import * as THREE from './lib/three.module.min.js';
import { World, PX, clamp, hash, lerp, smooth } from './scene.js';
import { itemMat } from './mobs.js';
const s = Math.sin, c = Math.cos, PI = Math.PI, W = World.prototype;
const top = (data, k) => [...data.players].sort((a, b) => (typeof k === 'function' ? k(b) - k(a) : b[k] - a[k]))[0];
const also = (id, fn) => { const old = W['make_' + id]; W['make_' + id] = function (g) { const a = old.call(this, g), n = g.children.length, b = fn.call(this, g), mine = g.children.slice(n); let was = null; return (p, t, dt) => { a(p, t, dt); const on = p < 1.1; if (on !== was) { was = on; for (const m of mine) m.visible = on; } if (on) b(p, t, dt); }; }; };
// Runs `fn` each time the cycle of `len` seconds passes `at`.
const beat = (len, at = 0) => { let n = null; return (t, fn) => { const k = Math.floor((t - at) / len); if (n !== null && k > n) fn(k); n = k; }; };
const pad = (w, g, mat, r, y = -.5, h = 1) => { const l = []; for (let x = -Math.ceil(r); x <= r; x++) for (let z = -Math.ceil(r); z <= r; z++) for (let k = 0; k < h; k++) if (Math.hypot(x, z) < r - k * .7 + hash(x, k, z) * .5) l.push([x, y - k, z]); return w.ground(mat, l, g, (i) => .72 + hash(i, 5, 2) * .3); };

/* ---------- the chapters that were here before ---------- */
also('title', function (g) {
  const best = top(this.data, (p) => p.odd?.ghast || 0), ship = new THREE.Group(), gh = this.mob('happy_ghast'), a = this.actor(best, ship, { scale: 1.1 }); ship.add(gh.root); g.add(ship); a.wrap.position.y = gh.height - .3;
  const birds = Array.from({ length: 9 }, (_, i) => { const m = this.mob('parrot', { scale: 1.5 }); g.add(m.root); m.i = i; return m; });
  return (p, t, dt) => {
    const x = ((t * 1.7 + 12) % 60) - 30; ship.position.set(x, 4.6 + s(t * .6) * .6, -15); ship.rotation.set(0, PI / 2 - .35, s(t * .5) * .05); gh.animate('idle', t); a.animate('sit', t, dt);
    birds.forEach((m) => { const k = m.i - 4, X = 26 - ((t * 5.2 + 14) % 62); m.root.position.set(X + Math.abs(k) * 1.5, -5.5 + s(t * 1.3 + m.i) * .4 + Math.abs(k) * .35, -9 + k * 1.1); m.root.rotation.set(.35, -PI / 2, 0); m.animate('idle', t + m.i * .13); });
  };
});
also('days', function () {
  const D = this.data.server.days, max = Math.max(...D.map((d) => d[2])), a = this.actor(this.data.server.longest[0], this.dayBox, { scale: .82 });
  return (p, t, dt) => {
    const H = (i) => D[i] ? D[i][2] / max * 9.5 * smooth((p - .06 - i * .008) / .24) : 0, q = (t * 1.9) % (D.length + 3) - 1, i = Math.floor(q), f = q - i, jump = smooth(clamp((f - .25) / .75));
    a.animate(f > .25 ? 'air' : 'run', t, dt); a.wrap.position.set((q - D.length / 2 + .5) * .84, lerp(H(i), H(i + 1), jump) + s(clamp((f - .25) / .75) * PI) * .75, -3); a.wrap.rotation.y = PI / 2; a.wrap.scale.setScalar(.82 * smooth((q + 1) * 2) * smooth((D.length + 1.6 - q) * 2) + .0001);
  };
});
also('clock', function (g) {
  const box = new THREE.Group(); g.add(box); const sun = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, .3), new THREE.MeshBasicMaterial({ color: 0xffe27a })), moon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, .3), new THREE.MeshBasicMaterial({ color: 0xcfdcf5 })); box.add(sun, moon);
  const bats = Array.from({ length: 10 }, (_, i) => { const m = this.mob('bat', { scale: 1.6 }); g.add(m.root); return m; });
  return (p, t) => { this.place(box, .95); const a = t * .35; sun.position.set(c(a) * 7.6, s(a) * 7.6, -.5); moon.position.set(-c(a) * 7.6, -s(a) * 7.6, -.5); sun.rotation.z = moon.rotation.z = a;
    bats.forEach((m, i) => { const q = t * (.8 + hash(i, 1, 3) * .5) + i * 2.1, r = 4 + hash(i, 2, 3) * 6; m.root.position.set(c(q) * r, (hash(i, 3, 3) - .5) * 11 + s(t * 2.3 + i) * .8, s(q) * r * .6 - 4); m.root.rotation.y = -q; m.animate('idle', t + i); }); };
});
also('mined', function (g) {
  const box = new THREE.Group(); g.add(box); const a = this.actor(top(this.data, 'mined'), box, { scale: 1.5, tool: 'netherite_pickaxe' }); pad(this, box, this.m.cobblestone, 1.7, -4.7, 2).position.set(-3.4, 0, 2.4); a.wrap.position.set(-3.6, -4.2, 2.2); a.wrap.rotation.y = 1; const hit = beat(1 / 2.6, .17);
  return (p, t, dt) => { this.place(box, 1); if (!this.wide) box.position.y += 1.4; a.animate('mine', t, dt); hit(t, () => { if (!this.on(p)) return; const q = this.spot(box, -2.4, -2.4, 2.6); this.sparks.emit(q.x, q.y, q.z, { n: 7, color: [0x8d8d8d, 0x7a2f2f, 0x55555c], speed: 3, up: 2.5, size: .16 }); }); };
});
also('ores', function (g) {
  const flash = beat(.12); return (p, t) => flash(t, (k) => { if (this.on(p) && p > .15) this.sparks.emit((this.wide ? this.side : 0) + (hash(k, 1, 6) - .5) * 9, g.position.y + (this.wide ? 0 : 4) + (hash(k, 2, 6) - .5) * 11, -1 + hash(k, 3, 6) * 3, { n: 5, color: [0x5decf5, 0xffffff, 0xffd24a, 0x4be37c], speed: 1.6, g: 0, size: .09, life: .7 }); });
});
also('nether', function (g) {
  const G = [0, 1].map((i) => { const m = this.mob('ghast', { scale: i ? .8 : 1.05 }); g.add(m.root); m.shot = beat(4.4, i * 2.2 + .6); return m; }), balls = [0, 1].map(() => { const m = new THREE.Mesh(this.items.fire_charge, new THREE.MeshBasicMaterial({ vertexColors: true })); m.visible = false; g.add(m); return m; });
  const lava = this.inst(new THREE.MeshBasicMaterial({ color: 0xff6a1a }), 210, g); for (let i = 0; i < 210; i++) lava.setColorAt(i, this.col.setHSL(.045 + hash(i, 1, 1) * .05, 1, .45 + hash(i, 2, 1) * .22));
  return (p, t, dt) => {
    for (let i = 0; i < 210; i++) { const k = i % 3, y = 24 - ((i * .24 + t * (3 + k * .6)) % 50.4); this.put(lava, i, [-9.6, 9.2, 3.4][k] + s(y * .7 + k) * .16, y, [-7.5, -6, -12.4][k], [1.15 - (i % 5) * .1, .75, .8]); } lava.instanceMatrix.needsUpdate = true;
    G.forEach((m, i) => {
      const x = (this.wide ? this.side * (i ? .25 : 1.25) : i ? -3 : 3) + s(t * .4 + i * 3) * 1.6, y = (i ? 3.4 : -2.6) + (this.wide ? 0 : 3) + s(t * .7 + i) * .8, q = ((t - i * 2.2 - .6) % 4.4 + 4.4) % 4.4; m.root.position.set(x, y, i ? -10 : -7); m.root.rotation.set(0, -x * .06, 0); m.animate('idle', t + i);
      const open = q > 3.7 || q < .25; if (open !== m.open) { m.open = open; m.mat.map = this.mt[open ? 'ghast_shooting' : 'ghast']; }
      const b = balls[i]; if (q < .06 && this.on(p)) { b.from = [x, y + 1.6, m.root.position.z + 2]; b.visible = true; }
      if (!b.from) b.visible = false; if (b.visible) { const z = b.from[2] + q * 9; b.position.set(b.from[0] + q * (i ? 1.4 : -1.2), b.from[1] - q * .5, z); b.rotation.set(0, 0, t * 5); b.scale.setScalar(1.3); const w = this.spot(g, b.position.x, b.position.y, z); if (Math.random() < dt * 60) this.sparks.emit(w.x, w.y, w.z, { n: 1, color: [0xff7a1a, 0xffc23a, 0x5a5a5a], speed: .8, g: -1, size: .18, life: .6 }); if (z > 5.4) { b.visible = false; if (this.on(p)) { this.sparks.emit(w.x, w.y, w.z, { n: 50, color: [0xff7a1a, 0xffc23a, 0xffffff], speed: 7, size: .16 }); this.shake = Math.max(this.shake, .5); } } }
    });
  };
});
also('mobs', function (g) {
  const box = new THREE.Group(); g.add(box); const a = this.actor(top(this.data, 'kills'), box, { scale: 1.75, tool: 'netherite_sword' }); a.wrap.position.y = -2.4; pad(this, box, this.m.polished_blackstone_bricks, 1.9, -2.9, 2);
  const arc = new THREE.Mesh(new THREE.RingGeometry(1.7, 3, 20, 1, 0, 2.3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); arc.rotation.x = -PI / 2; const spin = new THREE.Group(); spin.add(arc); spin.position.y = -.4; box.add(spin);
  const B = [0, 1, 2].map(() => { const m = this.mob('blaze', { scale: 1.25 }); g.add(m.root); return m; }), hit = beat(.7);
  return (p, t, dt) => { this.place(box, .5); box.position.z = -4; const q = (t % .7) / .7; a.animate('fight', t, dt); a.wrap.rotation.y = Math.floor(t / .7) * 2.1 + smooth(q * 2) * 2.1; spin.rotation.y = a.wrap.rotation.y - 1.6 + q * 2; arc.material.opacity = (1 - q) ** 2 * .6;
    hit(t, (k) => { if (this.on(p)) { const f = k * 2.1 + 2, w = this.spot(box, s(f) * 2.6, -.2, c(f) * 2.6); this.sparks.emit(w.x, w.y, w.z, { n: 12, color: [0xc9ccd1, 0xffffff, 0xff6259], speed: 4, up: 2, size: .13 }); } });
    B.forEach((m, i) => { const f = t * .35 + i * 2.1; m.root.position.set((this.wide ? this.side * .5 : 0) + c(f) * 8, -1.5 + s(t * .9 + i * 2) * 2.4 + i, s(f) * 5 - 7); m.root.rotation.y = .4 * s(t + i); m.animate('idle', t + i); }); };
});
also('sculk', function (g) {
  const box = new THREE.Group(); g.add(box); const m = this.mob('warden', { scale: 1.75, glow: this.mt.warden_glow }); box.add(m.root); pad(this, box, this.m.sculk, 3.2, -.5, 2); const boom = beat(5, 3.6);
  return (p, t, dt) => { this.place(box, .85); box.position.y += this.wide ? -4.1 : -3.2; box.position.z = -3.5; const q = ((t % 5) + 5) % 5, k = q > 2.4 && q < 3.6 ? smooth((q - 2.4) / 1.1) : q >= 3.6 ? smooth(1 - (q - 3.6) / .7) : 0;
    m.animate(q < 2.2 ? 'walk' : 'idle', t * .7, k); m.root.rotation.y = -.45 + s(t * .3) * .2; m.glow.opacity = .55 + (this.lamp.userData.beat || 0) * .45 + k * .6; m.root.position.y = Math.abs(s(t * 2.8)) * (q < 2.2 ? .08 : 0);
    if (k > .3 && q < 3.6 && this.on(p) && Math.random() < dt * 40) { const w = this.spot(box, (Math.random() - .5) * 5, 2 + Math.random() * 4, 2); this.sparks.emit(w.x, w.y, w.z, { n: 1, color: [0x4ff5e6, 0xffffff], speed: .5, g: -3, size: .13, life: .5 }); }
    boom(t, () => { if (!this.on(p)) return; const w = this.spot(box, 0, 3.6, 1.4); this.sparks.emit(w.x, w.y, w.z, { n: 90, color: [0x4ff5e6, 0x1fb8ae, 0xffffff], speed: 6, g: 0, size: .2, life: 1, vz: 9 }); this.shake = Math.max(this.shake, 1.1); this.onboom?.(); }); };
});
also('flight', function (g) {
  const go = beat(1.15); return (p, t) => go(t, (k) => { if (this.on(p)) this.sparks.rocket((hash(k, 1, 9) - .35) * 26, g.position.y - 9, -13 - hash(k, 2, 9) * 9, [0xf09bff, 0xffd24a, 0x7fe3b0, 0x8fd0ff, 0xff8a7a][k % 5], 11 + hash(k, 3, 9) * 8, .9); });
});
also('dragon', function (g) {
  const m = this.mob('ender_dragon', { scale: 1, glow: this.mt.dragon_eyes }); m.mat.emissive.set(0x6a4a8a); m.mat.emissiveMap = m.mat.map; m.mat.emissiveIntensity = 1.4; g.add(m.root); const beam = [0, 1, 2].map(() => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffb8f2, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(b); return b; }); let gone = false;
  return (p, t, dt) => {
    const a = t * .5, R = 11, die = smooth((p - .5) / .2), x = c(a) * R + (this.wide ? this.side * .6 : 0), z = -13 + s(a) * 8, y = 2.6 + s(t * .8) * 1.4 + die * 3; m.root.position.set(x, y, z); m.root.rotation.set(-.08, Math.atan2(-s(a) * R, c(a) * 8), s(a) * .12, 'YXZ'); m.root.scale.setScalar(Math.max(.0001, 1 - smooth((p - .66) / .05))); m.animate('idle', t, die); m.hurt(die * (.5 + s(t * 20) * .5));
    beam.forEach((b, i) => { const o = this.crystals[i], X = o.x, Z = o.z, Y = o.y + 2.6, l = Math.hypot(X - x, Y - y - 1, Z - z); b.visible = die < .1; b.position.set((X + x) / 2, (Y + y + 1) / 2, (Z + z) / 2); b.scale.set(.12 + s(t * 12 + i) * .04, .12, l); b.lookAt(this.spot(g, x, y + 1, z)); });
    if (die > .05 && p < .72 && this.on(p) && Math.random() < dt * 50) { const w = this.spot(g, x, y + 1, z); this.sparks.emit(w.x, w.y, w.z, { n: 3, color: [0xffffff, 0xd58bff, 0x7a2fb0], speed: 6, g: 0, size: .22, life: .9, spread: 3 }); }
    if (p > .69 !== gone) { gone = p > .69; if (gone && this.on(p)) { const w = this.spot(g, x, y + 1, z); this.sparks.emit(w.x, w.y, w.z, { n: 220, color: [0xffffff, 0xd58bff, 0xf09bff], speed: 11, g: 1, size: .3, life: 1.7, ball: true }); this.shake = 1.2; this.onboom?.(); } }
  };
});

/* ---------- new chapters ---------- */
// a house that builds itself out of what the server really places
W.make_built = function (g) {
  const box = new THREE.Group(); g.add(box); const L = { cobblestone: [], deepslate_tiles: [], dark_oak_planks: [], glowstone: [], netherrack: [], cobbled_deepslate: [] }, add = (k, x, y, z) => L[k].push([x, y, z]);
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) { add(hash(x, 1, z) > .75 ? 'netherrack' : 'cobblestone', x, 0, z); }
  for (let y = 1; y <= 4; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { if (Math.abs(x) < 3 && Math.abs(z) < 3) continue; const door = z === 3 && x === 0 && y < 3, win = (y === 2 || y === 3) && (Math.abs(x) === 2 || Math.abs(z) === 1) && !(Math.abs(x) === 3 && Math.abs(z) === 3); if (door) continue; if (win && y === 3) { add('glowstone', x, y, z); continue; } add(Math.abs(x) === 3 && Math.abs(z) === 3 ? 'dark_oak_planks' : 'deepslate_tiles', x, y, z); }
  for (let k = 0; k < 5; k++) for (let z = -4; z <= 4; z++) for (const x of k === 4 ? [0] : [-4 + k, 4 - k]) { add('cobbled_deepslate', x, 5 + k * .999, z); if (Math.abs(z) === 3) for (let i = x + 1; i <= -x - 1; i++) add('deepslate_tiles', i, 5 + k, z); }
  const all = Object.values(L).reduce((a, b) => a + b.length, 0), M = Object.entries(L).map(([k, l]) => [this.inst(this.m[k], l.length, box), l.map((q) => [...q, (q[1] + hash(q[0], q[1], q[2])) / 10.5, hash(q[2], q[0], 7)])]); const a = this.actor(top(this.data, (p) => p.placed || 0), box, { scale: 1.15 }); void all; const go = beat(.8);
  return (p, t, dt) => { this.place(box, 1); const S = this.wide ? .86 : .62; box.scale.setScalar(S); box.position.y += this.wide ? -4.2 : -2.4; box.position.z = -4.5; box.rotation.set(.12, .55 + t * .16, 0); const q = (p - .02) / .5;
    M.forEach(([m, l]) => { l.forEach(([x, y, z, o, h], i) => { const e = clamp((q - o * .86) / .1), f = 1 - (1 - e) ** 3, b = e < 1 ? s(e * PI) * .25 : 0; this.put(m, i, lerp(x + (h - .5) * 9, x, f), lerp(y + 13, y, f), lerp(z + (hash(i, 2, 1) - .5) * 9, z, f), e > 0 ? 1 + b : .0001, (1 - f) * 5, (1 - f) * 4, 0); }); m.instanceMatrix.needsUpdate = true; });
    const k = clamp(q); a.animate(k < 1 ? 'build' : 'cheer', t, dt); const f = t * .9; a.wrap.position.set(k < 1 ? c(f) * 5.6 : 0, k < 1 ? .5 + Math.abs(s(t * 4)) * .5 : 9.5, k < 1 ? s(f) * 5.6 : 0); a.wrap.rotation.y = k < 1 ? -f - PI / 2 : -box.rotation.y; go(t, () => { if (k > 0 && k < 1 && this.on(p)) { const w = this.spot(box, (Math.random() - .5) * 6, 1 + k * 8, 3); this.sparks.emit(w.x, w.y, w.z, { n: 12, color: [0xb9b4aa, 0x7d7a74], speed: 2.4, size: .14 }); } }); };
};
// the rivalry of the year, with hearts
W.make_duel = function (g) {
  const box = new THREE.Group(); g.add(box); const d = this.data.server.duels[0], A = [d[0], d[2]].map((n) => this.actor(n, box, { scale: 1.9, tool: 'netherite_sword' })); pad(this, box, this.m.polished_blackstone_bricks, 5, -.5, 3); pad(this, box, this.m.magma, 1.4, -.44);
  // hearts straight from the game's screen: they hang over the fighter and always face the viewer
  const rows = [0, 1].map(() => { const o = new THREE.Group(); box.add(o); o.m = ['container', 'full', 'half'].map((k) => { const mat = new THREE.MeshBasicMaterial({ vertexColors: true }); mat.geo = this.items['heart_' + k]; return this.inst(mat, 10, o); }); return o; }), back = new THREE.Quaternion(); const hp = [20, 20], swing = beat(.72); let hitAt = [-9, -9], over = -9, won = 0;
  return (p, t, dt) => {
    this.place(box, .95); const S = this.wide ? .92 : .66; box.scale.setScalar(S); box.position.y += this.wide ? -3.4 : -2.2; box.position.z = -2.2; box.rotation.set(.1, s(t * .3) * .55, 0); back.copy(box.quaternion).invert();
    swing(t, (k) => { if (!this.on(p) || t - over < 2.6) return; if (hp[0] <= 0 || hp[1] <= 0) { hp[0] = hp[1] = 20; } const v = hash(k, 3, 3) < d[1] / (d[1] + d[3]) ? 1 : 0; hp[v] = Math.max(0, hp[v] - 4 - Math.floor(hash(k, 4, 4) * 3)); hitAt[v] = t; const w = this.spot(box, v ? 1.2 : -1.2, 2.4, 0); this.sparks.emit(w.x, w.y, w.z, { n: 18, color: [0xffffff, 0xffd24a, 0xff6259], speed: 5, up: 1.5, size: .12 }); if (hp[v] <= 0) { over = t; won = 1 - v; const q = this.spot(box, v ? 1.7 : -1.7, 1.6, 0); this.sparks.emit(q.x, q.y, q.z, { n: 60, color: [0xe8eef2, 0xb9c4cc], speed: 3, up: 2, g: 1, size: .24, life: 1.1 }); this.shake = Math.max(this.shake, .6); } });
    A.forEach((a, i) => { const m = i ? 1 : -1, h = clamp(1 - (t - hitAt[i]) / .4), rest = t - over < 2.6, dead = rest && won !== i; a.animate(rest ? 'cheer' : 'fight', t + i * .36, dt); a.wrap.visible = !dead; a.wrap.position.set(m * (1.55 + h * .8 - Math.max(0, s(t * 4.3 + i * PI)) * .3), h * .35, 0); a.wrap.rotation.y = -m * PI / 2; a.mats.forEach((q) => q.color.setRGB(1, 1 - h * .6, 1 - h * .6)); });
    rows.forEach((o, v) => { const a = A[v], H = .4; o.visible = a.wrap.visible; o.position.set(a.wrap.position.x, 4.75, 0); o.quaternion.copy(back); if (o.visible && this.on(p)) this.tag(a.p.name, o, 0, 1 + (this.wide ? 0 : v * .55), 0, .95);
      for (let n = 0; n < 10; n++) { const X = (n % 5 - 2) * H, Y = Math.floor(n / 5) * -H + H / 2 + (hp[v] <= 6 ? s(t * 22 + n * 1.9) * .05 : 0), w = hp[v] - n * 2; o.m.forEach((m, k) => this.put(m, n, X, Y, k ? .03 : 0, (k === 0 || (k === 1 ? w >= 2 : w === 1)) ? .435 : .0001)); } o.m.forEach((m) => { m.instanceMatrix.needsUpdate = true; }); });
  };
};
// a creeper sneaks up on somebody who dances
W.make_oops = function (g) {
  const box = new THREE.Group(); g.add(box); const a = this.actor(top(this.data, (p) => p.causes?.boom2 || 0), box, { scale: 1.9 }), m = this.mob('creeper', { scale: 1.9 }); box.add(m.root); const land = pad(this, box, this.m.soul_sand, 5.2, -.5, 3), LEN = 5.2; const bang = beat(LEN, 2.7), back = beat(LEN, 4.6);
  return (p, t, dt) => {
    this.place(box, 1); const S = this.wide ? .95 : .68; box.scale.setScalar(S); box.position.y += this.wide ? -3.6 : -2.4; box.position.z = -2; box.rotation.set(.14, -.35 + s(t * .3) * .25, 0); const q = ((t % LEN) + LEN) % LEN, e = q - 2.7, swell = smooth((q - 1.7) / 1);
    m.root.visible = q < 2.7; m.root.position.set(lerp(-4.6, -1.5, smooth(q / 1.7)), 0, 0); m.root.rotation.y = PI / 2; m.animate(q < 1.7 ? 'walk' : 'idle', t); const f = 1.9 * (1 + swell * .28 + (swell > 0 ? s(t * 40) * .03 : 0)); m.root.scale.set(f, f * (1 - swell * .06), f); m.mat.emissive.setScalar(swell > 0 ? (s(t * 26) > 0 ? .75 : 0) * swell : 0);
    const fly = e > 0 && e < 1.9; a.animate(fly ? 'air' : q > 2.2 && q < 2.7 ? 'idle' : 'dance', t, dt); a.wrap.visible = !(e > 1.5 && e < 1.9); a.wrap.rotation.set(fly ? -e * 7 : 0, fly ? e * 5 : q > 2.2 && q < 2.7 ? -PI / 2 : .7, fly ? e * 4 : 0); a.wrap.position.set(.9 + (fly ? e * 3.4 : 0), fly ? Math.max(-9, e * 13 - e * e * 7) : 0, fly ? e * 2 : 0);
    if (e > -.1 && e < 1.6) { land.cells.forEach(([x, y, z], i) => { const l = Math.hypot(x + 1.5, z), k = Math.max(0, 1 - l / 3.4) * (y > -1), up = k * s(clamp(e / 1.3) * PI) * 4 * (.6 + hash(i, 1, 1)); this.put(land, i, x + k * (x + 1.5) * s(clamp(e / 1.3) * PI) * .5, y + Math.max(0, up), z, 1, up * .9, up * .6, 0); }); land.instanceMatrix.needsUpdate = true; }
    bang(t, () => { if (!this.on(p)) return; const w = this.spot(box, -1.5, 1.2, .6); this.sparks.emit(w.x, w.y, w.z, { n: 130, color: [0xffffff, 0xd9d9d9, 0x9a9a9a, 0xffc36b], speed: 8, up: 2, g: 5, size: .26, life: 1 }); this.shake = 1.2; this.onboom?.(); });
    back(t, () => { if (!this.on(p)) return; const w = this.spot(box, .9, 1.4, 0); this.sparks.emit(w.x, w.y, w.z, { n: 26, color: [0xc77dff, 0xffffff], speed: 2.4, g: 1, size: .13 }); });
  };
};
// the station core, vexes around it and the three who held it
W.make_abyss = function (g) {
  const box = new THREE.Group(); g.add(box); const A = this.data.server.abyss.heroes.slice(0, 3).map((n) => this.actor(n, box, { scale: 1.5, tool: 'netherite_sword' })); pad(this, box, this.m.deepslate_tiles, 5, -.5, 2); pad(this, box, this.m.sculk, 1.6, -.42);
  const core = this.inst(this.m.crying_obsidian, 20, box), heart = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), new THREE.MeshBasicMaterial({ color: 0x4ff5e6 })); heart.position.y = 3.6; box.add(heart); const E = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1) E.push([x, y, z]);
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(3, .06, 4, 32), new THREE.MeshBasicMaterial({ color: 0x35d6cc, transparent: true, opacity: .7 })); m.position.y = 3.6; box.add(m); return m; });
  const V = Array.from({ length: 9 }, (_, i) => { const m = this.mob('vex', { scale: 1.9 }); box.add(m.root); m.pop = beat(3.2, i * .36); return m; });
  return (p, t, dt) => {
    this.place(box, .95); const S = this.wide ? .86 : .62; box.scale.setScalar(S); box.position.y += this.wide ? -3.9 : -2.6; box.position.z = -3; box.rotation.set(.16, t * .14, 0); const b = 1 + Math.exp(-((t % 1.2) * 4)) * .25;
    heart.scale.setScalar(b); heart.rotation.set(t, t * 1.3, 0); E.forEach(([x, y, z], i) => { const r = 1.05 * b, a = t * .5, X = x * c(a) - z * s(a), Z = x * s(a) + z * c(a); this.put(core, i, X * r, 3.6 + y * r, Z * r, .5, 0, -a, 0); }); core.instanceMatrix.needsUpdate = true; rings[0].rotation.set(PI / 2 + s(t) * .3, t, 0); rings[1].rotation.set(t * .8, t * .5, 0);
    A.forEach((a, i) => { const f = i * PI * 2 / A.length + .4; a.animate('fight', t + i, dt); a.wrap.position.set(s(f) * 3.1, 0, c(f) * 3.1); a.wrap.rotation.y = f; });
    V.forEach((m, i) => { const q = (((t - i * .36) % 3.2) + 3.2) % 3.2 / 3.2, f = i * 2.4 + Math.floor((t - i * .36) / 3.2) * 1.7, r = lerp(9.5, 3.7, smooth(q * 1.15)); m.root.position.set(s(f) * r, 1.6 + s(t * 2 + i) * .5 + (1 - q) * 2.6, c(f) * r); m.root.rotation.y = f + PI; m.root.scale.setScalar(1.9 * smooth(q * 6)); m.animate('attack', t + i); m.hurt(q > .93 ? 1 : 0); m.pop(t, () => { if (this.on(p)) { const w = this.spot(box, s(f) * 3.7, 2, c(f) * 3.7); this.sparks.emit(w.x, w.y, w.z, { n: 16, color: [0xc3d3dd, 0x4ff5e6, 0xffffff], speed: 3.4, up: 1, size: .13 }); } }); });
  };
};
// every template the server found, on two turning rings
W.make_trims = function (g) {
  const box = new THREE.Group(); g.add(box); const T = this.data.server.trims[1], M = T.map(([k]) => { const m = new THREE.Mesh(this.items[`${k}_armor_trim_smithing_template`], itemMat); box.add(m); return m; }), B = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(this.items.enchanted_book, itemMat); box.add(m); return m; });
  const a = this.actor(top(this.data, (p) => p.trims?.[0] || 0), box, { scale: 1.9 }); a.wrap.position.y = -2; const glint = beat(.16);
  return (p, t, dt) => { this.place(box, 1); if (!this.wide) box.position.y += .6; box.position.z = -3; box.rotation.x = .2; a.animate('cast', t, dt); a.wrap.rotation.y = -.25 + s(t * .5) * .3; const q = smooth((p + .06) / .35);
    M.forEach((m, i) => { const f = i / M.length * PI * 2 + t * .3, r = lerp(14, 5, q); m.position.set(s(f) * r, s(f * 2 + t) * .5 + (1 - q) * hash(i, 1, 1) * 14, c(f) * r); m.rotation.y = f + s(t + i) * .3; m.scale.setScalar(1.5 + (c(f) + 1) * .35); });
    B.forEach((m, i) => { const f = -i / 7 * PI * 2 - t * .55, r = lerp(16, 2.9, q); m.position.set(s(f) * r, 3.3 + s(t * 2 + i) * .35, c(f) * r); m.rotation.set(0, f, s(t * 2 + i) * .2); m.scale.setScalar(1.15); });
    glint(t, (k) => { if (!this.on(p)) return; const m = M[k % M.length], w = this.spot(box, m.position.x, m.position.y, m.position.z); this.sparks.emit(w.x, w.y, w.z, { n: 5, color: [0xc77dff, 0xffd24a, 0xffffff], speed: 1.2, g: -.6, size: .09, life: .9 }); }); };
};
// a bell that never rests, someone crawling round it and someone with a cake
W.make_odd = function (g) {
  const box = new THREE.Group(); g.add(box); pad(this, box, this.m.grass, 5.2, -.5, 3); const bell = this.mob('bell', { scale: 2.4, centre: false }), hang = new THREE.Group(); hang.add(bell.root); bell.root.position.set(-1.2, 0, -1.2); hang.position.set(0, 2.05, 0); box.add(hang);
  const B = .6, post = this.inst(this.m.dark_oak_log, 23, box); for (let i = 0; i < 14; i++) this.put(post, i, i % 2 ? 2.1 : -2.1, (Math.floor(i / 2) + .5) * B, 0, B); for (let i = 0; i < 9; i++) this.put(post, 14 + i, (i - 4) * B, 7.5 * B, 0, B, 0, 0, PI / 2); this.cube('dark_oak_planks', box, .3).position.set(0, 4.08, 0);
  const ring = this.actor(top(this.data, (p) => p.odd?.bell || 0), box, { scale: 1.5 }), crawl = this.actor(top(this.data, (p) => p.odd?.crawl || 0), box, { scale: 1.5 }), cake = this.actor(top(this.data, (p) => p.odd?.cake || 0), box, { scale: 1.5 }); cake.hold(this.items.cake, { size: .7, tool: false });
  const waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .03, 4, 28), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true })); box.add(m); return m; }), ding = beat(1.5);
  return (p, t, dt) => { this.place(box, 1); const S = this.wide ? .9 : .64; box.scale.setScalar(S); box.position.y += this.wide ? -3.6 : -2.4; box.position.z = -2.2; box.rotation.set(.14, -.3 + s(t * .25) * .35, 0); const q = (t % 1.5) / 1.5; bell.animate('idle', t % 1.5, (1 - q) ** 2);
    ring.animate(q < .2 || q > .85 ? 'five' : 'idle', t, dt); ring.wrap.position.set(.7, 0, 2); ring.wrap.rotation.y = PI + .2; const f = t * .28; crawl.animate('crawl', t, dt); crawl.wrap.position.set(s(f) * 4, 0, c(f) * 4); crawl.wrap.rotation.y = f + PI / 2; cake.animate('eat', t, dt); cake.wrap.position.set(-2.9, 0, 1.5); cake.wrap.rotation.y = .3;
    waves.forEach((m, i) => { const k = clamp(q * 1.4 - i * .16); m.position.set(0, 3.1, 0); m.scale.setScalar(.6 + k * 5); m.material.opacity = k > 0 ? (1 - k) * .8 : 0; }); ding(t, () => { if (this.on(p)) { const w = this.spot(box, 0, 2.8, 1); this.sparks.emit(w.x, w.y, w.z, { n: 12, color: [0xffe27a, 0xffffff], speed: 3, up: 1, size: .1 }); this.onbell?.(); } }); };
};
// the egg goes round everyone who has carried it
W.make_egg = function (g) {
  const box = new THREE.Group(); g.add(box); const H = this.data.server.egg.holders, n = H.length, R = 4.7, A = H.map((k, i) => { const f = i / n * PI * 2, a = this.actor(k, box, { scale: 1.35 }), q = new THREE.Group(); a.wrap.position.set(s(f) * R, 0, c(f) * R); a.wrap.rotation.y = f + PI; q.position.set(s(f) * R, 0, c(f) * R); box.add(q); pad(this, q, this.m.end_stone, 1.1, -.5, 2); return a; });
  const egg = this.block('dragon_egg', box, 1.5);
  const E = [0, 1].map(() => { const e = this.mob('enderman', { scale: 1.35 }); box.add(e.root); e.blink = beat(2.6, Math.random()); e.at = [0, 0]; return e; }), T = 1.25, pass = beat(T);
  return (p, t, dt) => {
    this.place(box, 1); const S = this.wide ? .86 : .6; box.scale.setScalar(S); box.position.y += this.wide ? -2.6 : -1.6; box.position.z = -4.2; box.rotation.set(.34, -t * .16, 0); const k = Math.floor(t / T), q = t / T - k, fly = smooth((q - .35) / .65), i = k % n, j = (k + 1) % n, P = (x) => [s(x / n * PI * 2) * (R - .1), c(x / n * PI * 2) * (R - .1)], [ax, az] = P(i), [bx, bz] = P(j);
    A.forEach((a, x) => a.animate(x === i && q < .5 || x === j && q > .55 ? 'carry' : 'dance', t + x * .4, dt)); egg.position.set(lerp(ax, bx, fly), 2.95 + s(fly * PI) * 2.3, lerp(az, bz, fly)); egg.rotation.set(fly * 6.283, t, 0);
    if (this.on(p) && Math.random() < dt * 24) { const w = this.spot(box, egg.position.x, egg.position.y + .5, egg.position.z); this.sparks.emit(w.x, w.y, w.z, { n: 1, color: [0xc77dff, 0x7a2fb0], speed: .7, g: 1.5, size: .12, life: .8 }); }
    pass(t, () => { if (this.on(p)) { const w = this.spot(box, ax, 3.2, az); this.sparks.emit(w.x, w.y, w.z, { n: 14, color: [0xf09bff, 0xffffff], speed: 2.6, size: .11 }); } });
    E.forEach((e, x) => { e.blink(t, (b) => { const f = hash(b, x, 1) * 6.28, r = 7 + hash(b, x, 2) * 2; const puff = () => { if (this.on(p)) { const w = this.spot(box, e.at[0], 1.8, e.at[1]); this.sparks.emit(w.x, w.y, w.z, { n: 18, color: [0xc77dff, 0x5a1f8a], speed: 1.6, g: .5, size: .12, spread: 1.6 }); } }; puff(); e.at = [s(f) * r, c(f) * r]; puff(); }); e.root.position.set(e.at[0] || 7, -.3, e.at[1] || 5); e.root.rotation.y = Math.atan2(-e.at[0], -e.at[1]); e.animate('idle', t + x); });
  };
};
void PX;
