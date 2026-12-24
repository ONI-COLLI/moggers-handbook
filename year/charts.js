// Charts as places: the online line is a mountain range, the week is a city, friendships are a constellation.
// A piece may leave words for the page: `this.tags` (text pinned to a point of the world) and `this.note` (what the chart shows now).
import * as THREE from './lib/three.module.min.js';
import { Avatar, BOX, World, clamp, hash, lerp, smooth } from './scene.js';
import { itemMat } from './mobs.js';
const s = Math.sin, c = Math.cos, PI = Math.PI, W = World.prototype, V = THREE.Vector3, ease = (dt, k) => 1 - Math.exp(-dt * k);
const beat = (len, at = 0) => { let n = null; return (t, fn) => { const k = Math.floor((t - at) / len); if (n !== null && k > n) fn(k); n = k; }; };
const flat = (o) => new THREE.MeshLambertMaterial({ color: 0xffffff, ...o });
export const PALETTE = [0xffd24a, 0x5decf5, 0xff7a6b, 0x7fe3b0, 0xc99bff, 0xffa35c, 0x8fd0ff, 0xf09bff, 0xa8d060, 0xff9fc0];
export const firstAt = (p, n) => Math.floor(clamp((p - .08) / .6, 0, .9999) * n);      // whose turn it is in the chapter about the first ones
export const EVENTS_FROM = .05, EVENTS_LEN = .64;      // which part of the chapter the season's walk takes; the page uses the same numbers

Object.assign(W, {
  tag(text, o, x, y, z, k = 1) { const v = o.localToWorld(new V(x, y, z)); this.tags.push([text, v.x, v.y, v.z, k]); },
  // A head that hangs in the scene; the mouse finds it and the page shows the name.
  bust(name, g, size = 1) { const p = typeof name === 'string' ? this.data.players.find((q) => q.name === name) : name, a = new Avatar(this.heads[this.data.players.indexOf(p)], p.slim, true); a.p = p; a.size = size; a.root.scale.setScalar(size); g.add(a.root); return a; },
  // The bust under the mouse, if any.
  over(list, reach = .085) { if (!this.aimed) return null; let best = reach, hit = null; const v = this.tmp2 ??= new V(); for (const a of list) { if (!a.root.visible || a.root.scale.x < .1) continue; a.root.getWorldPosition(v).project(this.cam); const d = Math.hypot((v.x - this.mouse[0]) * this.cam.aspect, v.y + this.mouse[1]); if (d < best) { best = d; hit = a; } } if (hit) this.hover = hit; return hit; },
  // A net the visitor can turn: it drifts by itself, a drag takes over, and a head under the cursor slows it down.
  orbit(o, box, dt, slow) {
    this.orb = o; o.x ??= .15; o.y ??= 0; o.vy ??= 0; o.vx ??= 0; const held = this.drag && this.drag.o === o; o.idle = held ? 0 : Math.min(1, (o.idle ?? 1) + dt * .3);
    if (held) { o.y += this.drag.dx; o.x += this.drag.dy; if (dt > 0) { o.vy = clamp(lerp(o.vy, this.drag.dx / dt, .4), -4, 4); o.vx = clamp(lerp(o.vx, this.drag.dy / dt, .4), -3, 3); } this.drag.dx = this.drag.dy = 0; }
    else { o.y += (o.vy + (this.still || slow ? 0 : .16 * o.idle)) * dt; o.x += o.vx * dt; const f = Math.exp(-dt * 2.6); o.vy *= f; o.vx *= f; }
    o.x = clamp(o.x, -1.35, 1.35); box.rotation.set(o.x, o.y, 0); (this.back ??= new THREE.Quaternion()).copy(box.quaternion).invert();
  },
  // Turns a head in a net back to the viewer.
  toView(a, yaw, roll = 0) { a.root.quaternion.setFromEuler((this.eul ??= new THREE.Euler()).set(0, yaw, roll)).premultiply(this.back); },
  // Names: the ties of the head under the cursor, or else the biggest heads that are in front.
  netTags(A, box, hit, ties) {
    const v = this.tmp3 ??= new V(); if (hit) { ties(hit).slice(0, 9).forEach(([a, text]) => this.tag(text, box, ...a.root.position.toArray().map((x, i) => x + (this.lift ??= new V()).set(0, -.75 * a.size, 0).applyQuaternion(this.back).getComponent(i)), .8)); return; }
    let n = 0; for (const a of A) { if (n >= (this.wide ? 9 : 5)) break; v.copy(a.root.position).applyQuaternion(box.quaternion); if (v.z < .4) continue; n++; this.lift ??= new V(); this.lift.set(0, -.72 * a.size, 0).applyQuaternion(this.back).add(a.root.position); this.tag(a.p.name, box, this.lift.x, this.lift.y, this.lift.z, .72); }
  },
  // A bar from one point to another.
  beam(m, i, a, b, w) { const d = this.dummy, l = a.distanceTo(b); d.position.copy(a).lerp(b, .5); d.up.set(0, 1, 0); d.lookAt(b); d.scale.set(w, w, Math.max(l, .0001)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); d.rotation.set(0, 0, 0); },
});

/* ---------- online through the season: a range of mountains, flown along ---------- */
W.make_pulse = function (g) {
  const S = this.data.server, O = S.online.v, n = O.length, step = .36, box = new THREE.Group(), move = new THREE.Group(); g.add(box); box.add(move);
  const lists = { grass: [], dirt: [], stone: [], snow: [] }, rows = [[0, 1], [1, .72], [-1, .46], [2, .5], [3, .3]], H = (i) => 1 + O[clamp(i, 0, n - 1)] * 1.12;
  for (let i = -40; i < n + 40; i++) for (const [r, k] of rows) {
    const wild = i < 0 || i >= n, near = wild ? 1.5 : r ? (H(i - 1) + H(i) + H(i + 1)) / 3 * k + hash(i, r, 5) * 1.6 : H(i), h = Math.max(1, Math.round(near)), hour = (((i % 48) + 48) % 48) / 2, night = hour < 6 || hour >= 22 ? .5 : 1;
    for (let y = 0; y < h; y++) { const e = y === h - 1; lists[e ? (h >= 15 ? 'snow' : 'grass') : h - y < 4 ? 'dirt' : 'stone'].push([i, y, -r, (e ? (h >= 15 ? 1.9 : 1.35) : 1.15) * (.8 + hash(i, y, r) * .4) * (r === 3 || r === 2 ? .7 : 1) * night, night < 1]); }
  }
  // Blocks that reach the text crumble away: the vertex shader drops everything left of `cut`.
  const cut = { value: -99 }, crumble = (o) => { const m = o.clone(); m.geo = o.geo; m.onBeforeCompile = (q) => { q.uniforms.cut = cut; q.vertexShader = `uniform float cut;\n${q.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
    vec4 own = modelMatrix * instanceMatrix[3]; float gone = 1. - smoothstep(cut, cut + 1.8, own.x - fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 43758.5) * 1.6);
    mvPosition.xyz += vec3(-gone * 1.5, -gone * gone * 16., 0.); gl_Position = projectionMatrix * mvPosition;`); }; return m; };
  const mats = { grass: crumble(this.m.grass), dirt: crumble(this.m.dirt), stone: crumble(this.m.stone), snow: crumble(flat()) };
  for (const [k, l] of Object.entries(lists)) { if (!l.length) continue; const m = this.inst(mats[k], l.length, move); m.instanceMatrix.setUsage(THREE.StaticDrawUsage); l.forEach(([x, y, z, v, night], i) => { this.put(m, i, x, y, z); m.setColorAt(i, night ? this.col.setRGB(v * .8, v * .95, v * 1.5) : this.col.setScalar(v)); }); }
  const at = (iso) => Math.floor((new Date(`${iso}:00Z`) - new Date(`${this.data.from}T00:00:00Z`)) / 60000 / S.online.step), top = at(S.peak[1]);
  const flag = new THREE.Mesh(BOX, this.m.gold_block); move.add(flag); const a = this.actor(this.data.players[0], box, { scale: 1.15, wings: true }), trail = beat(.05), fire = beat(1.1);
  return (P, t, dt) => {
    const p = P - .12, X = this.wide ? 3.4 : 0, k = this.wide ? step : .26, f = clamp((p - .03) / .68) * (n - 1), i = Math.round(f), v = O[clamp(i, 0, n - 1)];
    box.position.set(X, this.wide ? -6.1 : 1.3, -6); cut.value = this.wide ? -2.2 : -99; const seen = !this.wide || X + (top - f) * k > .3; move.scale.set(k, k * .92 * smooth(P / .16) + .0001, k); move.position.x = -f * k;
    const h = Math.max(...[-3, -2, -1, 0, 1, 2, 3, 4, 5].map((d) => H(i + d))) * k * .92 + 1.2; this.pulseY = lerp(this.pulseY ?? h, h, ease(dt, 3)); a.animate('fly', t, dt); a.wrap.position.set(0, this.pulseY, 0); a.wrap.rotation.y = 1.9;
    flag.position.set(top, H(top) + 1 + s(t * 3) * .3, 0); flag.rotation.y = t * 2; flag.scale.setScalar(seen ? 2 : .0001);
    trail(t, () => { if (!this.on(p)) return; const w = this.spot(box, -.6, this.pulseY + .7, 0); this.sparks.emit(w.x, w.y, w.z, { n: 1, color: [0xffffff, 0xffd9a0], speed: .4, g: 0, size: .09, life: .7, vx: -3 }); });
    if (Math.abs(f - top) < 30 && seen) { this.tag(`${S.peak[0]} игроков`, move, top, H(top) + 4, 0); fire(t, (q) => this.sparks.rocket(X + (top - f) * k + (hash(q, 1, 1) - .5) * 4, g.position.y - 2, -6, PALETTE[(q + 10) % 10], 6, .7)); }
    const d = new Date(new Date(`${this.data.from}T00:00:00Z`).getTime() + i * S.online.step * 60000); this.note = { day: d.getUTCDate(), month: d.getUTCMonth(), hour: d.getUTCHours(), n: v };
  };
};

/* ---------- newcomers: heads fall on the day they first came ---------- */
W.make_fresh = function (g) {
  const box = new THREE.Group(); g.add(box); const D = this.data.server.days, idx = Object.fromEntries(D.map(([d], i) => [d, i])), N = D.map(() => 0), G = .56, A = [];
  for (const p of [...this.data.players].reverse()) { const i = idx[p.first]; if (i === undefined) continue; const a = this.bust(p, box, .98); a.day = i; a.slot = N[i]++; A.push(a); }
  const floor = this.inst(this.m.grass, D.length * 2, box), at = (i) => (i - D.length / 2 + .5) * G;
  return (P, t, dt) => {
    this.place(box, .98); const q = this.wide ? 1 : .6; box.scale.setScalar(q); box.position.y += this.wide ? -5.2 : -1.8; box.position.z = -3.6; box.rotation.y = -.12 + s(t * .3) * .07;
    D.forEach((_, i) => { for (let z = 0; z < 2; z++) this.put(floor, i * 2 + z, at(i), -.28, -z * G, G * smooth(P / .14 - i * .02)); }); floor.instanceMatrix.needsUpdate = true;
    A.forEach((a) => { const start = .08 + a.day * .013 + a.slot * .012, k = clamp((P - start) / .13), b = k < .6 ? (k / .6) ** 2 : 1 - s((k - .6) / .4 * PI) * .06; a.spin = Math.max(0, (a.spin || 0) - dt * 1.2);
      a.root.visible = k > 0; a.root.position.set(at(a.day), a.slot * .52 + (1 - b) * 13 + .26 + (k >= 1 ? Math.max(0, s(t * 2.4 - a.day * .35)) * .05 * (a.slot + 1) * .4 : 0), 0); a.root.rotation.set((1 - b) * 4, s(t * .6 + a.day) * .3 + smooth(a.spin) * 12.566, 0); a.root.scale.setScalar(a === this.freshHit ? 1.25 : .98); });
    this.freshHit = this.over(A, .06); if (P > .5) D.forEach(([d], i) => { if (N[i] >= 5) this.tag(`+${N[i]}`, box, at(i), N[i] * .52 + .55, 0, .9); if (i % 5 === 0 || i === D.length - 1) this.tag(String(+d.slice(8)), box, at(i), -.95, 0, .8); });
  };
};

/* ---------- the week as a city: seven streets, twenty-four houses each ---------- */
W.make_heat = function (g) {
  const box = new THREE.Group(); g.add(box); const M = this.data.server.heat, max = Math.max(...M.flat()), G = .52, tall = 4.6, m = this.inst(flat(), 168, box), lit = this.inst(new THREE.MeshBasicMaterial({ color: 0xffe9b0 }), 168, box); let hot = [0, 0]; M.forEach((r, w) => r.forEach((v, h) => { if (v === max) hot = [w, h]; }));
  const ramp = [0x24314f, 0x3b6ea8, 0x3fb8a6, 0xe8c04a, 0xff7a3a].map((x) => new THREE.Color(x)), shade = (v) => { const q = clamp(v) * 3.999, i = Math.floor(q); return this.col.copy(ramp[i]).lerp(ramp[i + 1], q - i); }, week = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], scan = beat(.09);
  M.forEach((r, w) => r.forEach((v, h) => { m.setColorAt(w * 24 + h, shade(v / max)); }));
  return (P, t) => {
    this.place(box, .93); const q = this.wide ? .74 : .5; box.scale.setScalar(q); box.position.y += this.wide ? -2.2 : -.6; box.position.z = -3.5; box.rotation.set(.62, -.3 + s(t * .22) * .12, 0); const now = (t * 3.4) % 30;
    M.forEach((r, w) => r.forEach((v, h) => { const i = w * 24 + h, k = smooth((P - .06 - h * .008 - w * .012) / .2), wave = Math.exp(-((h - now) ** 2) * .9), y = (.12 + v / max * tall) * k * (1 + wave * .1) + .001, x = (h - 11.5) * G, z = (w - 3) * G * 1.35; this.put(m, i, x, y / 2, z, [G * .84, y, G * 1.12]); this.put(lit, i, x, y + .03, z, wave > .2 && v > 0 ? [G * .84, .05, G * 1.12] : .0001); }));
    m.instanceMatrix.needsUpdate = lit.instanceMatrix.needsUpdate = true;
    if (P > .3) { week.forEach((d, w) => (this.wide || w % 3 === 0) && this.tag(d, box, -13.7 * G, .1, (w - 3) * G * 1.35, .85)); for (const h of [0, 6, 12, 18]) this.tag(`${h}:00`, box, (h - 11.5) * G, 0, 5.1 * G, .75); this.tag('Пик недели', box, (hot[1] - 11.5) * G, tall + .8, (hot[0] - 3) * G * 1.35); }
    scan(t, (k) => { if (this.on(P) && P > .3 && hash(k, 2, 2) > .55) { const w = this.spot(box, (hot[1] - 11.5) * G, tall + .2, (hot[0] - 3) * G * 1.35); this.sparks.emit(w.x, w.y, w.z, { n: 2, color: [0xff7a3a, 0xffd24a], speed: .8, g: -2, size: .09, life: .9 }); } });
  };
};

/* ---------- never missed a day: two runners on a road of days ---------- */
W.make_streak = function (g) {
  const box = new THREE.Group(); g.add(box); const D = this.data.server.days.length, who = this.data.players.filter((p) => p.days >= D).slice(0, 3), A = (who.length ? who : [this.data.players[0]]).map((p) => this.actor(p, box, { scale: 1.6 })), n = 26, G = 1.02;
  const road = this.inst(this.m.stone, n * 4, box), gold = this.inst(this.m.gold_block, n, box), dust = beat(.12); for (let i = 0; i < n * 4; i++) road.setColorAt(i, this.col.setScalar(.65 + hash(i, 1, 1) * .4));
  return (P, t, dt) => {
    this.place(box, .95); const q = this.wide ? .95 : .62, run = t * 3.4, off = run % 3; box.scale.setScalar(q); box.position.y += this.wide ? -2.6 : -1.4; box.position.z = -2.6; box.rotation.set(.2, .5, 0);
    for (let i = 0; i < n; i++) { const x = (i - n / 2) * G - off * G, up = smooth((P + .05 - Math.abs(i - n / 2) * .012) / .14), day = Math.floor(run / 3) + Math.floor(i / 3), mark = i % 3 === 0; for (let z = 0; z < 4; z++) this.put(road, i * 4 + z, x, -.5 - (1 - up) * 9 - (hash(i + Math.floor(run / 3) * 3, z, 3) > .8 ? .08 : 0), (z - 1.5) * G, mark && z === 3 ? .0001 : 1.01); this.put(gold, i, x, -.5 - (1 - up) * 9, 1.5 * G, mark ? 1.01 : .0001); if (mark && P > .2 && Math.abs(x) < 7.5) this.tag(String((((day - 4) % D) + D) % D + 1), box, x, .35, 2.1 * G, .9); }
    road.instanceMatrix.needsUpdate = gold.instanceMatrix.needsUpdate = true;
    A.forEach((a, i) => { a.animate('run', t + i * .3, dt); a.wrap.position.set(i * 2.6 - (A.length - 1) * 1.3 + s(t * .7 + i * 2) * .4, 0, -.6 + (i % 2) * .5); a.wrap.rotation.y = PI / 2; if (P > .2) this.tag(a.p.name, box, a.wrap.position.x, 3.75, a.wrap.position.z); });
    dust(t, (k) => { if (!this.on(P)) return; const a = A[k % A.length], w = this.spot(box, a.wrap.position.x - .4, .1, a.wrap.position.z); this.sparks.emit(w.x, w.y, w.z, { n: 3, color: [0xb8b2a6, 0x8d8d8d], speed: 1, up: 1.2, size: .1, life: .5, vx: -1.6 }); });
  };
};

/* ---------- a net of heads: friends hang close to each other ---------- */
// Springs pull tied heads together, everybody else pushes apart. The result does not depend on chance, so everyone sees the same map.
function settle(names, ties, { near, far, spread, turns = 260 }) {
  const N = names.map((n, i) => { const f = i * 2.399963, y = 1 - (i + .5) / names.length * 2, r = Math.sqrt(1 - y * y), k = spread * Math.cbrt(i + 1); return new V(c(f) * r * k, y * k, s(f) * r * k); }), id = Object.fromEntries(names.map((n, i) => [n, i])), F = N.map(() => new V()), d = new V();
  for (let k = 0; k < turns; k++) {
    const heat = .16 * (1 - k / turns) + .01; F.forEach((f, i) => f.copy(N[i]).multiplyScalar(-.09));
    for (let i = 0; i < N.length; i++) for (let j = 0; j < i; j++) { d.subVectors(N[i], N[j]); const l = Math.max(d.length(), .2); d.multiplyScalar(4.2 / l ** 3); F[i].add(d); F[j].sub(d); }
    for (const [a, b, w] of ties) { const i = id[a], j = id[b], rest = lerp(far, near, w); d.subVectors(N[j], N[i]); const l = Math.max(d.length(), .01); d.multiplyScalar((l - rest) / l * (.35 + w * .5)); F[i].add(d); F[j].sub(d); }
    N.forEach((p, i) => p.addScaledVector(F[i], heat));
  }
  return N;
}
W.make_web = function (g) {
  const E = this.data.server.web, max = Math.max(...E.map((e) => e[2])), pl = Object.fromEntries(this.data.players.map((p) => [p.name, p])), names = [...new Set(E.flatMap((e) => e.slice(0, 2)))].sort((a, b) => pl[b].hours - pl[a].hours), ties = E.map(([a, b, h]) => [a, b, h / max]);
  const N = settle(names, ties, { near: 2.1, far: 4, spread: 1.6 }), far = Math.max(...N.map((v) => v.length())), box = new THREE.Group(); N.forEach((v) => v.setLength(6.5 * (v.length() / far) ** .62)); g.add(box);
  const A = names.map((n) => this.bust(n, box, .8 + clamp(pl[n].hours / 110) * .8)), id = Object.fromEntries(names.map((n, i) => [n, i])), lines = this.inst(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 }), E.length, box), run = this.inst(new THREE.MeshBasicMaterial({ color: 0xffffff }), E.length, box), orb = {}, q = N.map(() => new V()), mid = new V();
  return (P, t, dt) => {
    this.place(box, .97); box.scale.setScalar(this.wide ? 1 : .68); box.position.z = -2.6; const hot = this.webHit; if (this.on(P)) this.orbit(orb, box, dt, hot); else this.back ??= new THREE.Quaternion(); const grow = smooth((P - .02) / .4);
    A.forEach((a, i) => { const k = smooth(grow * 1.7 - i / A.length * .7); q[i].copy(N[i]).multiplyScalar(k); q[i].y += s(t * .9 + i) * .08; a.root.position.copy(q[i]); a.spin = Math.max(0, (a.spin || 0) - dt * 1.2); this.toView(a, s(t * .6 + i) * .2 + smooth(a.spin) * 12.566); a.root.scale.setScalar(a.size * k * (a === hot ? 1.35 : 1) + .0001); });
    E.forEach(([a, b, h], e) => { const i = id[a], j = id[b], w = h / max, on = hot && (A[i] === hot || A[j] === hot); this.beam(lines, e, q[i], q[j], (.022 + w * w * .12) * grow * (on ? 1.8 : hot ? .5 : 1) + .0001); lines.setColorAt(e, on ? this.col.set(0xffffff) : this.col.setHSL(.42 - w * .3, .75, .3 + w * .32)); const f = (t * (.25 + w * .3) + hash(e, 1, 1)) % 1; mid.copy(q[i]).lerp(q[j], e % 2 ? f : 1 - f); this.put(run, e, mid.x, mid.y, mid.z, w > .3 ? .06 + w * .1 : .0001, t * 3, t * 2, 0); });
    lines.instanceMatrix.needsUpdate = lines.instanceColor.needsUpdate = run.instanceMatrix.needsUpdate = true; this.webHit = P > .3 && this.on(P) && !this.drag?.moved ? this.over(A, .06) : this.drag ? hot : null;
    if (P > .4 && this.on(P)) this.netTags(A, box, this.webHit, (a) => E.filter((e) => e[0] === a.p.name || e[1] === a.p.name).sort((x, y) => y[2] - x[2]).map((e) => { const n = e[0] === a.p.name ? e[1] : e[0]; return [A[id[n]], `${n} ${Math.round(e[2])} ч`]; }));
  };
};
// who beat whom: a sword flies along every tie, as often as it happened
W.make_feud = function (g) {
  const E = this.data.server.feud, max = E[0][2], names = [...new Set(E.flatMap((e) => e.slice(0, 2)))], win = {}; for (const [a, , n] of E) win[a] = (win[a] || 0) + n; names.sort((a, b) => (win[b] || 0) - (win[a] || 0));
  const N = settle(names, E.map(([a, b, n]) => [a, b, n / max]), { near: 2.6, far: 3.6, spread: 1.6 }), far = Math.max(...N.map((v) => v.length())), box = new THREE.Group(); N.forEach((v) => v.setLength(6.2 * (v.length() / far) ** .62)); g.add(box);
  const id = Object.fromEntries(names.map((n, i) => [n, i])), A = names.map((n) => this.bust(n, box, .95 + clamp((win[n] || 0) / 30) * .9)), lines = this.inst(new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: .55 }), E.length, box); let sum = 0; const lot = E.map((e) => (sum += e[2]));
  const F = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(this.items.netherite_sword, itemMat); m.scale.setScalar(.95); box.add(m); m.tick = beat(1.25, i * .25); m.e = i; return m; }), d = new V(), orb = {};
  return (P, t, dt) => {
    this.place(box, .97); box.scale.setScalar(this.wide ? 1 : .68); box.position.z = -2.6; const grow = smooth((P - .02) / .3), hot = this.feudHit; if (this.on(P)) this.orbit(orb, box, dt, hot); else this.back ??= new THREE.Quaternion();
    A.forEach((a, i) => { a.hurt = Math.max(0, (a.hurt || 0) - dt * 2.6); a.spin = Math.max(0, (a.spin || 0) - dt * 1.2); a.root.position.copy(N[i]).multiplyScalar(grow); a.root.position.x += s(t * 40) * a.hurt * .12; this.toView(a, s(t * .7 + i) * .25 + smooth(a.spin) * 12.566, a.hurt * .5); a.root.scale.setScalar(a.size * grow * (a === hot ? 1.3 : 1) + .0001); a.mats.forEach((m) => m.color.setRGB(1, 1 - a.hurt * .7, 1 - a.hurt * .7)); });
    E.forEach(([a, b, n], e) => { const on = hot && (A[id[a]] === hot || A[id[b]] === hot); this.beam(lines, e, A[id[a]].root.position, A[id[b]].root.position, (.02 + n / max * .1) * grow * (on ? 2 : 1) + .0001); }); lines.instanceMatrix.needsUpdate = true;
    F.forEach((m, i) => { const q = (((t - i * .25) % 1.25) + 1.25) % 1.25 / 1.25; m.tick(t, (k) => { const r = hash(k, i, 7) * sum; m.e = lot.findIndex((x) => r <= x); m.done = false; }); const [a, b] = E[m.e], x = A[id[a]].root.position, y = A[id[b]].root.position, f = smooth(q / .8); m.position.copy(x).lerp(y, f); m.position.z += s(f * PI) * 1.4; d.subVectors(y, x); d.applyQuaternion(box.quaternion); m.quaternion.setFromEuler((this.eul ??= new THREE.Euler()).set(0, 0, Math.atan2(d.y, d.x) - PI / 4 - f * 12.566)).premultiply(this.back); m.visible = grow > .9 && q < .82; if (q > .78 && !m.done && this.on(P)) { m.done = true; A[id[b]].hurt = 1; const w = this.spot(box, y.x, y.y, y.z + .4); this.sparks.emit(w.x, w.y, w.z, { n: 12, color: [0xff4a42, 0xffffff, 0xffd24a], speed: 3.4, up: 1, size: .1, life: .6 }); } });
    this.feudHit = P > .3 && this.on(P) && !this.drag?.moved ? this.over(A, .07) : this.drag ? hot : null;
    if (P > .4 && this.on(P)) this.netTags(A, box, this.feudHit, (a) => { const l = {}; for (const [x, y, n] of E) { if (x === a.p.name) (l[y] ??= [0, 0])[0] += n; if (y === a.p.name) (l[x] ??= [0, 0])[1] += n; } return Object.entries(l).sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).map(([n, [w, o]]) => [A[id[n]], `${n} ${w}:${o}`]); });
  };
};

/* ---------- the race for hours, day by day ---------- */
W.make_chase = function (g) {
  const box = new THREE.Group(); g.add(box); const D = this.data.server.days, T = D.length, L = 10, G = .86, cum = this.data.players.map((p) => { let a = 0; return [0, ...p.cal.map((h) => (a += h))]; }), order = (d) => cum.map((r, i) => [r[d], i]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, L).map((x) => x[1]);
  const seen = new Set(); for (let d = 1; d <= T; d++) order(d).forEach((i) => seen.add(i)); const R = [...seen].map((i, k) => { const a = this.bust(this.data.players[i], box, 1.15); a.i = i; a.k = k; a.y = -9; a.on = 0; return a; }), per = 24, m = this.inst(flat(), R.length * per, box);
  R.forEach((a, k) => { for (let b = 0; b < per; b++) m.setColorAt(k * per + b, this.col.set(PALETTE[k % PALETTE.length]).multiplyScalar(.82 + hash(k, b, 2) * .25)); }); const boom = beat(.9); let lead = null;
  return (P, t, dt) => {
    const p = P - .12, f = clamp((p - .04) / .62) * (T - 1) + 1, d = Math.floor(f), q = f - d, v = (i) => lerp(cum[i][d], cum[i][Math.min(T, d + 1)], q), now = R.map((a) => [v(a.i), a]).sort((a, b) => b[0] - a[0]), max = Math.max(4, now[0][0]);
    this.place(box, .06); box.scale.setScalar(this.wide ? 1 : .62); if (!this.wide) box.position.x = -3.35; box.position.y += this.wide ? 3.9 : 2.4; box.position.z = -3; const LEN = this.wide ? 6.6 : 5.9; const jump = this.chaseP !== undefined && Math.abs(this.chaseP - p) > .1; this.chaseP = p;
    now.forEach(([h, a], r) => {
      const on = r < L ? 1 : 0; a.on = jump ? on : lerp(a.on, on, ease(dt, 7)); a.y = jump || a.y < -20 ? -r * G : lerp(a.y, -Math.min(r, L + 1) * G, ease(dt, 6)); const len = h / max * LEN * smooth(P / .14), cell = LEN / (per - 1), w = a.on;
      for (let b = 0; b < per; b++) { const cut = clamp(len / cell - b), x = b * cell + cut * cell / 2; this.put(m, a.k * per + b, x, a.y, 0, cut > .01 && w > .05 ? [cell * cut * .94, .56 * w, .56 * w] : .0001); }
      a.spin = Math.max(0, (a.spin || 0) - dt * 1.2); a.root.visible = w > .05; a.root.position.set(len + .5, a.y + (r === 0 ? Math.abs(s(t * 6)) * .12 : 0), .1); a.root.rotation.set(0, .35 + s(t * 2 + a.k) * .2 + smooth(a.spin) * 12.566, 0); a.root.scale.setScalar(1.15 * w + .001); if (w > .6 && P > .16) this.tag(`${a.p.name}  ${Math.round(h)}`, box, len + .95, a.y, 0, -.9);
    }); m.instanceMatrix.needsUpdate = true;
    const first = now[0][1]; if (lead && lead !== first && this.on(p)) { const w = this.spot(box, first.root.position.x, first.root.position.y, .4); this.sparks.emit(w.x, w.y, w.z, { n: 40, color: [0xffd24a, 0xffffff], speed: 5, up: 2, size: .13 }); this.onlead?.(); } lead = first;
    boom(t, (k) => { if (f >= T - .05 && this.on(p)) this.sparks.rocket((this.wide ? 5 : 0) + (hash(k, 1, 4) - .5) * 9, g.position.y - 5, -7, PALETTE[(k + 10) % 10], 9, .8); });
    this.note = { day: Math.min(T, Math.round(f)), month: 11, lead: first.p.name, n: Math.round(now[0][0]) };
  };
};

/* ---------- the season as a road of islands, one per event ---------- */
W.make_events = function (g) {
  const box = new THREE.Group(); g.add(box); const S = this.data.server, G = 8.5, thing = (k, z = 1.7) => { const m = new THREE.Mesh(this.items[k], itemMat); m.scale.setScalar(z); const o = new THREE.Group(); o.add(m); return o; }, cube = (k, z = 1.3) => { const o = new THREE.Group(); this.cube(k, o, z); return o; }, beast = (k, z, y = 0) => { const m = this.mob(k, { scale: z }), o = new THREE.Group(); o.add(m.root); m.root.position.y = y - 1.4; if (k === 'wither') { m.mat.emissive.set(0xffffff); m.mat.emissiveMap = m.mat.map; m.mat.emissiveIntensity = .9; } o.mob = m; return o; }, person = (n, pose, tool) => { const o = new THREE.Group(), a = this.actor(n, o, { scale: 1.5, tool }); a.wrap.position.y = -1.4; o.man = a; o.pose = pose; return o; };
  const lit = () => { const o = new THREE.Group(), q = new THREE.Group(); q.position.set(-1.35, -1.95, .2); o.add(q); o.tick = beacon(this, q); return o; };
  const first = Object.fromEntries(S.firsts.map(([k, n]) => [k, n]));
  const list = [['grass', cube('grass')], ['stone', person(first['story/mine_diamond'], 'mine', 'netherite_pickaxe')], ['cobblestone', beast('vindicator', 1.4)], ['soul_sand', beast('zombie', 1.4)], ['netherrack', beast('ghast', .42, .9)], ['soul_sand', beast('wither', 1.5, .55)], ['end_stone', beast('ender_dragon', .3, .8)], ['sculk', beast('warden', 1.15)], ['deepslate_tiles', lit()], ['gold_block', thing('totem_of_undying', 2.4)]];
  const at = list.map(([mat, o], i) => { const q = new THREE.Group(), l = []; box.add(q); for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y > -3; y--) if (Math.hypot(x, z) < 2.5 + y * .7 + hash(x + i, y, z) * .4) l.push([x, y, z]); this.ground(this.m[mat], l, q, (k) => .7 + hash(k, i, 3) * .35); o.position.y = 1.95; q.add(o); q.o = o; return q; });
  const steps = this.inst(this.m.purpur_block, (list.length - 1) * 3, box); let was = -1;
  return (P, t, dt) => {
    const p = P - .12, n = list.length, f = clamp((p - EVENTS_FROM) / EVENTS_LEN, 0, .9999) * n, i = Math.floor(f), q = clamp((f - i - .72) / .28); this.walk = lerp(this.walk ?? 0, Math.min(n - 1, i + smooth(q)), ease(dt, 9)); const w = this.walk;
    this.place(box, 1); box.scale.setScalar(this.wide ? 1 : .66); box.position.y += this.wide ? -2 : -1.6; box.position.z = -2;
    at.forEach((o, k) => { const x = (k - w) * G, d = Math.abs(k - w); o.visible = d < 2.6; if (!o.visible) return; o.position.set(x, s(t * .8 + k) * .18 - d * .5 + (1 - smooth(P / .14)) * -12, -d * 1.4); o.scale.setScalar(1 - clamp(d - .3) * .25); const e = o.o; if (e.tick) { e.tick(t, dt, d < .5); e.rotation.y = .4 + s(t * .4) * .3; } else if (e.mob) { e.mob.animate('idle', t); e.rotation.y = .25 + s(t * .6) * .35; } else if (e.man) { e.man.animate(d < .5 ? e.pose : 'idle', t, dt); e.rotation.y = -.35 + s(t * .5) * .25; } else { e.rotation.y = t * .9; e.position.y = 1.95 + s(t * 2) * .15; } });
    for (let k = 0; k < (n - 1) * 3; k++) { const a = Math.floor(k / 3), x = (a + (k % 3 + 1.1) / 4.2 - w) * G; this.put(steps, k, x, s(t * 1.3 + k) * .14 - Math.abs(x) * .06, -Math.abs(x) * .16, Math.abs(x) < 16 ? .5 : .0001, 0, t * .3 + k, 0); } steps.instanceMatrix.needsUpdate = true;
    if (i !== was) { if (was >= 0 && this.on(p)) { const v = this.spot(box, 0, 2.6, .5); this.sparks.emit(v.x, v.y, v.z, { n: 26, color: [PALETTE[i % 10], 0xffffff], speed: 3.4, up: 1.5, size: .11 }); this.onstep?.(); } was = i; }
  };
};

/* ---------- nominations: the four candidates on a podium ---------- */
W.make_noms = function (g) {
  const box = new THREE.Group(); g.add(box); const all = {}, base = this.inst(this.m.gold_block, 4, box), fire = beat(.8); this.cast = (list, pick) => { const o = this.nominee, same = o && o.list.join() === list.join(); this.nominee = { list, pick, at: same ? o.at : this.t, won: pick && !(same && o.pick === pick) ? this.t : same ? o.won : -9 }; for (const n of list) all[n] ??= this.actor(n, box, { scale: 1.45 }); };
  return (P, t, dt) => {
    const N = this.nominee; this.place(box, 1); box.scale.setScalar(this.wide ? .95 : .6); box.position.y += this.wide ? -2.6 : -.4; box.position.z = -2.6; box.rotation.set(.1, s(t * .3) * .12, 0); for (const n in all) all[n].wrap.visible = false; if (!N) return;
    N.list.forEach((n, i) => { const a = all[n], mine = N.pick === n, h = smooth((t - N.at - i * .08) / .35), x = (i - (N.list.length - 1) / 2) * 2.35; a.wrap.visible = true; a.up = lerp(a.up ?? 0, mine ? 1.1 : 0, ease(dt, 7)); a.animate(mine ? 'cheer' : N.pick ? 'give' : i % 2 ? 'wave' : 'idle', t + i * .4, dt); a.wrap.position.set(x, a.up + (1 - h) * 7, 0); a.wrap.rotation.y = -x * .05; this.put(base, i, x, a.up - .75, 0, 1.5); this.tag(n, box, x, a.up + 3.35 + (i % 2) * (this.wide ? 0 : .8), 0, this.wide ? .95 : .82); });
    for (let i = N.list.length; i < 4; i++) this.put(base, i, 0, -99, 0, .001); base.instanceMatrix.needsUpdate = true;
    fire(t, (k) => { if (N.pick && t - N.won < 4 && this.on(P)) this.sparks.rocket(box.position.x + (hash(k, 1, 6) - .5) * 9, g.position.y - 5, -7, PALETTE[(k + 10) % 10], 9, .8); });
  };
};

/* ---------- the first ones: everybody takes the stage in turn ---------- */
// [ground, pose, what the player has, what stands beside]. A prop is built once and may return its own update(t, dt, near).
const UP = .5;      // the top of an island
const solid = (k, z = 1.6) => (w, o) => { w.cube(k, o, z).position.set(1.25, UP + z / 2, .5); };
const model = (k, z = 1.7) => (w, o) => { w.block(k, o, z).position.set(1.35, UP, .5); };
const beast = (k, z, x, y, turn, mode = 'idle', back = y ? -1 : .3, light = 0) => (w, o) => { const m = w.mob(k, { scale: z }); o.add(m.root); if (light) { m.mat.emissive.set(0xffffff); m.mat.emissiveMap = m.mat.map; m.mat.emissiveIntensity = light; } m.root.rotation.y = turn; return (t) => { m.animate(mode, t); m.root.position.set(x, UP + y + (y ? s(t * 1.7) * .25 : 0), back); }; };
const float = (k, x, y, z) => (w, o) => { const m = new THREE.Mesh(w.items[k], itemMat); m.scale.setScalar(z); o.add(m); return (t) => { m.position.set(x, UP + y + s(t * 2.2) * .15, .5); m.rotation.y = t * 1.5; }; };
const portal = (w, o) => { const B = .95, f = w.inst(w.m.obsidian, 14, o); let i = 0; for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) if (!x || x === 3 || !y || y === 4) w.put(f, i++, (x - 1.5) * B + .9, UP + (y + .5) * B, -1.3, B); const m = new THREE.MeshBasicMaterial({ map: w.portal, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }); for (let y = 1; y < 4; y++) for (let x = 1; x < 3; x++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(B, B), m); q.position.set((x - 1.5) * B + .9, UP + (y + .5) * B, -1.3); o.add(q); } return (t) => { m.opacity = .78 + s(t * 3) * .12; }; };
const beacon = (w, o) => {
  const B = .82, base = w.inst(w.m.iron_block, 9, o); for (let i = 0; i < 9; i++) w.put(base, i, 1.35 + (i % 3 - 1) * B, UP + B / 2, -.2 + (Math.floor(i / 3) - 1) * B, B); w.block('beacon', o, 1.15).position.set(1.35, UP + B, -.2);
  const tex = w.mt.beacon_beam.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 14); const ray = [[.26, .95], [.6, .22]].map(([z, opacity]) => { const m = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false })); m.scale.set(z, 26, z); m.position.set(1.35, UP + B + 13.7, -.2); o.add(m); return m; });
  return (t, dt, near) => { tex.offset.y = -t * .9; ray[0].rotation.y = t; ray[1].rotation.y = PI / 4 + t * .3; for (const m of ray) m.visible = near; };
};
const city = (w, o) => { const B = .95, a = w.inst(w.m.purpur_block, 4, o), b = w.inst(w.m.purpur_pillar, 2, o); [[1.2, 0], [2.15, 0], [1.2, 2], [2.15, 2]].forEach(([x, y], i) => w.put(a, i, x, UP + (y + .5) * B, -.3, B)); [1.2, 2.15].forEach((x, i) => w.put(b, i, x, UP + 1.5 * B, -.3, B)); const m = w.mob('shulker', { scale: 1 }); m.root.position.set(1.2, UP + 3 * B, -.3); o.add(m.root); w.block('end_rod', o, 1).position.set(2.15, UP + 3 * B, -.3); return (t) => m.animate('idle', t); };
const STAGE = {
  'story/mine_diamond': ['stone', 'mine', { tool: 'netherite_pickaxe', face: 1 }, solid('diamond_ore'), float('diamond', 1.25, 2.6, 1.1)], 'story/shiny_gear': ['deepslate_tiles', 'wave', { armor: true }], 'story/enchant_item': ['obsidian', 'cast', { face: 1 }, model('enchanting_table', 1.6), float('enchanted_book', 1.35, 2.35, 1.2)],
  'adventure/totem_of_undying': ['grass', 'cheer', { totem: true }], 'adventure/hero_of_the_village': ['cobblestone', 'fight', { tool: 'netherite_sword', face: 1 }, beast('vindicator', 1.6, 1.5, 0, -1.1, 'attack')], 'story/enter_the_nether': ['netherrack', 'walk', { face: .5, x: -1.5 }, portal, beast('ghast', .34, 2.4, 4.6, -.6)],
  'nether/obtain_ancient_debris': ['netherrack', 'mine', { tool: 'netherite_pickaxe', face: 1 }, solid('ancient_debris_side')], 'nether/summon_wither': ['soul_sand', 'fight', { tool: 'netherite_sword', face: 1, x: -2 }, beast('wither', 1.9, 1.75, 1.5, -.5, 'idle', .5, .9)], 'husbandry/obtain_sniffer_egg': ['grass', 'sneak', { face: 1 }, model('sniffer_egg')],
  'story/enter_the_end': ['end_stone', 'walk', { face: 1 }, beast('enderman', 1.5, 1.5, 0, -.8, 'idle', .3, .6)], 'end/kill_dragon': ['end_stone', 'fight', { tool: 'netherite_sword', face: .9, x: -2 }, beast('ender_dragon', .42, 1.9, 3.1, -.75, 'idle', -1.6, 1.6)], 'end/elytra': ['purpur_block', 'fly', { wings: true }], 'end/find_end_city': ['end_stone', 'cheer', { face: .4 }, city], 'nether/create_beacon': ['grass', 'cheer', { face: .4 }, beacon],
};
export const isFirst = (k) => !!STAGE[k];
const sky_firsts = W.make_firsts;
W.make_firsts = function (g) {
  const back = sky_firsts.call(this, g), box = new THREE.Group(); g.add(box); const G = 12.5; let was = -1;
  const list = this.data.server.firsts.filter(([k]) => STAGE[k]).sort((a, b) => (a[2] < b[2] ? -1 : 1)).map(([key, who], i) => {
    const [mat, pose, { tool, wings, armor, totem, face = 0, x = face ? -1.2 : wings ? -1.3 : 0 }, ...props] = STAGE[key], o = new THREE.Group(), l = []; box.add(o);
    for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y > -3; y--) if (Math.hypot(x, z * 1.2) < 3.3 + y * .9 + hash(x + i, y, z) * .5) l.push([x, y, z]);
    this.ground(this.m[mat], l, o, (k) => .75 + hash(k, i, 3) * .4);
    o.man = this.actor(who, o, { scale: 2.05, tool, wings }); o.pose = pose; o.face = face; o.x = x; if (armor) o.man.armor(this.mt.diamond_armor, this.mt.diamond_legs); if (totem) o.man.hold(this.items.totem_of_undying, { size: .8, tool: false }); o.totem = totem;
    o.props = props.map((f) => f(this, o)).filter(Boolean);
    return o;
  });
  return (P, t, dt) => {
    back(P, t, dt); const p = P - .12, k = firstAt(p, list.length); this.firstW = lerp(this.firstW ?? k, k, Math.abs((this.firstW ?? k) - k) > 3 ? 1 : ease(dt, 7)); const w = this.firstW;
    this.place(box, .95); box.scale.setScalar(this.wide ? 1.1 : .64); box.position.y += this.wide ? -2.9 : -1.2; box.position.z = -2;
    list.forEach((o, i) => {
      const d = i - w; o.visible = Math.abs(d) < (this.wide ? 1.25 : .6); if (!o.visible) return; o.position.set(0, -d * G + s(t * .9 + i) * .12, 0); o.rotation.y = s(t * .5 + i) * .22 + d * 1.6;
      const a = o.man, fly = o.pose === 'fly', X = o.x; a.animate(Math.abs(d) < .4 ? o.pose : 'air', t, dt); a.wrap.position.set(X, UP + (fly ? 1.7 + s(t * 2) * .2 : 0), .4); a.wrap.rotation.y = fly ? .7 + s(t * .6) * .3 : o.face * 1.05;
      for (const f of o.props) f(t, dt, Math.abs(d) < .5);
      if (o.totem && Math.abs(d) < .3 && this.on(p) && Math.random() < dt * 30) { const v = this.spot(o, 0, 3, .6); this.sparks.emit(v.x, v.y, v.z, { n: 1, color: [0xa8e05f, 0xf7e36b, 0x5fbf4a], speed: 3.4, up: 2, g: 5, size: .12, life: .9 }); }
      if (Math.abs(d) < .3) this.tag(a.p.name, o, X, fly ? 4.9 : 5.25, .3, 1.15);
    });
    if (k !== was) { if (was >= 0 && this.on(p)) { const v = this.spot(box, 0, 2.6, 1); this.sparks.emit(v.x, v.y, v.z, { n: 34, color: [PALETTE[k % 10], 0xffffff], speed: 4.4, up: 1.6, size: .12 }); this.onstep?.(); } was = k; }
  };
};
