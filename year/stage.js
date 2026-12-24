// The chosen player's own island: every slide is a small scene with their skin, their mobs, their blocks and their finds.
import * as THREE from './lib/three.module.min.js';
import { Avatar, BOX, LAYERS, World, clamp, hash, lerp, smooth } from './scene.js';
import { item, itemMat, known } from './mobs.js';
import { PALETTE } from './charts.js';
import { rhythm, skills } from './plus.js';
const V = THREE.Vector3, PI = Math.PI, S = Math.sin, C = Math.cos, X0 = 400, ease = (dt, k) => 1 - Math.exp(-dt * k);
const POSE = { hello: 'wave', time: 'walk', mine: 'mine', fight: 'fight', road: 'fly', mate: 'wave', firsts: 'cheer', card: 'dance', build: 'build', finds: 'cast', rhythm: 'sit', skills: 'cheer', versus: 'idle' };
const FEST = [0xffd24a, 0xf09bff, 0x7fe3b0, 0x8fd0ff, 0xff8a7a];

Object.assign(World.prototype, {
  stage() {
    const g = this.st = new THREE.Group(); g.position.set(X0, 0, 0); g.visible = false; this.scene.add(g);
    const c = []; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) for (let y = 0; y > -5; y--) if (Math.hypot(x, z) < 4.6 + y * .85 + hash(x, y, z) * .7) c.push([x, y - .5, z]);
    this.isle = this.inst(this.m.end_stone, c.length, g); c.forEach((p, i) => { this.put(this.isle, i, ...p); this.isle.setColorAt(i, this.col.setScalar(.7 + hash(i, 3, 3) * .35)); });
    this.dust = this.inst(new THREE.MeshBasicMaterial({ color: 0xe8b04a }), 200, g); this.target = new THREE.Mesh(BOX, this.m.netherrack); g.add(this.target);
    this.near = Array.from({ length: 60 }, (_, i) => { const m = new THREE.Mesh(BOX, this.m[i % 3 ? 'obsidian' : 'purpur_block']), a = hash(i, 1, 8) * 6.28, r = 16 + hash(i, 2, 8) * 26; m.position.set(C(a) * r, (hash(i, 3, 8) - .5) * 34, -Math.abs(S(a)) * r - 6); m.scale.setScalar(.6 + hash(i, 4, 8) * 2.6); g.add(m); return m; });
    this.tower = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(BOX, this.m.cobblestone); m.visible = false; g.add(m); return m; });
    const sky = (col, r) => { const m = new THREE.Mesh(new THREE.BoxGeometry(r, r, .3), new THREE.MeshBasicMaterial({ color: col, fog: false })); g.add(m); return m; }; this.sky = [sky(0xffe27a, 2.6), sky(0xd8e4ff, 2.1)];
    this.pillars = this.inst(new THREE.MeshLambertMaterial({ color: 0xffffff }), 6 * 12, g); for (let i = 0; i < 72; i++) this.pillars.setColorAt(i, this.col.set(PALETTE[Math.floor(i / 12)]).multiplyScalar(.78 + hash(i, 6, 1) * .3));
    this.bats = Array.from({ length: 6 }, () => { const m = this.mob('bat', { scale: 1 }); g.add(m.root); return m; });
    this.bell = this.mob('bell', { scale: 2, centre: false }); this.bell.root.position.set(-1, 0, -1); this.bellBox = new THREE.Group(); this.bellBox.add(this.bell.root); this.bellBox.position.set(-1.5, .9, .3); g.add(this.bellBox);
  },
  async setPlayer(p) {
    for (const a of [this.me, this.mate, this.rival, this.vs]) if (a) this.st.remove(a.wrap); for (const m of [this.foe, this.enemy]) if (m) this.st.remove(m.root); for (const m of this.finds || []) this.st.remove(m);
    const make = async (q) => { const a = new Avatar(await this.skin(q), q.slim); a.wrap = new THREE.Group(); a.wrap.add(a.root); this.st.add(a.wrap); return a; }, find = (n) => this.data.players.find((q) => q.name === n);
    const mob = async (l) => { const k = (l || []).map(([n]) => n).find((n) => known(n)); if (!k) return null; await this.loadMob(k); const m = this.mob(k); const big = Math.max(1, m.height / 2.3); m.size = 1 / big * (m.height < .8 ? 1.5 : 1); m.root.visible = false; this.st.add(m.root); return m; };
    const mate = p.mate && find(p.mate[0]), player = p.nemesis?.[0]?.[0] === 'player' && p.rival && find(p.rival[0]);
    [this.me, this.mate, this.rival, this.foe, this.enemy, this.finds] = await Promise.all([make(p), mate ? make(mate) : null, player ? make(player) : null, mob(p.topKilled), player ? null : mob(p.nemesis), Promise.all([...(p.trimTop || []).map(([k]) => `${k}_armor_trim_smithing_template`), ...(p.books?.[0] ? ['enchanted_book', 'enchanted_book'] : [])].map(async (k) => { const m = new THREE.Mesh(await item(`tex/item/${k}.png`), itemMat); this.st.add(m); return m; }))]);
    this.mate?.wrap.scale.setScalar(.0001); this.rival?.hold(this.items.netherite_sword); this.me.wings(this.mt.elytra);
    const tex = (l) => l.map(([k]) => this.data.tex[k]).find(Boolean), a = tex(p.topMined) || 'stone', b = tex(p.topPlaced || []) || a, m = await this.mats([a, b]);
    this.target.material = m[a]; this.target.geometry = m[a].geo; this.tower.forEach((q) => { q.material = m[b]; q.geometry = m[b].geo; }); this.st.visible = true; this.act = null; this.fresh = true; this.p = p; this.sparks.clear(); this.vs = null; this.skillSet = skills(p, this.data.players); this.owl = rhythm(p, this.data.server.clock).name === 'Сова';
  },
  // The friend for the comparison. won: 1 you, -1 they, 0 nobody.
  async setVersus(q, won) {
    const a = new Avatar(await this.skin(q), q.slim); if (this.vs) this.st.remove(this.vs.wrap); a.wrap = new THREE.Group(); a.wrap.add(a.root); a.wrap.scale.setScalar(.0001); a.hold(this.items.netherite_sword); this.st.add(a.wrap); this.vs = a; this.vsWon = won;
  },
  leavePlayer() { this.st.visible = false; },
  puff(x, y, z, o) { this.sparks.emit(X0 + x, y, z, o); },
  // Calls fn once per cycle, when the cycle passes `at`.
  once(name, len, at, fn) { const k = Math.floor((this.at - at) / len), o = this.cyc ??= {}; if (o[name] === undefined) o[name] = Math.floor(-at / len); if (k > o[name]) { o[name] = k; fn(k); } },

  frameStage(act, p, t, dt) {
    const a = this.me, W = this.wide; if (!a) return; dt = this.still ? dt * .35 : dt;
    if (act !== this.act) {
      this.act = act; this.at = 0; this.cyc = {}; const tool = { mine: 'netherite_pickaxe', fight: 'netherite_sword', versus: 'netherite_sword' }[act]; a.hold(tool && this.items[tool]); if (act === 'odd' && this.p.oddPose === 'eat') a.hold(this.items.cake, { size: .7, tool: false });
      if (this.fresh && !this.still) { this.drop = 1; } else if (!this.still) this.puff(0, .1, 0, { n: 16, color: [0xdfe0a8, 0xffffff], speed: 2.2, up: 1.4, size: .1, life: .5 }); this.fresh = false;
    }
    this.at += dt; const T = this.at, fast = act === 'road', side = act === 'fight' || act === 'death', hop = this.still ? 0 : S(clamp(T / .42) * PI) * .45;
    this.poke = Math.max(0, (this.poke || 0) - dt * 1.6);
    let x = side ? (W ? .75 : .9) : act === 'mate' ? -.75 : act === 'versus' ? -1 : 0, y = act === 'hello' ? 0 : hop, turn = { hello: .15, time: .9, mine: -.75, fight: -1.25, death: -1.1, road: -2.5, mate: .35, firsts: .1, card: .12, build: .25, finds: .1, odd: .2, rhythm: .3, skills: .1, versus: 1.25 }[act] ?? 0, pose = POSE[act] || 'idle', red = 0, look = 0;

    // the first landing: down from the sky, with dust
    if (this.drop > 0) { this.drop -= dt / .75; pose = 'air'; y = 13 * Math.max(0, this.drop) ** .8 * Math.max(0, this.drop); if (this.drop <= 0) { y = 0; this.camHit = 1; for (let i = 0; i < 18; i++) { const f = i / 18 * 2 * PI; this.puff(C(f) * .6, .1, S(f) * .6, { n: 4, color: [0xdfe0a8, 0xc9c98f, 0xffffff], speed: 1, up: 2.6, size: .15, life: .9, vx: C(f) * 4, vz: S(f) * 4 }); } this.onland?.(); } }
    const dir = -1, fx = W ? -1.15 : -.75;
    if (this.foe) { const m = this.foe, on = act === 'fight'; m.root.visible = on; if (on) {
      const L = 3.2, q = T % L, dead = q > 2.35, n = Math.floor(q / .7), h = q < 2.35 ? clamp(1 - (q % .7) / .3) * (n > 0) : clamp(1 - (q - 2.35) / .5); m.animate('attack', t); m.hurt(h); const k = m.size * smooth(q / .25) * (q > 2.95 ? 0 : 1) + .0001; m.root.scale.setScalar(k); m.root.position.set(fx + dir * h * .35, h * .18, .1); m.root.rotation.set(0, 1.25, dead ? smooth((q - 2.35) / .3) * 1.5 : 0, 'YXZ');
      for (const [i, w] of [.7, 1.4, 2.1].entries()) this.once('hit' + i, L, w, () => this.puff(fx + .3, 1, .4, { n: 14, color: [0xffffff, 0xff6259, 0xffd24a], speed: 3.6, up: 1.4, size: .085 })); this.once('dead', L, 2.95, () => this.puff(fx - .4, .5, .1, { n: 40, color: [0xe8eef2, 0xc4cdd4, 0x7fe04a], speed: 2, up: 1.6, g: 1, size: .15, life: 1 }));
    } }
    const enemy = this.rival || this.enemy, er = this.rival ? this.rival.wrap : this.enemy?.root; if (er) er.visible = act === 'death';
    if (act === 'death') {
      const L = 3.4, q = T % L, dead = q > 1.25 && q < 2.5; pose = dead ? 'idle' : 'idle'; red = q > .9 && q < 2.5 ? 1 : 0; y = q > .9 && q < 1.25 ? S((q - .9) / .35 * PI) * .3 : 0; x += q > .9 && q < 2.8 ? .25 : 0; this.tip = lerp(this.tip ?? 0, dead ? 1.5 : 0, q > 2.5 ? 1 : ease(dt, 12)); a.wrap.visible = !(q > 2.1 && q < 2.75);
      this.once('hurt', L, .9, () => { this.puff(.8, 1.1, .3, { n: 16, color: [0xff4a42, 0xffffff], speed: 3, up: 1, size: .09 }); this.camHit = .6; }); this.once('poof', L, 2.1, () => { this.puff(1, .4, 0, { n: 46, color: [0xe8eef2, 0xc4cdd4], speed: 2, up: 1.8, g: 1, size: .17, life: 1.1 }); this.puff(1, .4, 0, { n: 14, color: [0x9be84a, 0xe5f56a], speed: 2.4, up: 3, size: .1, life: 1.2 }); }); this.once('back', L, 2.75, () => this.puff(.8, 1, 0, { n: 18, color: [0xc77dff, 0xffffff], speed: 1.8, g: .5, size: .09 }));
      if (this.rival) { this.rival.animate(q > .5 && q < 1.4 ? 'fight' : q > 1.4 && q < 2.6 ? 'cheer' : 'idle', t, dt); er.position.set(fx, 0, .1); er.rotation.y = 1.25; } else if (enemy) { enemy.animate(q > .5 && q < 1.4 ? 'attack' : 'idle', t); er.position.set(fx + (q > .7 && q < 1.1 ? .4 : 0), 0, .1); er.rotation.y = 1.25; er.scale.setScalar(enemy.size); }
    } else { this.tip = 0; a.wrap.visible = true; }

    // building up under your own feet
    const L = 5, q = T % L, up = act === 'build'; let lift = 0;
    this.tower.forEach((m, i) => { m.visible = up && q > .55 + i * .9 && q < 4.55; m.position.set(0, i + .5, 0); m.scale.setScalar(m.visible ? smooth((q - .55 - i * .9) / .14) * .999 + .001 : 1); if (up) this.once('b' + i, L, .55 + i * .9, () => this.puff(0, i + .1, .3, { n: 10, color: [0xcfc8bb, 0xffffff], speed: 2, up: 1, size: .09, life: .5 })); });
    if (up) { const n = clamp(Math.floor((q - .3) / .9) + 1, 0, 4), f = clamp(((q - .3) % .9 + .9) % .9 / .5); lift = q > 4.55 ? 4 * (1 - clamp((q - 4.55) / .4) ** 2) : q < .3 ? 0 : q > 3.5 ? 4 : lerp(n - 1, n, smooth(f * 1.6)) + S(f * PI) * .3; if (q > 4.55) pose = 'air'; y = lift; this.once('fall', L, 4.55, () => { for (let i = 0; i < 4; i++) this.puff(0, i + .5, 0, { n: 14, color: [0xcfc8bb, 0x8d877c], speed: 3, up: 1, size: .15, spread: .9 }); }); }

    // finds circling around
    (this.finds || []).forEach((m, i) => { const f = i / this.finds.length * 2 * PI + t * .8, k = act === 'finds' ? smooth(T / .5 - i * .08) : 0; m.visible = k > .01; m.position.set(S(f) * 1.45 * k, 1.35 + S(t * 1.6 + i * 1.3) * .22, C(f) * 1.45 * k); m.rotation.y = f; m.scale.setScalar(.72 * k + .001); });
    if (act === 'finds' && Math.random() < dt * 16) { const f = Math.random() * 6.28; this.puff(C(f) * 1.4, .4 + Math.random() * 1.8, S(f) * 1.4, { n: 1, color: [0xc77dff, 0xffd24a, 0xffffff], speed: .3, g: -1.2, size: .07, life: 1 }); }

    // habits: the pose is chosen by what this player does more than others
    const odd = act === 'odd', kind = this.p.oddPose; this.bellBox.visible = odd && kind === 'bell';
    if (odd) { pose = kind === 'bell' ? (T % 1.2 < .25 ? 'five' : 'idle') : kind; if (kind === 'bell') { x = .1; turn = -1.15; this.bell.animate('idle', T % 1.2, (1 - T % 1.2 / 1.2) ** 2); this.once('ding', 1.2, .08, () => { this.puff(-1.4, 1.6, .4, { n: 10, color: [0xffe27a, 0xffffff], speed: 2.4, size: .07 }); this.onbell?.(); }); } if (kind === 'crawl' || kind === 'sneak') { const f = t * (kind === 'crawl' ? .5 : .4); x = S(f) * 1.5; look = C(f) * 1.3; turn = f + PI / 2; this.turn = turn; } if (kind === 'eat' && Math.random() < dt * 14) this.puff(x + .1, 1, .5, { n: 1, color: [0xffffff, 0xe04a3a, 0xc98a4a], speed: 1.2, up: .8, size: .06, life: .5 }); }

    if (act === 'mate' && this.mate) { const k = T % 2.6, five = k > 1.1 && k < 1.55; pose = five ? 'five' : k > 1.55 && k < 2.2 ? 'cheer' : 'wave'; if (five) turn = 1.3; this.once('five', 2.6, 1.28, () => this.puff(0, 2.3, .2, { n: 26, color: [0xffd24a, 0x7fe3b0, 0xffffff], speed: 3.4, g: 3, size: .09 })); this.mate.animate(pose, t + .15, dt); this.mate.wrap.rotation.y = lerp(this.mate.wrap.rotation.y, five ? -1.3 : -.35, ease(dt, 10)); }
    if (this.mate) { const k = lerp(this.mate.wrap.scale.x, act === 'mate' ? 1 : .0001, ease(dt, 8)); this.mate.wrap.scale.setScalar(k); this.mate.wrap.position.x = .75; this.mate.wrap.visible = k > .02; }
    // you against a friend: a short fight, then the winner is glad
    if (this.vs) {
      const on = act === 'versus', q = this.at % 4.6, v = this.vs, k = lerp(v.wrap.scale.x, on ? 1 : .0001, ease(dt, 8)), back = (w) => (this.vsWon === w || !this.vsWon ? 'cheer' : 'idle'); v.wrap.scale.setScalar(k); v.wrap.visible = k > .02;
      if (on) { const f = q > .5 && q < 2.7; pose = f ? 'fight' : q >= 2.7 ? back(1) : 'idle'; v.animate(f ? 'fight' : q >= 2.7 ? back(-1) : 'idle', t + .35, dt); const step = f ? Math.max(0, S(t * 4.5)) * .35 : 0; x += step; v.wrap.position.set(1 - (f ? Math.max(0, -S(t * 4.5)) * .35 : 0), hop, 0); if (q >= 2.7) turn = .35; v.wrap.rotation.y = lerp(v.wrap.rotation.y, q >= 2.7 ? -.35 : -1.25, ease(dt, 8)); for (const [i, w] of [.8, 1.25, 1.7, 2.2].entries()) this.once('vs' + i, 4.6, w, () => this.puff(0, 1.35, .3, { n: 16, color: [0xffffff, 0xffd24a, 0xff6259], speed: 3.6, up: 1, size: .08 })); this.once('won', 4.6, 2.8, () => this.puff(this.vsWon < 0 ? 1 : -1, 2.2, .1, { n: 34, color: FEST, speed: 3.6, up: 2, g: 4, size: .1 })); }
    }
    // six pillars behind you, each as high as the skill
    { const up = act === 'skills'; this.pillars.visible = up || this.pillarK > .01; this.pillarK = lerp(this.pillarK ?? 0, up ? 1 : 0, ease(dt, 6)); if (this.pillars.visible) { this.skillSet.forEach(([n, v], i) => { const f = PI * (1 - i / 5), px = C(f) * 2.5, pz = -S(f) * 1.7 - .55, h = (.25 + v * 3.6) * smooth(this.pillarK * 1.8 - i * .14), G = .32; for (let b = 0; b < 12; b++) { const cut = clamp(h / G - b); this.put(this.pillars, i * 12 + b, px, b * G + cut * G / 2, pz, cut > .01 ? [.46, cut * G, .46] : .0001); } if (up && T > .7 && W) this.tag(n, this.st, px, h + .28, pz, .85); }); this.pillars.instanceMatrix.needsUpdate = true; } if (up) this.once('skill', 1.4, .5, (k) => { const i = ((k % 6) + 6) % 6, f = PI * (1 - i / 5); this.puff(C(f) * 2.5, .4 + this.skillSet[i][1] * 3.6, -S(f) * 1.7 - .55, { n: 14, color: [PALETTE[i], 0xffffff], speed: 2, up: 1.6, size: .08 }); }); }
    this.bats.forEach((m, i) => { const on = act === 'rhythm' && this.owl; m.root.visible = on; if (!on) return; const q = t * (.8 + i * .07) + i * 1.1; m.root.position.set(C(q) * (2 + i * .3), 2.3 + S(t * 2 + i) * .4, S(q) * 1.8 - 1.2); m.root.rotation.y = -q; m.animate('idle', t + i); });
    const hit = act === 'mine'; this.target.visible = hit; this.target.position.set(-.95, .5, .95); { const w = t * 2.6 % 1, n = Math.floor(t * 2.6) % 5; this.target.scale.setScalar((1 - (w > .38 && w < .5) * .07) * (n === 0 && w < .4 ? smooth(w / .3) : 1) + .001); if (hit) { this.once('dig' + (n === 4), 1 / 2.6, .17, () => { }); if (w > .38 && this.digN !== Math.floor(t * 2.6)) { this.digN = Math.floor(t * 2.6); this.puff(-.95, .7, .95, { n: n === 4 ? 34 : 9, color: this.bitCol ??= [0x7a2f2f, 0x8d8d8d, 0x55555c], speed: n === 4 ? 4 : 2.4, up: 2, size: .11, spread: n === 4 ? .8 : .3 }); } } }
    if (act === 'firsts' || act === 'card') this.once('fw', act === 'card' ? 1.5 : .8, .2, (k) => this.sparks.rocket(X0 + (hash(k, 1, 2) - .5) * 11 - (W ? 1 : 0), -2.5, -4 - hash(k, 2, 2) * 5, FEST[(k + 5) % 5], 5.5 + hash(k, 3, 2) * 3.5, .7));
    if (fast) { if (Math.random() < dt * 55) this.puff(-.5, 1.3, .7, { n: 1, color: [0xffd9a0, 0xffffff, 0xff9c5a], speed: .8, g: 0, size: .1, life: .7, vx: 2.6, vz: 5 }); }
    this.sky.forEach((m, i) => { const calm = act === 'rhythm', k = act === 'time' || calm ? 1 : 0, f = calm ? (this.owl === !!i ? 1 : -1) * 1.25 + S(t * .3) * .15 : t * .55 + i * PI; m.scale.setScalar(lerp(m.scale.x, k + .0001, ease(dt, 5))); m.visible = m.scale.x > .01; m.position.set(-1 + C(f) * 10, 2 + S(f) * (calm ? 4.5 : 7), -13); m.rotation.z = f; });

    if (this.poke > 0) { y += S(this.poke * PI) * .55; red = Math.max(red, this.poke); }
    a.animate(pose, t, dt); a.mats.forEach((m) => { m.color.g = m.color.b = lerp(m.color.b, 1 - red * .62, ease(dt, 14)); }); a.elytra.root.visible = fast || (act === 'card' && this.p.flown >= 1);
    this.turn = lerp(this.turn ?? 0, turn, ease(dt, act === 'mate' ? 10 : 5)); a.wrap.rotation.set(0, this.turn, this.tip, 'YXZ'); a.wrap.position.set(lerp(a.wrap.position.x, x, ease(dt, 8)), y, lerp(a.wrap.position.z, look, ease(dt, 8)));
    this.isleY = lerp(this.isleY ?? 0, fast ? -9 : 0, ease(dt, 3)); this.isle.position.y = this.isleY; this.isle.rotation.y = act === 'time' ? this.isle.rotation.y + dt * .55 : this.isle.rotation.y;
    const fest = act === 'card' || act === 'firsts'; for (let i = 0; i < 200; i++) { const f = hash(i, 1, 4) * 6.28, r = 1.6 + hash(i, 2, 4) * 9, yy = fest ? 9 - (hash(i, 3, 4) * 14 + t * (1.6 + hash(i, 5, 4))) % 14 : (hash(i, 3, 4) * 12 + t * .5) % 12 - 3; this.put(this.dust, i, C(f) * r, yy, fast ? (hash(i, 6, 4) * 40 + t * 26) % 40 - 28 : S(f) * r - 1, fast ? [.03, .03, 1.7] : fest ? .11 : .045, fest ? t * 3 + i : 0, fest ? t * 2 + i : 0, 0); if (this.fest !== fest) this.dust.setColorAt(i, this.col.set(fest ? FEST[i % 5] : 0xffffff)); } if (this.fest !== fest) { this.fest = fest; this.dust.material.color.set(fest ? 0xffffff : 0xe8b04a); this.dust.instanceColor.needsUpdate = true; } this.dust.instanceMatrix.needsUpdate = true;
    this.near.forEach((m, i) => { m.rotation.set(t * .1 + i, t * .13 + i, 0); if (fast) m.position.z = (m.position.z + 46 + dt * 9) % 40 - 46; });
    const c = this.cam, off = W ? (act === 'mate' || act === 'versus' ? 1.5 : side ? 1.45 : 1.75) : 0, high = lift * .55, dist = (W ? 5.7 : 7.4) + (fast ? 1.2 : 0) + (side ? .5 : 0) + (up ? 1.6 : 0) + (act === 'skills' || act === 'versus' ? .8 : 0), bob = this.still ? 0 : 1; this.camHit = (this.camHit || 0) * Math.exp(-dt * 6); const sh = this.camHit * .16 * bob;
    this.camS ??= new V(X0 - off, 1.7, dist); this.camS.lerp(new V(X0 - off + this.mouse[0] * .35 * bob + S(t * .25) * .22 * bob, (W ? 1.55 : .15) + high - this.mouse[1] * .2 * bob, dist), ease(dt, 4)); c.position.copy(this.camS); c.position.x += (Math.random() - .5) * sh; c.position.y += (Math.random() - .5) * sh; this.lookY = lerp(this.lookY ?? 1.15, (W ? 1.15 : .05) + high, ease(dt, 4)); c.lookAt(X0 - off, this.lookY, 0);
    this.atmos(LAYERS.end, LAYERS.end, 0); this.lamp.position.set(X0 + 2, 3.5, 4); this.lamp.intensity = 26; this.lamp.color.set(act === 'death' ? 0xff6a5a : 0xffe0b0); this.sun.position.set(X0 + 4, 9, 7); this.sun.target.position.set(X0, 0, 0);
  },
  // A dancing loop of the avatar for the video card: n frames that repeat every `len` seconds.
  reel(w, h, n, len) {
    const cam = new THREE.PerspectiveCamera(30, w / h, .1, 60), a = this.me, keep = [a.wrap.position.clone(), a.wrap.rotation.y, a.wrap.visible], size = this.r.getSize(new THREE.Vector2()), pr = this.r.getPixelRatio(), bg = this.scene.background, fog = this.scene.fog, off = this.st.children.filter((m) => m !== a.wrap && m.visible), out = []; off.push(this.sparks.m); cam.position.set(X0 + .5, 1.4, 5.2); cam.lookAt(X0, 1.05, 0);
    off.forEach((m) => { m.visible = false; }); this.scene.background = null; this.scene.fog = null; a.wrap.visible = true; a.wrap.position.set(0, 0, 0); a.wrap.rotation.set(0, .1, 0); a.tool && (a.tool.visible = false); this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.r.setClearColor(0, 0);
    for (let i = 0; i < n; i++) { a.animate('dance', i / n * len, 1); this.r.render(this.scene, cam); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.r.domElement, 0, 0); out.push(c); }
    this.scene.background = bg; this.scene.fog = fog; off.forEach((m) => { m.visible = true; }); a.tool && (a.tool.visible = true); this.r.setPixelRatio(pr); this.r.setSize(size.x, size.y, false); a.wrap.position.copy(keep[0]); a.wrap.rotation.y = keep[1]; a.wrap.visible = keep[2]; return out;
  },
  // A still of the avatar for the share card: nothing but the player.
  portrait(w, h) {
    const cam = new THREE.PerspectiveCamera(30, w / h, .1, 60), a = this.me, keep = [a.wrap.position.clone(), a.wrap.rotation.y, a.name]; cam.position.set(X0 + .9, 1.5, 6.2); cam.lookAt(X0, 1.02, 0); a.pose = {}; a.wrap.position.set(0, 0, 0); a.wrap.rotation.set(0, .12, 0); a.animate('cheer', 2.2, 1);
    const old = this.r.getSize(new THREE.Vector2()), pr = this.r.getPixelRatio(), bg = this.scene.background, fog = this.scene.fog; this.scene.background = null; this.scene.fog = null; const off = this.st.children.filter((m) => m !== a.wrap && m.visible); off.push(this.sparks.m); off.forEach((m) => { m.visible = false; });
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.r.setClearColor(0, 0); this.r.render(this.scene, cam); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.r.domElement, 0, 0);
    this.scene.background = bg; this.scene.fog = fog; off.forEach((m) => { m.visible = true; }); this.r.setPixelRatio(pr); this.r.setSize(old.x, old.y, false); a.wrap.position.copy(keep[0]); a.wrap.rotation.y = keep[1]; return c;
  },
});
