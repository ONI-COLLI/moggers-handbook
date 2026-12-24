// The recap's own theme, written for it and synthesised here: a slow felt piano, strings and an echo. No recording is used.
// The chapter only changes how it is played. Short effects are tied to what happens on screen.
const N = (n) => 440 * 2 ** ((n - 69) / 12), ROOT = 55;
// arp: broken chords, low: bass octave, str: strings, hi: melody doubled an octave below, up: melody shift, tone: brightness, thin: how many melody notes may drop out, fx: effects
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
// The motif is the server's name: moGGErS has the notes G, G, E and S, which is E flat in German. It falls over C, turns dark on C minor and comes home to G.
// A bar is [bass, chord, melody], a melody is [step, note, ...], a step is a sixteenth. Six parts of eight bars, and how full each one sounds.
const SONG = [
  // the first notes, alone
  [48, [55, 62, 64], [8, 79, 12, 79]], [48, [55, 62, 64], [0, 76]], [48, [55, 60, 63], [0, 75, 8, 74]], [43, [55, 59, 62], [0, 71]],
  [40, [55, 59, 62], [8, 71, 12, 74]], [48, [55, 59, 64], [0, 76, 8, 71]], [45, [55, 60, 64], [0, 72, 8, 71, 12, 69]], [50, [55, 57, 62], [0, 69]],
  // the theme
  [48, [55, 62, 64], [0, 79, 4, 79, 8, 76]], [48, [55, 60, 63], [0, 75, 8, 74]], [47, [55, 59, 62], [4, 71, 8, 74, 12, 79]], [40, [55, 59, 62], [0, 78, 6, 76, 8, 71]],
  [48, [55, 62, 64], [0, 79, 4, 79, 8, 83]], [42, [57, 62, 66], [0, 81, 8, 78, 12, 74]], [45, [55, 60, 64], [0, 76, 4, 79, 8, 76, 12, 72]], [50, [55, 57, 62], [0, 74]],
  // the answer
  [40, [55, 59, 64], [0, 71, 4, 76, 8, 78]], [47, [57, 62, 66], [0, 79, 8, 78, 12, 74]], [48, [55, 60, 64], [0, 76, 6, 78, 8, 79]], [47, [55, 59, 62], [0, 83, 8, 79]],
  [45, [57, 60, 64], [0, 81, 4, 79, 8, 76]], [51, [55, 60, 63], [0, 79, 8, 75]], [50, [55, 59, 62], [0, 74, 8, 71, 12, 69]], [50, [54, 57, 62], [0, 69, 8, 74]],
  // the theme again, it does not want to land
  [48, [55, 62, 64], [0, 79, 4, 79, 8, 76, 14, 78]], [48, [55, 60, 63], [0, 79, 8, 75, 12, 74]], [47, [55, 59, 62], [0, 71, 4, 74, 8, 79, 12, 83]], [40, [55, 59, 62], [0, 81, 6, 79, 8, 76]],
  [45, [55, 60, 64], [0, 79, 4, 79, 8, 84]], [47, [57, 62, 66], [0, 83, 8, 81, 12, 78]], [48, [55, 60, 64], [0, 79, 4, 81, 8, 83]], [50, [55, 57, 62], [0, 81, 8, 83, 12, 86]],
  // the top: the last step of the motif goes up instead of down
  [48, [55, 62, 64], [0, 79, 4, 79, 8, 88]], [48, [55, 60, 63], [0, 87, 8, 86]], [47, [55, 59, 62], [0, 86, 8, 83, 12, 79]], [40, [55, 59, 64], [0, 83, 6, 81, 8, 79, 12, 78]],
  [45, [55, 60, 64], [0, 79, 4, 81, 8, 84]], [51, [55, 60, 63], [0, 84, 8, 79, 12, 75]], [50, [55, 59, 62], [0, 74, 4, 79, 8, 83]], [50, [54, 57, 62], [0, 81, 8, 78]],
  // home
  [48, [55, 62, 64], [0, 79, 4, 79, 8, 76]], [48, [55, 60, 63], [0, 75, 8, 74]], [43, [55, 59, 62], [0, 71]], [40, [55, 59, 62], [8, 67, 12, 71]],
  [48, [55, 62, 64], [0, 79, 4, 79, 8, 76]], [48, [55, 60, 63], [0, 75]], [43, [55, 59, 62], [0, 74]], [43, [55, 59, 62], []],
];
const FULL = [.35, .65, .75, .85, 1, .5], TOP = 32, BPM = 68, STEP = 60 / BPM / 4;

export class Sound {
  constructor() { this.ctx = null; this.on = false; this.mood = 'sky'; this.step = 0; this.seed = 7; }

  async start() {
    if (!this.ctx) this.build();
    if (!this.keys) for (let n = 27; n < 90; n += 3) setTimeout(() => this.key(n), (n - 27) * 14);      // the keys get ready one by one, before they are needed
    await this.ctx.resume();
    this.on = true;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(.8, this.ctx.currentTime, .4);
    if (!this.timer) { this.next = this.ctx.currentTime + .1; this.timer = setInterval(() => this.schedule(), 60); }
  }
  stop() {
    this.on = false;
    if (!this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .12);
    clearInterval(this.timer); this.timer = null;
  }
  // The tab went to the background or came back.
  hush(hidden) { if (this.ctx && this.on) { if (hidden) this.ctx.suspend(); else this.ctx.resume().then(() => { this.next = this.ctx.currentTime + .1; }); } }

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
    this.hall = c.createGain(); this.hall.gain.value = 1.2; this.hall.connect(this.music); this.hall.connect(this.reverb);
    this.lid = c.createBiquadFilter(); this.lid.type = 'lowpass'; this.lid.frequency.value = this.bright(this.mood); this.lid.connect(this.hall);      // the piano's lid: how bright it is
    // the melody comes back a dotted eighth later, softer every time
    this.echo = c.createDelay(1); this.echo.delayTime.value = STEP * 3; const back = c.createGain(), far = c.createBiquadFilter(), out = c.createGain(); back.gain.value = .34; out.gain.value = .3; far.type = 'lowpass'; far.frequency.value = 1500;
    this.echo.connect(far); far.connect(back).connect(this.echo); far.connect(out).connect(this.hall);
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
  bright(m) { return 4200 * MOODS[m].tone; }
  // Jumps to the strongest part of the theme.
  cue() { this.step = TOP * 16; }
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
    while (this.next < c.currentTime + .22) { this.play(this.step, this.next); this.next += STEP; this.step = (this.step + 1) % (SONG.length * 16); }
  }
  play(i, t) {
    const m = MOODS[this.mood], n = Math.floor(i / 16), s = i % 16, [bass, chord, tune] = SONG[n], part = n >> 3, full = FULL[part], last = n === SONG.length - 1;
    // nobody plays exactly in time or equally loud
    const at = t + this.rnd() * .014, soft = .86 + this.rnd() * .28;
    if (s === 0) {
      this.piano(bass, at, .16 + full * .13, 4.4); if (m.low && part) this.piano(bass - 12, at, .17 * m.low * full, 4.2);
      if (m.str && part) this.strings([bass, ...chord, ...(m.str > .7 && full > .8 ? [chord[1] + 12] : [])], t, STEP * 16, .036 * m.str * full, m.tone);
    }
    // the left hand: a wave that rises and falls inside the bar, every other note in the quiet parts
    if (s && s % (m.arp > .6 && part % 5 ? 2 : 4) === 0 && !(last && s > 8)) this.piano([chord[0], chord[1], chord[2], chord[0] + 12, chord[2], chord[1], chord[0]][s / 2 - 1], at, .13 * (.4 + m.arp * .6) * (.45 + full * .5) * soft, 2.4);
    for (let k = 0; k < tune.length; k += 2) if (tune[k] === s && (s === 0 || this.rnd() >= m.thin)) {
      this.piano(tune[k + 1] + m.up, at, (.2 + full * .1) * soft, 4.3, true); if (m.hi || part === 4) this.piano(tune[k + 1] - 12, at + .012, .09 * Math.max(m.hi, .6) * full, 2.8);
    }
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
  piano(note, t, vol, len, sing) {
    const c = this.ctx, o = c.createBufferSource(), g = c.createGain(), [b, rate] = this.key(note); o.buffer = b; o.playbackRate.value = rate;
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + len * .55, len * .13); o.connect(g); if (sing) g.connect(this.echo);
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
