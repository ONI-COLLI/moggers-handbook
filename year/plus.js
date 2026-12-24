// Page parts that are more than text: the guessing game, the personal charts, a comparison with a friend, nominations and the video card.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const int = (n) => Math.round(n).toLocaleString('ru-RU'), dec = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });

/* ---------- guess the number ---------- */
// wrong: what to multiply the right answer by; at: the place of the right one among the three.
export const ask = (question, right, wrong, at, after) => {
  const l = wrong.map((k) => [Math.round(right * k), 0]); l.splice(at, 0, [right, 1]);
  return `<div class="guess"><p>${question}</p><div class="opts">${l.map(([n, ok]) => `<button class="btn q" data-ok="${ok}">${int(n)}</button>`).join('')}</div><div class="fuse"><i></i></div></div><div class="after">${after}</div>`;
};

/* ---------- a player's day: twenty-four rays, midnight on top ---------- */
const PARTS = [['Жаворонок', 5, 11], ['Дневной игрок', 11, 17], ['Вечерний игрок', 17, 23], ['Сова', 23, 5]], inPart = (h, a, b) => (a < b ? h >= a && h < b : h >= a || h < b);
export function rhythm(p, server) {
  const share = (l, a, b) => { const all = l.reduce((x, y) => x + y, 0) || 1; return l.reduce((x, v, h) => x + (inPart(h, a, b) ? v : 0), 0) / all; };
  const l = PARTS.map(([n, a, b]) => ({ name: n, from: a, to: b, own: share(p.clock, a, b), all: share(server, a, b) }));
  // compared with everybody else: evenings are busy for all, so an owl is somebody who plays at night more than others do
  return l.filter((x) => x.own > .15).sort((x, y) => y.own / y.all - x.own / x.all)[0] || l.sort((x, y) => y.own - x.own)[0];
}
export function dial(p) {
  const max = Math.max(...p.clock, .01), top = p.clock.indexOf(Math.max(...p.clock));
  return `<svg class="dial" viewBox="-170 -170 340 340" role="img" aria-label="Часы игры по времени суток">${p.clock.map((v, h) => { const len = 6 + v / max * 88, night = h < 6 || h >= 22; return `<g transform="rotate(${h * 15})"><rect class="ray" x="-7" y="${-(52 + len)}" width="14" height="${len}" fill="${h === top ? '#fff' : night ? '#7f9dff' : '#ffc94d'}" opacity="${v ? 1 : .22}"/></g>`; }).join('')}${[0, 6, 12, 18].map((h) => { const a = h / 24 * TAU; return `<text x="${Math.sin(a) * 159}" y="${-Math.cos(a) * 159 + 6}">${h}</text>`; }).join('')}<text class="mid" y="10">${top}:00</text></svg>`;
}

/* ---------- six skills: how many players are behind you in each ---------- */
export const SKILLS = [['Шахтёр', (p) => p.mined], ['Строитель', (p) => p.placed || 0], ['Боец', (p) => p.kills], ['Путник', (p) => p.km], ['Искатель', (p) => p.adv + (p.ach || 0) + (p.trims?.[1] || 0)], ['Выживший', (p) => p.hours / (p.deaths + 1)]];
export const skills = (p, P) => SKILLS.map(([n, f]) => [n, P.filter((q) => f(q) < f(p)).length / (P.length - 1)]);
export function radar(list) {
  const at = (i, r) => { const a = i / 6 * TAU; return [Math.sin(a) * r, -Math.cos(a) * r]; }, poly = (f) => list.map((_, i) => at(i, f(i)).map((v) => v.toFixed(1)).join()).join(' ');
  return `<svg class="radar" viewBox="-200 -150 400 300" role="img" aria-label="${list.map(([n, v]) => `${n}: впереди ${Math.round(v * 100)}% игроков`).join(', ')}">${[1 / 3, 2 / 3, 1].map((k) => `<polygon class="ring" points="${poly(() => 105 * k)}"/>`).join('')}${list.map((_, i) => { const [x, y] = at(i, 105); return `<line class="ring" x2="${x}" y2="${y}"/>`; }).join('')}<polygon class="mean" points="${poly(() => 52.5)}"/><polygon class="own" points="${poly((i) => 8 + list[i][1] * 97)}"/>${list.map(([n, v], i) => { const [x, y] = at(i, 122); return `<text x="${x}" y="${y + (i === 0 ? -6 : i === 3 ? 14 : 0)}" text-anchor="${Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end'}">${n}<tspan class="v" ${i % 3 ? `x="${x}" dy="17"` : 'dx="7"'}>${Math.round(v * 100)}</tspan></text>`; }).join('')}</svg>`;
}

/* ---------- you against a friend ---------- */
export const VERSUS = [['Часы', (p) => p.hours, (v) => dec(v)], ['Сломано', (p) => p.mined], ['Поставлено', (p) => p.placed || 0], ['Мобы', (p) => p.kills], ['Путь, км', (p) => p.km], ['Шаблоны', (p) => p.trims?.[0] || 0], ['Достижения', (p) => p.adv], ['Смерти', (p) => p.deaths, null, 1]];
export function versus(a, b) {
  let me = 0, they = 0;
  const rows = VERSUS.map(([n, f, show = int, less]) => { const x = f(a), y = f(b), max = Math.max(x, y, .001), w = x === y ? 0 : (x > y) !== !!less ? 1 : -1; if (w > 0) me++; if (w < 0) they++; return `<li><b class="${w > 0 ? 'win' : ''}">${(show || int)(x)}</b><i class="l" style="--w:${x / max}"></i><span>${n}</span><i class="r" style="--w:${y / max}"></i><b class="${w < 0 ? 'win' : ''}">${(show || int)(y)}</b></li>`; }).join('');
  return { me, they, html: rows };
}

/* ---------- nominations ---------- */
export function nominations(P, { many, dec: d1 }) {
  const top = (f, text, n = 4) => [...P].filter((p) => f(p) > 0).sort((a, b) => f(b) - f(a)).slice(0, n).map((p) => ({ p, text: text(f(p)) })), odd = (k, text) => { const p = [...P].sort((a, b) => (b.odd?.[k] || 0) - (a.odd?.[k] || 0))[0]; return { p, text: text(p.odd?.[k] || 0) }; };
  const strange = [odd('bell', (v) => many(v, 'удар в колокол', 'удара в колокол', 'ударов в колокол')), odd('crawl', (v) => many(v, 'раз ползком', 'раза ползком', 'раз ползком')), odd('cake', (v) => many(v, 'кусок торта', 'куска торта', 'кусков торта')), odd('records', (v) => many(v, 'пластинка', 'пластинки', 'пластинок')), odd('lecterns', (v) => many(v, 'кафедра', 'кафедры', 'кафедр'))];
  return [['build', 'Строитель года', top((p) => p.placed || 0, (v) => many(v, 'блок', 'блока', 'блоков'))], ['kills', 'Гроза мобов', top((p) => p.kills, (v) => many(v, 'моб', 'моба', 'мобов'))], ['luck', 'Главный неудачник', top((p) => p.deaths, (v) => many(v, 'смерть', 'смерти', 'смертей'))],
    ['road', 'Путешественник года', top((p) => p.km, (v) => `${d1(Math.round(v))} км`)], ['chat', 'Душа чата', top((p) => p.chat, (v) => many(v, 'сообщение', 'сообщения', 'сообщений'))], ['odd', 'Самый странный игрок', strange.filter((x, i, l) => l.findIndex((y) => y.p === x.p) === i).slice(0, 4)]].map(([key, title, list]) => ({ key, title, list }));
}
// The scroll turns the nominations over, one after another, and ends on the visitor's choice; `goto` scrolls to one of them.
// Votes live in this browser only: the page has no server behind it. `cast` shows the candidates in the world.
const SHORT = { build: 'Строитель', kills: 'Мобы', luck: 'Неудачник', road: 'Путь', chat: 'Чат', odd: 'Странный' }, TURN = [.05, .63];
export const turnAt = (p, n) => Math.floor(clamp((p - TURN[0]) / TURN[1], 0, .9999) * n), turnMid = (k, n) => TURN[0] + TURN[1] * (k + .5) / n;
export function ballot(root, noms, { store, face, cast, sound, say, goto }) {
  let votes = {}; try { votes = JSON.parse(store.get('moggers-year-votes')) || {}; } catch { /* a broken record is an empty one */ } let at = 0, wait = 0;
  const dots = () => `<div class="turns">${[...noms.map((n) => [SHORT[n.key], votes[n.key]]), ['Итог']].map(([n, on], i) => `<button data-to="${i}" class="${on ? 'on' : ''}" ${i === at ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div>`;
  function show() {
    clearTimeout(wait); const n = noms[at];
    if (n) root.innerHTML = `${dots()}<h3>${n.title}<small>${at + 1} из ${noms.length}</small></h3><div class="cands">${n.list.map(({ p, text }) => `<button data-name="${esc(p.name)}" aria-pressed="${votes[n.key] === p.name}"><canvas class="face"></canvas><strong>${esc(p.name)}</strong><span>${text}</span></button>`).join('')}</div>`;
    else root.innerHTML = `${dots()}<h3>Твой выбор</h3><ul class="facts mine">${noms.map((m) => `<li><span>${m.title}</span><b>${esc(votes[m.key] || '—')}</b></li>`).join('')}</ul><p>Голоса хранятся только в твоём браузере. Скопируй выбор и отправь друзьям.</p><div class="go"><button class="btn" id="copyVotes">Скопировать</button><button class="btn q" data-to="0">Изменить</button></div>`;
    root.querySelectorAll('.cands button').forEach((b, i) => { face(b.firstChild, n.list[i].p); b.onclick = () => { votes[n.key] = b.dataset.name; store.set('moggers-year-votes', JSON.stringify(votes)); root.querySelectorAll('.cands button').forEach((x) => x.setAttribute('aria-pressed', x === b)); sound.levelUp(); act(); clearTimeout(wait); const here = at; root.querySelectorAll('.turns button')[here].classList.add('on'); wait = setTimeout(() => { if (at === here) goto(here + 1); }, 1500); }; });
    root.querySelectorAll('[data-to]').forEach((b) => { b.onclick = () => { sound.click(); goto(+b.dataset.to); }; });
    const copy = root.querySelector('#copyVotes'); if (copy) copy.onclick = async () => { sound.click(); const text = `Номинации Moggers 2026\n${noms.map((m) => `${m.title}: ${votes[m.key] || '—'}`).join('\n')}`; try { await navigator.clipboard.writeText(text); say('Скопировано'); } catch { say('Браузер не дал скопировать'); } };
    act();
  }
  const act = () => { const n = noms[Math.min(at, noms.length - 1)]; cast(n.list.map((x) => x.p.name), votes[n.key]); };
  show(); return { act, turn(k) { if (k !== at) { at = k; show(); sound.pop(); } } };
}

/* ---------- a ten second vertical video ---------- */
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8', 'video/webm'];
export const videoType = () => (window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : null);
const W = 1080, H = 1920, LEN = 10, DISPLAY = '"Tiny5","Pixelify Sans",monospace', FEST = ['#ffd24a', '#f09bff', '#7fe3b0', '#8fd0ff', '#ff8a7a'];
export function paint(g, t, { p, reel, period, tex, stats, period2 }) {
  const fit = (text, size, y, col, w = 900) => { do g.font = `${size}px ${DISPLAY}`; while (g.measureText(text).width > w && (size -= 4) > 24); g.fillStyle = col; g.fillText(text, W / 2, y); };
  g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.fillStyle = '#17131f'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (tex) { const off = (t * 420) % 180; g.globalAlpha = .34; for (let y = -1; y < 12; y++) for (const x of [0, 1, 4, 5]) if ((x + y * 3) % 4 !== 1) g.drawImage(tex, 0, 0, 16, 16, x * 180, H - (y + 1) * 180 + 180 - off - 180, 180, 180); g.globalAlpha = 1; const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#17131f33'); q.addColorStop(.3, '#17131f'); q.addColorStop(.7, '#17131f'); q.addColorStop(1, '#17131f33'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  const party = t > 7.4; for (let i = 0; i < (party ? 90 : 26); i++) { const a = Math.sin(i * 127.1) * 43758.5, b = Math.sin(i * 311.7) * 24634.6, x = (a - Math.floor(a)) * W, y = (((b - Math.floor(b)) * H + t * (party ? 520 : 160) * (.6 + (i % 5) * .2)) % (H + 60)) - 30, r = party ? 14 + i % 3 * 7 : 8; g.save(); g.translate(x, y); g.rotate(t * 2 + i); g.fillStyle = party ? FEST[i % 5] : '#e8b04a'; g.globalAlpha = party ? 1 : .55; g.fillRect(-r / 2, -r / 2, r, r); g.restore(); }
  const frame = reel[Math.floor((t % period) / period * reel.length) % reel.length], drop = 1 - smooth(t / .55), y0 = 760 - drop * 1300, squash = 1 - Math.sin(clamp((t - .5) / .3) * Math.PI) * .06, hop = stats.reduce((a, _, i) => a + Math.sin(clamp((t - 2 - i * 1.08) / .35) * Math.PI) * 46, 0);
  g.fillStyle = '#2b2438'; g.fillRect(250, 1494, 580, 44); g.fillStyle = '#3b314c'; g.fillRect(250, 1494, 580, 12); g.drawImage(frame, W / 2 - 330, y0 - hop + 760 * (1 - squash), 660, 760 * squash);
  g.save(); g.shadowColor = '#000a'; g.shadowBlur = 24; fit('Moggers · итоги 2026', 46, 210, '#e8b04a');
  if (t < 2) { const k = smooth((t - .25) / .35); g.globalAlpha = k; fit(p.name, 150, 420 - (1 - k) * 90, '#f5f3ee', 960); fit(period2, 52, 520, '#d3d0c8'); }
  else if (!party) { const i = Math.min(stats.length - 1, Math.floor((t - 2) / 1.08)), q = (t - 2) - i * 1.08, k = smooth(q / .22), s = stats[i], n = s[0] * (1 - (1 - clamp(q / .62)) ** 4); g.globalAlpha = k; fit(s[2](n), 210, 470 - (1 - k) * 110, s[3] || '#ffd24a', 940); fit(s[1], 60, 580, '#f5f3ee'); }
  else { const k = smooth((t - 7.4) / .35); g.globalAlpha = k; fit('Звание года', 60, 330, '#d3d0c8'); fit(p.title[1], 170, 500 - (1 - k) * 90, '#e8b04a', 960); fit(p.title[2](p), 52, 600, '#f5f3ee'); }
  g.restore(); fit(p.name, 60, 1630, '#f5f3ee');
}
export async function film(opt, sound, progress) {
  await document.fonts.ready; const type = videoType(), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { alpha: false }); paint(g, 0, opt);
  const stream = c.captureStream(30); let tap = null, fade = null; if (sound.on) { tap = sound.ctx.createMediaStreamDestination(); fade = sound.ctx.createGain(); sound.master.connect(fade); fade.connect(tap); sound.cue(8, 1);      // the video gets the strongest part of the theme
    const end = sound.ctx.currentTime + LEN; fade.gain.setValueAtTime(1, end - 1.4); fade.gain.linearRampToValueAtTime(0, end - .05); stream.addTrack(tap.stream.getAudioTracks()[0]); }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 }), parts = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = (e) => no(e.error || new Error('MediaRecorder')); }); rec.start(500); const from = performance.now(); let beat = -1;
  try { await Promise.race([done, new Promise((ok) => { const step = () => { const t = (performance.now() - from) / 1000; if (t >= LEN) return ok(); paint(g, t, opt); progress(t / LEN); const b = t < 2 ? 0 : t > 7.4 ? 9 : 1 + Math.floor((t - 2) / 1.08); if (b !== beat) { beat = b; b === 9 ? sound.levelUp() : b ? sound.chime() : sound.pop(); } setTimeout(step, 28); }; step(); })]); }
  finally { if (rec.state !== 'inactive') rec.stop(); await done.catch(() => {}); stream.getTracks().forEach((x) => x.stop()); if (fade) sound.master.disconnect(fade); }
  return { blob: new Blob(parts, { type }), ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
