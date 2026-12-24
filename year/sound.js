// If music/theme.m4a is there, it plays from the first second to the last through a soft filter. The file is not in the repository: it needs its author's
// permission to be published. Without it the page plays the song from YouTube (main.js), and when that fails the soundtrack is synthesised here: one slow piano theme;
// the chapter only changes how it is played. Short effects are tied to what happens on screen.
const N = (n) => 440 * 2 ** ((n - 69) / 12), ROOT = 62;
// arp: broken chords, low: bass octave, str: strings, hi: melody an octave below itself, up: melody shift, tone: brightness, thin: how many melody notes may drop out, fx: effects
const MOODS = {
  sky:      { arp: .55, low: 0,  str: 0,   hi: 0,  up: 0,   tone: 1,   thin: 0,  fx: .55 },
  surface:  { arp: 1,   low: .4, str: .3,  hi: 0,  up: 0,   tone: 1.1, thin: 0,  fx: .6 },
  stone:    { arp: .9,  low: .7, str: .4,  hi: 0,  up: -12, tone: .9,  thin: 0,  fx: .6 },
  nether:   { arp: .7,  low: 1,  str: .8,  hi: 0,  up: -12, tone: .6,  thin: .2, fx: .65 },
  sculk:    { arp: .25, low: .8, str: .5,  hi: 0,  up: -12, tone: .5,  thin: .4, fx: .65 },
  flight:   { arp: 1,   low: .8, str: .9,  hi: .7, up: 0,   tone: 1.2, thin: 0,  fx: .5 },
  end:      { arp: .8,  low: .8, str: .8,  hi: .5, up: 0,   tone: .9,  thin: 0,  fx: .5 },
  you:      { arp: 1,   low: .5, str: .5,  hi: .4, up: 0,   tone: 1.1, thin: 0,  fx: .55 },
  farewell: { arp: 1,   low: 1,  str: 1,   hi: 1,  up: 0,   tone: 1,   thin: 0,  fx: .4 },
};
// Sixteen bars in D: [bass, chord, first melody, second melody]; a melody is [step, note, ...]. The melodies take turns.
const SONG = [
  [43, [59, 62, 66], [0, 78, 8, 76, 12, 74], [4, 71, 8, 74, 12, 78]], [45, [57, 61, 64], [0, 76, 6, 73, 8, 69], [0, 76, 12, 73]],
  [42, [57, 61, 64], [0, 73, 8, 76, 12, 73], [4, 69, 8, 73, 12, 76]], [47, [59, 62, 66], [0, 74], [0, 78, 10, 76, 12, 74]],
  [43, [59, 62, 67], [0, 71, 4, 74, 8, 78], [0, 79, 8, 78, 12, 74]], [42, [57, 62, 66], [0, 81, 8, 78, 12, 74], [0, 78, 8, 74, 12, 69]],
  [40, [59, 62, 67], [0, 79, 6, 78, 8, 76], [0, 71, 4, 74, 8, 76, 12, 79]], [45, [57, 62, 64], [0, 74, 8, 73], [0, 76, 8, 73]],
  [43, [59, 62, 66], [0, 78, 8, 79, 12, 81], [0, 83, 8, 81, 12, 78]], [45, [61, 64, 69], [0, 83, 8, 81, 12, 76], [0, 81, 8, 76, 12, 73]],
  [46, [61, 64, 66], [0, 82, 8, 78, 12, 76], [0, 78, 6, 79, 8, 82]], [47, [59, 62, 66], [0, 78, 8, 74], [0, 83, 8, 78]],
  [43, [58, 62, 64], [0, 82, 8, 79, 12, 76], [0, 79, 8, 76, 12, 74]], [42, [57, 62, 66], [0, 81, 8, 78], [0, 78, 4, 74, 8, 81]],
  [45, [59, 62, 67], [0, 76, 4, 78, 8, 79, 12, 73], [0, 79, 8, 76, 12, 73]], [38, [57, 62, 64], [0, 74], [0, 74]],
];
const BPM = 92, STEP = 60 / BPM / 4;

export class Sound {
  constructor() { this.ctx = null; this.on = false; this.mood = 'sky'; this.step = 0; this.round = 0; this.seed = 7; this.ready = this.load(); }
  async load() { try { const q = await fetch('music/theme.m4a'); if (!q.ok) return; const a = new Audio(); a.loop = true; a.preload = 'auto'; a.src = URL.createObjectURL(await q.blob()); this.track = a; } catch { /* no file: the piano plays */ } }

  async start() {
    if (!this.ctx) this.build();
    if (this.track) this.roll(); else if (!this.keys) for (let n = 24; n < 87; n += 3) setTimeout(() => this.key(n), (n - 24) * 14);      // the keys get ready one by one, before they are needed
    await this.ctx.resume();
    this.on = true;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(.8, this.ctx.currentTime, .4);
    if (!this.track && !this.timer) { this.next = this.ctx.currentTime + .1; this.timer = setInterval(() => this.schedule(), 60); }
  }
  // The recording goes through the same lid and hall as the piano.
  roll() { if (!this.deck) { this.deck = this.ctx.createMediaElementSource(this.track); const g = this.ctx.createGain(); g.gain.value = 1.15; this.deck.connect(g).connect(this.lid); } clearTimeout(this.halt); return this.track.play().catch(() => {}); }
  stop() {
    this.on = false; if (this.track) this.halt = setTimeout(() => this.track.pause(), 500);
    if (!this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .12);
    clearInterval(this.timer); this.timer = null;
  }
  // Somebody else's player is on: the theme fades away, the effects stay.
  yield(on) { this.quiet = on; if (!this.ctx) return; const g = this.hall.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? 0 : .8, t, on ? .25 : .8); }
  // The tab went to the background or came back.
  hush(hidden) { if (this.ctx && this.on) { if (hidden) { this.track?.pause(); this.ctx.suspend(); } else this.ctx.resume().then(() => { this.next = this.ctx.currentTime + .1; if (this.track && this.on) this.roll(); }); } }

  build(ctx) {
    const c = this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    this.reverb = c.createConvolver(); this.reverb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = .32; this.reverb.connect(wet).connect(this.master);
    this.music = c.createGain(); this.music.gain.value = .62; this.music.connect(this.master); this.music.connect(this.reverb);
    this.hall = c.createGain(); this.hall.gain.value = this.quiet && !ctx ? 0 : .8; this.hall.connect(this.music); this.hall.connect(this.reverb);
    this.lid = c.createBiquadFilter(); this.lid.type = 'lowpass'; this.lid.frequency.value = this.bright(this.mood); this.lid.connect(this.hall);      // the piano's lid: how bright it is
    this.fx = c.createGain(); this.fx.gain.value = MOODS[this.mood].fx; this.fx.connect(this.master); this.fx.connect(this.reverb);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // wind: always running, opened by scroll speed
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true;
    this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 300; this.windF.Q.value = .7;
    this.windG = c.createGain(); this.windG.gain.value = 0;
    w.connect(this.windF).connect(this.windG).connect(this.master); w.start();
  }

  setMood(m) { if (MOODS[m]) { this.mood = m; if (this.ctx) { this.fx.gain.setTargetAtTime(MOODS[m].fx, this.ctx.currentTime, .5); this.lid.frequency.setTargetAtTime(this.bright(m), this.ctx.currentTime, .8); } } }
  bright(m) { return (this.track ? 5200 : 4200) * MOODS[m].tone; }
  // Jumps to a bar of the theme; even rounds play the first melody, odd ones the second. The recording jumps to where its melody comes in.
  cue(bar, round) { if (this.track) this.track.currentTime = 8.2; this.step = bar * 16; this.round = round; }
  // v: 0..1, how fast we are falling
  wind(v) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.windG.gain.setTargetAtTime(Math.min(.34, v * .4), t, .12); this.windF.frequency.setTargetAtTime(260 + v * 1300, t, .15);
  }

  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  schedule() {
    const c = this.ctx;
    if (this.next < c.currentTime) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .22) { this.play(this.step, this.next); this.next += STEP; this.step = (this.step + 1) % 256; if (!this.step) this.round++; }
  }
  play(i, t) {
    const m = MOODS[this.mood], n = Math.floor(i / 16), s = i % 16, [bass, chord, ...tunes] = SONG[n], tune = tunes[this.round % 2], grow = .55 + .45 * Math.min(1, n / 11), last = n === 15;
    // nobody plays exactly in time or equally loud
    const at = t + (last ? .05 : 0) + this.rnd() * .012, soft = .85 + this.rnd() * .3;
    if (s === 0) {
      this.piano(bass, at, .3, 4.4); if (m.low) this.piano(bass - 12, at, .17 * m.low, 4);
      if (m.str) this.strings([bass, ...chord, ...(m.str > .7 ? [chord[1] + 12] : [])], t, STEP * 16, .034 * m.str * grow, m.tone);
    }
    if (s % (m.arp > .6 ? 2 : 4) === 0 && s > 0 && !(last && s > 8)) this.piano([chord[0], chord[1], chord[2], chord[1] + 12][(s / 2 - 1) % 4], at, .12 * (.4 + m.arp * .6) * grow * soft, 2.1);
    for (let k = 0; k < tune.length; k += 2) if (tune[k] === s && (s === 0 || this.rnd() >= m.thin)) { this.piano(tune[k + 1] + m.up, at, (.21 + grow * .09) * soft, 4.2); if (m.hi) this.piano(tune[k + 1] - 12, at + .01, .08 * m.hi, 2.6); }
  }
  // A low-pass whose sweep is worked out per block, not per sample: the ear hears no difference, a phone does.
  sweep() { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; try { f.frequency.automationRate = 'k-rate'; } catch { /* an old browser keeps the slow way */ } return f; }
  // A soft felt piano. A note is worked out once, every third key is enough, and then only played back: it costs a phone next to nothing.
  key(note) {
    const base = Math.round(note / 3) * 3, keys = this.keys ??= new Map(); if (keys.has(base)) return [keys.get(base), 2 ** ((note - base) / 12)];
    const sr = 22050, n = sr * 4.4 | 0, b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0), hz = N(base), life = 1.9 * Math.min(1.7, (262 / hz) ** .5);
    [1, .46, .26, .17, .07, .045, .03, .02].forEach((amp, i) => {
      const k = i + 1, f = hz * k * Math.sqrt(1 + .0004 * k * k); if (f > 7000) return;
      // two strings a hair apart, so the note breathes; high partials fade first
      for (const det of [.99955, 1.00045]) { const w = 2 * Math.PI * f * det / sr, cw = Math.cos(w), sw = Math.sin(w), fade = Math.exp(-1 / (sr * life / (1 + i * .6))); let x = 0, y = amp * .3; for (let t = 0; t < n; t++) { d[t] += x; const q = (x * cw + y * sw) * fade; y = (y * cw - x * sw) * fade; x = q; } }
    });
    let low = 0; for (let t = 0; t < sr * .05; t++) { low += ((Math.random() * 2 - 1) - low) * .12; d[t] = d[t] * Math.min(1, t / (sr * .006)) + low * .16 * Math.exp(-t / (sr * .012)); }      // the felt touches the string
    for (let t = n - sr * .3 | 0; t < n; t++) d[t] *= (n - t) / (sr * .3);
    keys.set(base, b); return [b, 2 ** ((note - base) / 12)];
  }
  piano(note, t, vol, len) {
    const c = this.ctx, o = c.createBufferSource(), g = c.createGain(), [b, rate] = this.key(note); o.buffer = b; o.playbackRate.value = rate;
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + len * .55, len * .13); o.connect(g);
    if (c.createStereoPanner) { const pan = c.createStereoPanner(); pan.pan.value = Math.max(-.5, Math.min(.5, (note - 64) / 45)); g.connect(pan).connect(this.lid); } else g.connect(this.lid);
    o.start(t); o.stop(t + len);
  }
  strings(notes, t, len, vol, tone = 1) {
    const c = this.ctx, f = this.sweep(), g = c.createGain(); f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1500 * tone, t + len * .6); f.frequency.linearRampToValueAtTime(700, t + len + 1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .45); g.gain.linearRampToValueAtTime(vol * .8, t + len); g.gain.linearRampToValueAtTime(0, t + len + 1.3); f.connect(g); g.connect(this.hall);
    const v = c.createOscillator(), a = c.createGain(); v.frequency.value = 5; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(7, t + len * .7); v.connect(a); v.start(t); v.stop(t + len + 1.4);
    // only the top voice sings with vibrato: it is what the ear follows, and it costs the most
    notes.forEach((n, i) => { const top = i === notes.length - 1; for (const d of top ? [-8, 7] : [i % 2 ? 5 : -5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = N(n); o.detune.value = d; if (top) a.connect(o.detune); o.connect(f); o.start(t); o.stop(t + len + 1.4); } });
  }
  bell(freq, t, vol, out) {
    const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + 1.1);
    g.connect(out);
    for (const [k, v] of [[1, 1], [3, .22], [5.4, .06]]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sine'; o.frequency.value = freq * k; a.gain.value = v; o.connect(a).connect(g); o.start(t); o.stop(t + 1.2); }
  }
  tone(type, freq, t, len, vol, out, cut) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = cut || 8000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + len);
    o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + len + .05); return o;
  }
  hiss(t, len, freq, vol, out, type = 'highpass') {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + len);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + .02);
  }

  // ---- effects
  now(fn) { if (this.on) fn(this.ctx.currentTime + .01); }
  tick(p = 0) { this.now((t) => this.tone('square', 520 + p * 700, t, .035, .035, this.fx, 3000)); }
  click() { this.now((t) => { this.tone('square', 330, t, .06, .12, this.fx, 1800); this.hiss(t, .03, 2500, .08, this.fx, 'bandpass'); }); }
  land() { this.now((t) => { const k = this.tone('sine', 90, t, .7, .5, this.fx); k.frequency.exponentialRampToValueAtTime(34, t + .4); this.dig(t); }); }
  dig(at) { this.now((t0) => { const t = at || t0; for (let i = 0; i < 4; i++) this.hiss(t + i * .035, .07, 500 + Math.random() * 900, .3, this.fx, 'bandpass'); }); }
  chime() { const r = ROOT + 12; this.now((t) => [0, 7, 12, 16].forEach((n, i) => this.bell(N(r + n), t + i * .07, .13, this.fx))); }
  levelUp() { const r = ROOT + 12; this.now((t) => [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(N(r + n), t + i * .08, .16, this.fx))); }
  hurt() { this.now((t) => { const o = this.tone('sawtooth', 210, t, .28, .16, this.fx, 1200); o.frequency.exponentialRampToValueAtTime(80, t + .25); this.hiss(t, .1, 900, .2, this.fx, 'bandpass'); }); }
  pop() { this.now((t) => { const o = this.tone('sine', 190, t, .3, .3, this.fx); o.frequency.exponentialRampToValueAtTime(48, t + .2); this.hiss(t, .5, 1700, .16, this.fx, 'bandpass'); for (let i = 0; i < 5; i++) this.hiss(t + .12 + Math.random() * .4, .03, 5200, .07, this.fx); }); }
  clash() { this.now((t) => { for (const [d, f] of [[0, 1900], [.16, 2350], [.34, 1700]]) { this.tone('square', f, t + d, .09, .05, this.fx, 6000); this.hiss(t + d, .12, 5200, .16, this.fx, 'bandpass'); } }); }
  bigBell() { this.now((t) => { for (const [k, v] of [[1, .2], [2.01, .12], [2.74, .1], [4.1, .05]]) this.tone('sine', 392 * k, t, 2.4 / k + .5, v, this.fx); }); }
  heart() { this.now((t) => { for (const [d, v] of [[0, .75], [.26, .5]]) { const o = this.tone('sine', 62, t + d, .24, v, this.fx); o.frequency.exponentialRampToValueAtTime(36, t + d + .2); } }); }
  boom() { this.now((t) => { const o = this.tone('sine', 120, t, 2.2, .8, this.fx); o.frequency.exponentialRampToValueAtTime(26, t + 1.4); this.hiss(t, 1.6, 240, .8, this.fx, 'lowpass'); }); }
}
