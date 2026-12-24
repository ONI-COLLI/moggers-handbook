import { World } from './scene.js';
import './extras.js';
import './stage.js';
import { EVENTS_FROM, EVENTS_LEN, firstAt, isFirst } from './charts.js';
import { ask, ballot, dial, film, nominations, radar, rhythm, skills, turnAt, turnMid, versus, videoType } from './plus.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id), { gsap, SplitText, Lenis } = window;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // the system asks for less motion
let still = calm;
const int = (n) => Math.round(n).toLocaleString('ru-RU'), dec = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const forms = (n, a, b, c) => { n = Math.abs(Math.round(n)); const d = n % 100, e = n % 10; return d > 10 && d < 20 ? c : e === 1 ? a : e > 1 && e < 5 ? b : c; };
const many = (n, ...f) => `${int(n)} ${forms(n, ...f)}`;
const hoursText = (h) => h < 1 ? many(h * 60, 'минута', 'минуты', 'минут') : Number.isInteger(+h.toFixed(1)) ? many(h, 'час', 'часа', 'часов') : `${dec(h)} часа`;
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const day = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

if (calm && store.get('moggers-year-motion') === 'full') still = false;
const RACES = { human: 'Люди', khajiit: 'Каджиты', elf_sea: 'Морские эльфы', orc: 'Орки', echoborn: 'Эхородники', half_elf: 'Полуэльфы', elf: 'Эльфы', tiefling: 'Тифлинги', elf_wood: 'Лесные эльфы', dwarf: 'Дварфы', gnome: 'Гномы', gnome_rock: 'Скальные гномы', half_orc: 'Полуорки' };
const RACE = { human: 'Человек', khajiit: 'Каджит', elf_sea: 'Морской эльф', orc: 'Орк', echoborn: 'Эхородник', half_elf: 'Полуэльф', elf: 'Эльф', tiefling: 'Тифлинг', elf_wood: 'Лесной эльф', dwarf: 'Дварф', gnome: 'Гном', gnome_rock: 'Скальный гном', half_orc: 'Полуорк' };
const FIRST = { 'story/mine_diamond': 'Первый алмаз', 'story/shiny_gear': 'Первая алмазная броня', 'story/enchant_item': 'Первое зачарование', 'adventure/totem_of_undying': 'Первое спасение тотемом', 'adventure/hero_of_the_village': 'Первый отбитый рейд', 'story/enter_the_nether': 'Первый шаг в Незер', 'nether/obtain_ancient_debris': 'Первые древние обломки', 'nether/summon_wither': 'Первый призванный иссушитель', 'husbandry/obtain_sniffer_egg': 'Первое яйцо нюхача', 'story/enter_the_end': 'Первый шаг в Край', 'end/kill_dragon': 'Последний удар по дракону', 'end/elytra': 'Первые элитры', 'end/find_end_city': 'Первый город Края', 'nether/create_beacon': 'Первый маяк' };

const data = await (await fetch('data.json')).json(), S = data.server, P = data.players;
const mob = (k) => data.names.mob[k] || k, block = (k) => data.names.block[k] || k;
const period = `${+data.from.slice(8)}–${day(data.to)}`, daysN = S.days.length;
const bestDay = S.days.reduce((a, b) => b[2] > a[2] ? b : a), topHour = S.clock.indexOf(Math.max(...S.clock));
const fish = S.topKilled.find(([k]) => k === 'silverfish')[1], rack = S.topMined[0][1], wardens = S.topKilled.find(([k]) => k === 'warden')[1];
const dragon = S.firsts.find(([k]) => k === 'end/kill_dragon'), cube = Math.round(Math.cbrt(S.mined));

const most = (f) => [...P].sort((a, b) => f(b) - f(a))[0], who = (n) => `<b>${esc(n)}</b>`, trim = S.trims[1], O = S.odd, K = S.causes, builder = most((p) => p.placed || 0), ringer = most((p) => p.odd?.bell || 0), crawler = most((p) => p.odd?.crawl || 0);

const WEEK = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'], hot = S.heat.flatMap((l, w) => l.map((v, h) => [v, w, h])).sort((a, b) => b[0] - a[0])[0], came = (d) => P.filter((p) => p.first === d).length, always = P.filter((p) => p.days >= daysN), marathon = [...P].sort((a, b) => b.longest - a.longest).slice(0, 4), first = Object.fromEntries(S.firsts.map(([k, n, t]) => [k, [n, t]]));
const touch = matchMedia('(hover: none)').matches, NOMS = nominations(P, { many, dec });
// the season's road: when, what, and a line about it
const EVENTS = [[S.days[0][0], 'Сервер открылся', `В первый день зашли ${many(S.days[0][1], 'игрок', 'игрока', 'игроков')}.`], [first['story/mine_diamond'][1], 'Первый алмаз', `Нашёлся у ${esc(first['story/mine_diamond'][0])} в день открытия.`], [S.deathRun[2], 'Рейд на деревню', `${esc(S.deathRun[0])} и ${many(S.deathRun[1], 'смерть', 'смерти', 'смертей')} за десять минут.`], [S.deathDay[0], 'Самый тяжёлый день', `${many(S.deathDay[1], 'смерть', 'смерти', 'смертей')} на всех.`], [first['story/enter_the_nether'][1], 'Открылся Незер', `Первый шаг за ${esc(first['story/enter_the_nether'][0])}. В тот же вечер был рекорд онлайна: ${S.peak[0]}.`], [first['nether/summon_wither'][1], 'Первый иссушитель', `Призыв на счету ${esc(first['nether/summon_wither'][0])}.`], [dragon[2], 'Дракон пал', `Последний удар: ${esc(dragon[1])}. И рекордный день: ${hoursText(Math.round(bestDay[2]))} игры.`], ['2026-12-12', 'Открылась Бездна', `Спустились ${many(S.abyss.entered, 'игрок', 'игрока', 'игроков')}.`], [first['nether/create_beacon'][1], 'Первый маяк', `Зажёгся у ${esc(first['nether/create_beacon'][0])}.`], [data.to, 'Сегодня', `${many(S.players, 'игрок', 'игрока', 'игроков')} и ${many(S.hours, 'час', 'часа', 'часов')} позади.`]];

/* ---------- server chapters ---------- */
const num = (n, small = '', cls = '') => `<span class="num ${cls}" data-n="${n}">${int(n)}${small ? `<small>${small}</small>` : ''}</span>`;
const facts = (rows, bars) => { const max = Math.max(...rows.map((r) => r[1])); return `<ul class="facts ${bars ? 'bars' : ''}">${rows.map(([a, v, t], i) => `<li style="--w:${v / max};--d:${.15 + i * .07}s"><span>${esc(a)}</span><b>${t || int(v)}</b></li>`).join('')}</ul>`; };
const CH = [
  { id: 'title', layer: 'sky', mood: 'sky', hot: '#fff0a8', name: 'Небо', mid: 1, html: `<h1>Moggers<br>2026</h1><p>${period}. ${many(daysN, 'день', 'дня', 'дней')} сервера в одном падении до самого дна.</p>` },
  { id: 'people', layer: 'sky', mood: 'sky', hot: '#fff0a8', name: 'Игроки', html: `<h2>Сюда зашли</h2>${num(S.players, forms(S.players, 'игрок', 'игрока', 'игроков'))}<p>Вот они все. Чем больше голова, тем больше часов. Заходили ${many(S.sessions, 'раз', 'раза', 'раз')} и написали ${many(S.chat, 'сообщение', 'сообщения', 'сообщений')} в чат.</p>` },
  { id: 'races', layer: 'sky', mood: 'surface', hot: '#ffe27a', name: 'Расы', html: `<h2>Расу выбрали ${many(S.races.reduce((a, r) => a + r[1], 0), 'игрок', 'игрока', 'игроков')}</h2><p>Больше всего оказалось людей: ${S.races[0][1]}. Каджитов ${S.races.find((r) => r[0] === 'khajiit')[1]}, и эта раса обошла всех эльфов по отдельности.</p>` },
  { id: 'days', layer: 'surface', mood: 'surface', hot: '#ffd24a', name: 'Время', html: `<h2>Вместе мы наиграли</h2>${num(S.hours, forms(S.hours, 'час', 'часа', 'часов'))}<p>Это ${many(S.hours / 24, 'сутки', 'суток', 'суток')} подряд. Золотой столбик — ${day(bestDay[0])}: ${hoursText(Math.round(bestDay[2]))} за один день. Самый большой онлайн был ${day(S.peak[1])}, ${many(S.peak[0], 'игрок', 'игрока', 'игроков')} сразу.</p>` },
  { id: 'pulse', layer: 'surface', mood: 'surface', hot: '#a8e05f', name: 'Онлайн', long: 1, html: `<h2>Месяц одной горой</h2><span class="num s live"><span data-live="n">${S.peak[0]}</span><small data-live="when">${day(S.peak[1])}</small></span><p>Чем выше склон, тем больше игроков было на сервере. Пик: ${day(S.peak[1])} в ${S.peak[1].slice(11)}, ${many(S.peak[0], 'игрок', 'игрока', 'игроков')} сразу. Тёмные участки — ночь.</p>${facts([['Наигрывали за день', S.avg.hours, many(S.avg.hours, 'час', 'часа', 'часов')], ['Заходило за день', S.avg.players, many(S.avg.players, 'игрок', 'игрока', 'игроков')], ['Выходило на каждого', S.avg.each, hoursText(S.avg.each)]])}` },
  { id: 'fresh', layer: 'surface', mood: 'surface', hot: '#ffe27a', name: 'Новички', html: `<h2>Кто когда пришёл</h2>${num(came(data.from), forms(came(data.from), 'новичок', 'новичка', 'новичков'))}<p>Столько пришло в день открытия. За первую неделю на сервере успели побывать ${S.days.slice(0, 7).reduce((a, [d]) => a + came(d), 0)} из ${P.length}. Потом были ещё две волны: ${came('2026-12-12')} в день открытия Бездны и ${came('2026-12-20')} — 20 декабря.</p>` },
  { id: 'built', layer: 'surface', mood: 'surface', hot: '#ffd24a', name: 'Стройка', html: `<h2>Поставлено блоков</h2>${num(S.placed, '', 's')}<p>На каждый поставленный блок пришлось ${many(S.mined / S.placed, 'сломанный', 'сломанных', 'сломанных')}. Больше всех строит ${who(builder.name)}: ${int(builder.placed)}.</p>${facts(S.topPlaced.slice(0, 4).map(([k, n]) => [block(k), n]), 1)}` },
  { id: 'clock', layer: 'stone', mood: 'stone', hot: '#ffc36b', name: 'Часы', html: `<h2>Час, когда все дома</h2><span class="num">${topHour}:00</span><p>По времени Астаны. В шесть утра на сервере почти никого, а после полуночи всё ещё копают. Самый долгий заход без перерыва: <b>${esc(S.longest[0])}</b>, ${dec(S.longest[1])} часа.</p>` },
  { id: 'heat', layer: 'stone', mood: 'stone', hot: '#ff9a4a', name: 'Неделя', html: `<h2>Неделя как город</h2>${facts([['Обычный выходной', S.avg.rest, many(S.avg.rest, 'час', 'часа', 'часов')], ['Обычный будний день', S.avg.work, many(S.avg.work, 'час', 'часа', 'часов')]], 1)}<p>Каждый дом — один час недели, и чем он выше, тем больше нас в игре. Самый высокий: ${WEEK[hot[1]]}, ${hot[2]}:00, в среднем ${many(hot[0], 'игрок', 'игрока', 'игроков')}. В выходные играют почти вдвое больше.</p>` },
  { id: 'streak', layer: 'stone', mood: 'stone', hot: '#ffd24a', name: 'Рекорды', html: `<h2>Ни дня без Moggers</h2>${num(daysN, `${forms(daysN, 'день', 'дня', 'дней')} из ${daysN}`)}<p>Без единого пропуска: ${always.map((p) => who(p.name)).join(' и ')}. А вот самые долгие заходы без перерыва:</p>${facts(marathon.map((p) => [p.name, p.longest, hoursText(p.longest)]), 1)}` },
  { id: 'mined', layer: 'stone', mood: 'stone', hot: '#ffb347', name: 'Блоки', html: `<h2>Сломано блоков</h2>${num(S.mined, '', 's')}<p>Если сложить их в куб, его сторона будет ${many(cube, 'блок', 'блока', 'блоков')}.</p>${facts(S.topMined.slice(0, 4).map(([k, n]) => [block(k), n]), 1)}` },
  { id: 'ores', layer: 'deep', mood: 'stone', hot: '#5decf5', name: 'Руды', html: `<h2>Ради чего всё это</h2><ul class="ores">${[['diamond', 'алмазной руды'], ['netherite', 'древних обломков'], ['gold', 'золотой руды'], ['iron', 'железной руды'], ['emerald', 'изумрудной руды'], ['quartz', 'кварцевой руды']].map(([k, t]) => `<li><img src="../stats/ores/${k}.png" alt=""><b data-n="${S.ores[k]}">${int(S.ores[k])}</b><span>${t}</span></li>`).join('')}</ul><p>Обломков хватит на ${many(Math.floor(S.ores.netherite / 4), 'незеритовый слиток', 'незеритовых слитка', 'незеритовых слитков')}. А изумрудов в шахтах почти не искали.</p>` },
  { id: 'nether', layer: 'nether', mood: 'nether', hot: '#ff7a4a', name: 'Незер', html: `<h2>И один незерак</h2>${ask('Сколько незерака мы сломали?', rack, [.31, 1.9], 2, `${num(rack, '', 's')}<p>Из каждых десяти сломанных блоков шесть были незераком. Больше всех: <b>${esc([...P].sort((a, b) => (b.topMined.find(([k]) => k === 'netherrack')?.[1] || 0) - (a.topMined.find(([k]) => k === 'netherrack')?.[1] || 0))[0].name)}</b>.</p>`)}` },
  { id: 'mobs', layer: 'bastion', mood: 'nether', hot: '#ffa35c', name: 'Мобы', html: `<h2>Мобов убито</h2>${ask('Сколько мобов пало за сезон?', S.kills, [.37, 1.8], 1, `${num(S.kills, '', 's')}<p>Почти половина из них чешуйницы: ${int(fish)}. Кто-то очень любит опыт.</p>${facts(S.topKilled.slice(0, 5).map(([k, n]) => [mob(k), n]), 1)}`)}` },
  { id: 'duel', layer: 'bastion', mood: 'nether', hot: '#ff8f6b', name: 'Дуэль', html: `<h2>Дуэль года</h2><span class="num">${S.duels[0][1]}:${S.duels[0][3]}</span><p>${who(S.duels[0][0])} против ${who(S.duels[0][2])}. Никто на сервере не сражался друг с другом чаще. А самый неравный счёт у ${who(S.duels[1][2])} и ${who(S.duels[1][0])}: ${S.duels[1][3]}:${S.duels[1][1]}.</p>` },
  { id: 'feud', layer: 'bastion', mood: 'nether', hot: '#ff6b5c', name: 'Вражда', long: 1, html: `<h2>Кто кого</h2>${num(S.pvp, forms(S.pvp, 'победа', 'победы', 'побед'))}<p>Столько раз игроки побеждали друг друга. Меч летит от победителя к проигравшему. ${touch ? 'Крути карту пальцем вбок, нажми на голову — увидишь её счёты.' : 'Крути карту мышкой, наведи на голову — увидишь её счёты.'}</p>${facts([...P].sort((a, b) => b.pvp - a.pvp).slice(0, 4).map((p) => [p.name, p.pvp]), 1)}` },
  { id: 'deaths', layer: 'soul', mood: 'sculk', hot: '#ff6b61', name: 'Смерти', html: `<h2>Мобы ответили</h2>${ask('Сколько раз мы погибли?', S.deaths, [2.4, .44], 1, `${num(S.deaths, forms(S.deaths, 'смерть', 'смерти', 'смертей'))}<p>Кто забирал чаще всего:</p>${facts(S.killers.slice(0, 5).map(([k, n]) => [k === 'player' ? 'Другой игрок' : mob(k), n]), 1)}`)}` },
  { id: 'oops', layer: 'soul', mood: 'sculk', hot: '#8fe06a', name: 'Нелепости', html: `<h2>Как мы умирали</h2><ul class="facts two">${[['Упали и разбились', K.fall], ['Взорвались с крипером', K.boom2], ['Сгорели в лаве', K.lava], ['Не пережили крик хранителя', K.boom], ['Захлебнулись', K.water], ['Нашли сталагмит', K.spike], ['Застряли в стене', K.wall], ['Влетели в стену на элитрах', K.kinetic], ['Забыли поесть', K.hunger], ['Выпали из мира', K.void]].filter((x) => x[1]).map(([a, n]) => `<li><span>${a}</span><b>${int(n)}</b></li>`).join('')}</ul><p>${who(S.deathRun[0])} держит рекорд: ${many(S.deathRun[1], 'смерть', 'смерти', 'смертей')} за десять минут. Это был рейд на деревню ${day(S.deathRun[2])}.</p>` },
  { id: 'sculk', layer: 'sculk', mood: 'sculk', hot: '#3fe8da', name: 'Скалк', html: `<h2>Тише. Он слышит</h2>${ask('Сколько хранителей мы убили?', wardens, [.13, .46], 2, `${num(wardens, forms(wardens, 'хранитель', 'хранителя', 'хранителей'), 's')}<p>Хранителей положено избегать. На Moggers их убивали в среднем каждые ${many(daysN * 1440 / wardens, 'минуту', 'минуты', 'минут')}, днём и ночью.</p>`)}` },
  { id: 'abyss', layer: 'sculk', mood: 'sculk', hot: '#3fe8da', name: 'Бездна', html: `<h2>А под миром Бездна</h2>${num(S.abyss.kills, forms(S.abyss.kills, 'моб', 'моба', 'мобов'), 's')}<p>Столько её обитателей погибло с открытия 12 декабря. Спустились туда ${many(S.abyss.entered, 'игрок', 'игрока', 'игроков')}. Ядро станции мы теряли ${many(S.abyss.lost, 'раз', 'раза', 'раз')} и удержали ${many(S.abyss.won, 'раз', 'раза', 'раз')}: все 15 волн отбили ${S.abyss.heroes.map(who).join(', ')}.</p>` },
  { id: 'trims', layer: 'flight', mood: 'flight', hot: '#d9b8ff', name: 'Находки', html: `<h2>Добыча, которой нет в обычном Minecraft</h2>${num(S.trims[0], forms(S.trims[0], 'шаблон', 'шаблона', 'шаблонов'), 's')}<p>Столько шаблонов артефактов выпало с мобов. «${esc(trim[0][1])}» попадался ${many(trim[0][2], 'раз', 'раза', 'раз')}, «${esc(trim.at(-1)[1])}» всего ${trim.at(-1)[2]}.</p>${facts([['Книги Эха из раскопок', S.books[0]], ['Спавнеры, которые унесли с собой', S.cages], ['Достижения наших плагинов', S.ach[0]], ['Партии в шахматы', S.chess], ['Выданные паспорта', S.passports]])}` },
  { id: 'web', layer: 'flight', mood: 'flight', hot: '#7fe3b0', name: 'Дружба', long: 1, html: `<h2>Карта дружбы</h2><p>Чем толще линия, тем больше часов двое провели на сервере вместе. ${touch ? 'Крути карту пальцем вбок, нажми на голову — загорятся её связи.' : 'Крути карту мышкой, наведи на голову — загорятся её связи.'}</p>${facts(S.pairs.map(([a, b, h]) => [`${a} и ${b}`, h, hoursText(h)]), 1)}` },
  { id: 'flight', layer: 'flight', mood: 'flight', hot: '#d9b8ff', name: 'Дорога', html: `<h2>Весь наш путь</h2>${ask('Сколько километров мы прошли и пролетели?', S.km, [.28, 2.7], 0, `${num(S.km, 'км')}<p>Больше трети экватора. ${int(S.moves.aviate)} км из них на элитрах, и на это ушло ${many(S.rockets, 'фейерверк', 'фейерверка', 'фейерверков')}.</p>${facts([['Элитры', S.moves.aviate], ['Пешком и бегом', S.moves.walk + S.moves.sprint + S.moves.crouch], ['Вплавь', S.moves.swim + S.moves.walk_under_water + S.moves.walk_on_water], ['Лодка', S.moves.boat], ['Счастливый гаст', S.moves.happy_ghast]].map(([a, n]) => [a, n, `${int(n)} км`]), 1)}`)}` },
  { id: 'chase', layer: 'flight', mood: 'flight', hot: '#ffd24a', name: 'Гонка', long: 1, html: `<h2>Гонка за часы</h2><span class="num s live"><span data-live="day">${+data.to.slice(8)}</span><small>декабря</small></span><p>Сколько часов набралось у каждого к этому дню. Впереди <b data-live="lead">${esc(P[0].name)}</b>.</p>` },
  { id: 'odd', layer: 'flight', mood: 'surface', hot: '#ffe27a', name: 'Мелочи', html: `<h2>А ещё мы</h2>${facts([['звонили в колокол', O.bell, `${int(O.bell)} раз`], ['ставили кафедры', O.lecterns, `${int(O.lecterns)} раз`], ['съели золотой моркови', O.food[1]], ['ломали инструменты и броню', O.broken, `${int(O.broken)} раз`], ['включали пластинки', O.records, `${int(O.records)} раз`], ['ползали по команде', O.crawl, `${int(O.crawl)} раз`], ['ходили вприсядку', O.sneak, many(O.sneak, 'час', 'часа', 'часов')], ['ели торт', O.cake, many(O.cake, 'кусок', 'куска', 'кусков')]])}<p>Главный звонарь: ${who(ringer.name)}, ${many(ringer.odd.bell, 'удар', 'удара', 'ударов')}. Главный пластун: ${who(crawler.name)}, ${crawler.odd.crawl} из ${int(O.crawl)}.</p>` },
  { id: 'dragon', layer: 'end', mood: 'end', hot: '#f09bff', name: 'Дракон', html: `<h2>${day(dragon[2])}, ${dragon[2].slice(11)}</h2><span class="num s word">Дракон пал</span><p>Последний удар: <b>${esc(dragon[1])}</b>. От входа в Край до победы прошло шесть минут, и яйцо сразу пошло по рукам.</p>` },
  { id: 'egg', layer: 'end', mood: 'farewell', hot: '#d58bff', name: 'Яйцо', html: `<h2>Приключения яйца</h2>${num(S.egg.holders.length, forms(S.egg.holders.length, 'хозяин', 'хозяина', 'хозяев'), 's')}<p>Яйцо дракона ${many(S.egg.hands, 'раз', 'раза', 'раз')} переходило из рук в руки, падало в пустоту Края, грелось в Незере и уезжало за ${S.egg.far} тысяч блоков от центра мира. Сервер сообщил о нём ${many(S.egg.said, 'раз', 'раза', 'раз')}.</p><p>Его носили ${S.egg.holders.map(who).join(', ')}.</p>` },
  { id: 'events', layer: 'end', mood: 'farewell', hot: '#ffd24a', name: 'Хроника', long: 1, html: `<h2>Как это было</h2><ol class="tale">${EVENTS.map(([d, t, x]) => `<li><time>${day(d)}${d.length > 10 ? `, ${d.slice(11)}` : ''}</time><strong>${t}</strong><span>${x}</span></li>`).join('')}</ol>` },
  { id: 'firsts', layer: 'end', mood: 'farewell', hot: '#f09bff', name: 'Первые', long: 2, html: `<h2>Кто успел первым</h2><div class="roll"><ol>${S.firsts.filter(([k]) => FIRST[k] && isFirst(k)).sort((a, b) => a[2] < b[2] ? -1 : 1).map(([k, who, t]) => `<li><time>${+t.slice(8, 10)} дек<br>${t.slice(11)}</time><canvas class="face" data-face="${esc(who)}"></canvas><span><strong>${esc(who)}</strong><span>${FIRST[k]}</span></span></li>`).join('')}</ol></div>` },
  { id: 'noms', layer: 'end', mood: 'farewell', hot: '#e8b04a', name: 'Номинации', long: 3, html: `<h2>Номинации года</h2><div class="vote" id="vote"></div>` },
  { id: 'pick', layer: 'end', mood: 'farewell', hot: '#e8b04a', name: 'Ты' },
];
$('main').innerHTML = CH.slice(0, -1).map((c) => `<section class="ch ${c.mid ? 'mid' : ''} ${['', 'long', 'long more', 'long most'][c.long || 0]}" data-id="${c.id}"><div class="pin"><div class="txt">${c.html}</div></div></section>`).join('')
  + `<section class="pick" data-id="pick"><div class="txt"><h2>А теперь ты</h2><p>Найди свой ник, и твой персонаж покажет, каким был его год.</p><p id="score" hidden></p><input id="find" type="search" placeholder="Твой ник" aria-label="Твой ник" autocomplete="off" spellcheck="false"></div><div class="grid" id="grid"></div><p id="none" hidden>Такого ника в статистике нет. Проверь написание или найди свою голову в списке.</p></section><div id="you"></div>`;

function face(cv, p) {
  cv.width = cv.height = 8; const im = new Image();
  im.onload = () => { const g = cv.getContext('2d'); g.drawImage(im, 8, 8, 8, 8, 0, 0, 8, 8); g.drawImage(im, 40, 8, 8, 8, 0, 0, 8, 8); };
  im.src = `skins/${encodeURIComponent(p.skinFile)}.png`;
}
const byName = (n) => P.find((p) => p.name.toLowerCase() === String(n).toLowerCase());
document.querySelectorAll('[data-face]').forEach((c) => { const p = byName(c.dataset.face); if (p) face(c, p); });
for (const p of P) { const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); c.className = 'face'; s.textContent = p.name; b.append(c, s); face(c, p); b.onclick = () => choose(p); b.dataset.name = p.name.toLowerCase(); $('grid').append(b); }
$('find').oninput = () => { const q = $('find').value.trim().toLowerCase(); let n = 0; for (const b of $('grid').children) { b.hidden = !b.dataset.name.includes(q); n += !b.hidden; } $('none').hidden = n > 0; };
$('find').onkeydown = (e) => { e.stopPropagation(); if (e.key !== 'Enter') return; const b = [...$('grid').children].filter((x) => !x.hidden), hit = b.find((x) => x.dataset.name === $('find').value.trim().toLowerCase()) || (b.length === 1 && b[0]); if (hit) hit.click(); };

/* ---------- titles: every player gets the thing they stand out in most ---------- */
const TITLES = [['mined', 'Экскаватор', (p) => many(p.mined, 'сломанный блок', 'сломанных блока', 'сломанных блоков')], ['wardens', 'Гроза хранителей', (p) => many(p.wardens, 'убитый хранитель', 'убитых хранителя', 'убитых хранителей')], ['kills', 'Чистильщик', (p) => many(p.kills, 'убитый моб', 'убитых моба', 'убитых мобов')], ['pvp', 'Дуэлянт', (p) => `${many(p.pvp, 'победа', 'победы', 'побед')} над игроками`],
  ['flown', 'Реактивный', (p) => `${int(p.flown)} км по воздуху`], ['foot', 'Железные ноги', (p) => `${int(p.foot)} км пешком`], ['trades', 'Торговый дом', (p) => many(p.trades, 'сделка', 'сделки', 'сделок')], ['chat', 'Голос сервера', (p) => many(p.chat, 'сообщение', 'сообщения', 'сообщений')], ['crafted', 'Мастерская', (p) => many(p.crafted, 'созданный предмет', 'созданных предмета', 'созданных предметов')],
  ['deaths', 'Возвращенец', (p) => `${many(p.deaths, 'возрождение', 'возрождения', 'возрождений')}`], ['sleep', 'Соня', (p) => `${many(p.sleep, 'ночь', 'ночи', 'ночей')} в кровати`], ['raids', 'Щит деревни', (p) => many(p.raids, 'отбитый рейд', 'отбитых рейда', 'отбитых рейдов')], ['chests', 'Кладовщик', (p) => many(p.chests, 'открытый сундук', 'открытых сундука', 'открытых сундуков')], ['bred', 'Фермер', (p) => `${many(p.bred, 'детёныш', 'детёныша', 'детёнышей')} на ферме`],
  ['placed', 'Строитель', (p) => many(p.placed, 'поставленный блок', 'поставленных блока', 'поставленных блоков')], ['trimsN', 'Охотник за шаблонами', (p) => many(p.trimsN, 'шаблон артефакта', 'шаблона артефактов', 'шаблонов артефактов')], ['booksN', 'Археолог', (p) => many(p.booksN, 'книга Эха', 'книги Эха', 'книг Эха')], ['bell', 'Звонарь', (p) => `${many(p.bell, 'удар', 'удара', 'ударов')} в колокол`], ['crawl', 'Пластун', (p) => `${many(p.crawl, 'раз', 'раза', 'раз')} ползком`], ['horse', 'Всадник', (p) => `${int(p.horse)} км верхом`], ['swim', 'Пловец', (p) => `${int(p.swim)} км вплавь`], ['records', 'Диджей', (p) => many(p.records, 'пластинка', 'пластинки', 'пластинок')], ['wind', 'Повелитель ветра', (p) => many(p.wind, 'заряд ветра', 'заряда ветра', 'зарядов ветра')],
  ['longest', 'Марафон', (p) => `${dec(p.longest)} ч без выхода`], ['enchants', 'Чародей', (p) => many(p.enchants, 'зачарование', 'зачарования', 'зачарований')], ['fish', 'Терпение рыбака', (p) => many(p.fish, 'улов', 'улова', 'уловов')], ['jumps', 'Кузнечик', (p) => many(p.jumps, 'прыжок', 'прыжка', 'прыжков')], ['firstsN', 'Первопроходец', (p) => `${many(p.firstsN, 'достижение', 'достижения', 'достижений')} раньше всех`], ['netherite', 'Незеритовый нюх', (p) => many(p.netherite, 'древний обломок', 'древних обломка', 'древних обломков')], ['diamond', 'Алмазный глаз', (p) => many(p.diamond, 'алмазная руда', 'алмазные руды', 'алмазных руд')], ['adv', 'Коллекционер', (p) => many(p.adv, 'достижение', 'достижения', 'достижений')]];
for (const p of P) { p.firstsN = p.firsts.length; p.netherite = p.ores.netherite; p.diamond = p.ores.diamond; p.rank = {}; p.placed ??= 0; p.trimsN = p.trims?.[0] || 0; p.booksN = p.books?.[0] || 0; p.odd ??= {}; for (const k of ['bell', 'crawl', 'horse', 'swim', 'records', 'wind']) p[k] = p.odd[k] || 0; }
for (const [k] of TITLES.concat([['hours'], ['km']])) [...P].sort((a, b) => b[k] - a[k]).forEach((p, i) => { p.rank[k] = i + 1; });
{ const free = new Set(TITLES.map((t) => t[0])), pairs = P.filter((p) => p.hours >= 1).flatMap((p) => TITLES.filter((t) => p[t[0]] >= 1).map((t) => [p.rank[t[0]], p, t])).sort((a, b) => a[0] - b[0] || a[1].hours - b[1].hours);
  for (const [, p, t] of pairs) if (!p.title && free.has(t[0])) { p.title = t; free.delete(t[0]); }
  for (const [, p, t] of pairs) p.title ??= t; for (const p of P) p.title ??= ['hours', 'Гость', (q) => q.hours < 1 ? `${many(Math.max(1, q.hours * 60), 'минута', 'минуты', 'минут')} на сервере` : `${hoursText(q.hours)} на сервере`]; }
// Habits: what to call them, from which value they are worth a line, and the pose the avatar takes for them.
const R3 = ['раз', 'раза', 'раз'], ODD = { bell: ['Удары в колокол', 3, (v) => int(v), 'bell'], crawl: ['Ползком по команде', 2, (v) => many(v, ...R3), 'crawl'], sneak: ['Вприсядку', .5, (v) => hoursText(v), 'sneak'], cake: ['Съеденный торт', 1, (v) => many(v, 'кусок', 'куска', 'кусков'), 'eat'], sit: ['Присесть отдохнуть', 1, (v) => many(v, ...R3), 'sit'], horse: ['Верхом на лошади', 1, (v) => `${dec(v)} км`], boat: ['На лодке', 1, (v) => `${dec(v)} км`], ghast: ['На счастливом гасте', 1, (v) => `${dec(v)} км`], cart: ['В вагонетке', .5, (v) => `${dec(v)} км`], swim: ['Вплавь', 1, (v) => `${dec(v)} км`], fall: ['Пролетел вниз', .5, (v) => `${dec(v)} км`], climb: ['По лестницам и лианам', 100, (v) => `${int(v)} м`],
  hurt: ['Потеряно сердец', 50, (v) => int(v)], shield: ['Щит принял на себя', 20, (v) => many(v, 'сердце', 'сердца', 'сердец')], records: ['Включено пластинок', 1, (v) => int(v)], notes: ['Сыграно на нотных блоках', 2, (v) => many(v, ...R3)], broken: ['Сломано вещей об работу', 2, (v) => int(v)], traps: ['Открыто сундуков-ловушек', 1, (v) => int(v)], furnace: ['Визиты к печке', 20, (v) => int(v)], anvil: ['Визиты к наковальне', 10, (v) => int(v)], lecterns: ['Поставлено кафедр', 10, (v) => int(v)], wind: ['Заряды ветра', 5, (v) => int(v)], villagers: ['Обижено жителей', 1, (v) => int(v)], flowers: ['Цветы в горшках', 1, (v) => int(v)], drop: ['Выброшено вещей', 100, (v) => int(v)], alive: ['Живёт без единой смерти', 2, (v) => hoursText(v)] };
ODD.fall[0] = 'Всего вниз при падениях'; ODD.alive[0] = 'Без смертей сейчас';
for (const p of P) { p.habits = Object.keys(ODD).filter((k) => p.odd[k] >= ODD[k][1]).map((k) => [k, P.filter((q) => (q.odd[k] || 0) > p.odd[k]).length + 1]).sort((a, b) => a[1] - b[1]).slice(0, 6); p.oddPose = p.habits.map(([k]) => ODD[k][3]).find(Boolean) || (p.odd.sneak > .3 ? 'sneak' : 'dance'); }
const ahead = (p, k) => { const pct = Math.round(P.filter((q) => (q[k] || 0) < p[k]).length / (P.length - 1) * 100); return pct < 10 ? '' : `<span class="ahead" style="--p:${pct}%"><i></i><span>${p.rank[k] === 1 ? 'Впереди всех' : `Впереди ${pct}% игроков`}</span></span>`; };
const place = (p, k) => p.rank[k] <= 10 ? `<b>${p.rank[k]}-е место</b> на сервере` : `${p.rank[k]}-е место из ${P.length}`;

/* ---------- the chosen player's chapters ---------- */
let you = [], me = null;
const CAUSE = { fall: 'Падение', boom2: 'Взрыв крипера', lava: 'Лава', boom: 'Крик хранителя', fire: 'Огонь', water: 'Вода', spike: 'Сталагмит', wall: 'Удушье в стене', kinetic: 'Стена на полном ходу', hunger: 'Голод', void: 'Пустота' };
function chapters(p) {
  const l = [], max = Math.max(...p.cal, .1), hour = p.clock.indexOf(Math.max(...p.clock)), offset = (new Date(`${data.from}T00:00:00Z`).getUTCDay() + 6) % 7;
  l.push({ act: 'hello', hot: '#ffd24a', html: `<h2>${esc(p.name)}</h2>${p.hours < 1 ? num(Math.max(1, p.hours * 60), forms(p.hours * 60, 'минута', 'минуты', 'минут')) : num(p.hours, forms(p.hours, 'час', 'часа', 'часов'))}${ahead(p, 'hours')}<p>на Moggers в этом году. По времени в игре это ${place(p, 'hours')}.${p.race ? ` Раса: <b>${RACE[p.race] || p.race}</b>.` : ''} Первый вход: ${day(p.first)}.</p>` });
  if (p.days > 0) l.push({ act: 'time', hot: '#ffb347', html: `<h2>${many(p.days, 'день', 'дня', 'дней')} с нами</h2><div class="cal" aria-label="Часы по дням">${'<b></b>'.repeat(offset)}${p.cal.map((h, i) => `<i class="${h / max > .45 ? 'on' : ''}" style="--v:${h ? .16 + h / max * .84 : 0}" title="${day(S.days[i][0])}: ${dec(h)} ч">${i + 1}</i>`).join('')}</div><p>${p.bestDay && p.bestDay[1] >= 1 ? `Самый длинный день: ${day(p.bestDay[0])}, ${dec(p.bestDay[1])} ч. ` : ''}Чаще всего тебя можно было застать около ${hour}:00.</p>` });
  if (p.hours >= 1 && p.clock.some((v) => v > .1)) { const r = rhythm(p, S.clock); l.push({ act: 'rhythm', hot: r.name === 'Сова' ? '#9db4ff' : '#ffc94d', html: `<h2>Твой ритм</h2><span class="num s word">${r.name}</span><div class="cardrow">${dial(p)}<p>С ${r.from}:00 до ${r.to}:00 прошло ${Math.round(r.own * 100)}% твоей игры. У сервера в среднем ${Math.round(r.all * 100)}%.</p></div>` }); }
  if (p.hours >= 1) { const l6 = skills(p, P), best = [...l6].sort((a, b) => b[1] - a[1])[0]; l.push({ act: 'skills', hot: '#5decf5', html: `<h2>Паутинка навыков</h2>${radar(l6)}<p>Число — сколько процентов игроков позади тебя, пунктир — середина сервера. Самая сильная сторона: <b>${best[0].toLowerCase()}</b>.</p>` }); }
  if (p.mined > 0) l.push({ act: 'mine', hot: '#ff9c5a', html: `<h2>Сломано блоков</h2>${num(p.mined, '', 's')}${ahead(p, 'mined')}<p>${place(p, 'mined')}.${p.ores.diamond ? ` Среди них ${many(p.ores.diamond, 'алмазная руда', 'алмазные руды', 'алмазных руд')}${p.ores.netherite ? ` и ${many(p.ores.netherite, 'древний обломок', 'древних обломка', 'древних обломков')}` : ''}.` : ''}</p>${facts(p.topMined.map(([k, n]) => [block(k), n]), 1)}` });
  if (p.placed > 0) l.push({ act: 'build', hot: '#ffd24a', html: `<h2>Поставлено блоков</h2>${num(p.placed, '', 's')}${ahead(p, 'placed')}<p>${place(p, 'placed')}.${p.mined > p.placed * 1.5 ? ` Сломано в ${many(p.mined / p.placed, 'раз', 'раза', 'раз')} больше.` : p.placed > p.mined ? ' Больше, чем сломано: такое бывает редко.' : ''}</p>${facts(p.topPlaced.map(([k, n]) => [block(k), n]), 1)}` });
  if (p.kills > 0) l.push({ act: 'fight', hot: '#ff7a6b', html: `<h2>Мобов убито</h2>${num(p.kills, '', 's')}${ahead(p, 'kills')}<p>${place(p, 'kills')}.${p.pvp ? ` И ${many(p.pvp, 'победа', 'победы', 'побед')} над игроками.` : ''}${p.rare?.length ? ` Редкая добыча: ${p.rare.map(([k, n]) => `${mob(k).toLowerCase()} ×${int(n)}`).join(', ')}.` : ''}</p>${facts(p.topKilled.map(([k, n]) => [mob(k), n]), 1)}` });
  if (p.deaths > 0) l.push({ act: 'death', hot: '#ff6259', html: `<h2>${p.deaths > 30 ? 'Бывало больно' : 'Без потерь не обошлось'}</h2>${num(p.deaths, forms(p.deaths, 'смерть', 'смерти', 'смертей'))}<p>${p.nemesis.length ? `Главный враг года: <b>${p.nemesis[0][0] === 'player' ? 'другие игроки' : mob(p.nemesis[0][0])}</b>, ${many(p.nemesis[0][1], 'раз', 'раза', 'раз')}.` : 'Мобы тут ни при чём: ни один тебя не достал.'}${p.rival && p.rival[1] + p.rival[2] >= 2 ? ` Счёт с игроком ${who(p.rival[0])}: ${p.rival[1]}:${p.rival[2]}.` : ''}${p.deathRun >= 4 ? ` Самая чёрная полоса: ${many(p.deathRun, 'смерть', 'смерти', 'смертей')} за десять минут.` : ''}</p>${Object.keys(p.causes || {}).length ? facts(Object.entries(p.causes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => [CAUSE[k], n]), 1) : ''}` });
  if (p.km >= 1) l.push({ act: 'road', hot: '#d9b8ff', html: `<h2>Пройдено и пролетело</h2>${num(p.km, 'км')}${ahead(p, 'km')}<p>${place(p, 'km')}.${p.flown >= 1 ? ` По воздуху ${int(p.flown)} км, пешком ${int(p.foot)} км.` : ` Пешком ${int(p.foot)} км.`}${p.jumps ? ` И ${many(p.jumps, 'прыжок', 'прыжка', 'прыжков')} по пути.` : ''}</p>` });
  if (p.trimsN || p.booksN || p.ach) l.push({ act: 'finds', hot: '#c99bff', html: `<h2>Находки</h2>${p.trimsN ? num(p.trimsN, forms(p.trimsN, 'шаблон', 'шаблона', 'шаблонов'), 's') : p.booksN ? num(p.booksN, forms(p.booksN, 'книга', 'книги', 'книг'), 's') : num(p.ach, forms(p.ach, 'достижение', 'достижения', 'достижений'), 's')}<p>${p.trimsN ? `Разных артефактов среди них ${p.trims[1]} из ${trim.length}. ` : ''}${p.booksN ? `Книг Эха найдено ${p.booksN}. ` : ''}${p.ach ? `Достижений наших плагинов: ${p.ach}. ` : ''}${p.egg ? 'И яйцо дракона побывало в твоих руках.' : ''}</p>${p.trimTop?.length ? facts(p.trimTop.slice(0, 4).map(([, t, n]) => [`«${t}»`, n]), 1) : ''}` });
  if (p.habits.length) l.push({ act: 'odd', hot: '#ffe27a', html: `<h2>Мелочи о тебе</h2>${facts(p.habits.map(([k]) => [ODD[k][0], p.odd[k], ODD[k][2](p.odd[k])]))}<p>${p.habits[0][1] <= 3 ? `${ODD[p.habits[0][0]][0]}: тут ты в тройке первых на сервере. ` : ''}${p.food ? `Чаще всего в еду шло: ${block(p.food[0]).toLowerCase()}, ${many(p.food[1], 'раз', 'раза', 'раз')}.` : ''}</p>` });
  if (p.mate && p.mate[1] >= 1) l.push({ act: 'mate', hot: '#7fe3b0', html: `<h2>Чаще всего вместе</h2><span class="num s word">${esc(p.mate[0])}</span><p>Одновременно на сервере: ${hoursText(p.mate[1])}. Ни с кем другим ты не совпадаешь так часто.</p>` });
  l.push({ act: 'versus', hot: '#ff9c5a', html: `<h2>Сравни себя с другом</h2><div class="vs"><div class="vshead"><canvas class="face" id="vsMe"></canvas><b id="vsScore"></b><canvas class="face" id="vsThem"></canvas><span>${esc(p.name)}</span><i></i><select id="vsPick" aria-label="С кем сравнить">${P.filter((q) => q !== p).map((q) => `<option>${esc(q.name)}</option>`).join('')}</select></div><ul id="vsRows"></ul></div>` });
  if (p.firsts.length) l.push({ act: 'firsts', hot: '#f09bff', html: `<h2>Раньше всех на сервере</h2>${num(p.firsts.length, forms(p.firsts.length, 'достижение', 'достижения', 'достижений'))}<p>${p.firsts.slice(-6).reverse().map((a) => `«${esc(data.names.adv[a] || a)}»`).join(', ')}${p.firsts.length > 6 ? ` и ещё ${p.firsts.length - 6}` : ''}. Всего достижений: ${p.adv}.</p>` });
  l.push({ act: 'card', hot: '#e8b04a', html: `<h2>Звание года</h2><span class="num s word">${p.title[1]}</span><div class="cardrow"><canvas id="card" width="1080" height="1350" aria-label="Карточка итогов"></canvas><div class="go"><button class="btn" id="save">Скачать карточку</button>${videoType() ? '<button class="btn q" id="film">Видео 9:16</button>' : ''}<button class="btn q" id="other">Другой игрок</button><button class="btn q" id="again">Сначала</button></div></div>` });
  return l;
}
async function choose(p) {
  sound.click(); me = p; store.set('moggers-year-nick', p.name); history.replaceState(null, '', `?p=${encodeURIComponent(p.name)}`);
  if (world) await world.setPlayer(p);
  you = chapters(p); shown = null;
  $('you').innerHTML = you.map((c) => `<section class="ch" data-act="${c.act}"><div class="pin"><div class="txt">${c.html}</div></div></section>`).join('');
  $('save').onclick = save; if ($('film')) $('film').onclick = shoot; face($('vsMe'), p); $('vsPick').value = (p.mate && byName(p.mate[0]) || P.find((q) => q !== p)).name; $('vsPick').onchange = () => { sound.click(); against(byName($('vsPick').value)); }; await against(byName($('vsPick').value), 1); $('other').onclick = () => { sound.click(); go(CH.length - 1); }; $('again').onclick = () => { sound.click(); lenis.scrollTo(0, { duration: 2.4, force: true }); };
  measure(); rail(); lenis.resize(); go(CH.length, 1.3); sound.levelUp();
}

// The comparison: rows on the page, both players on the island.
async function against(q, quiet) { const r = versus(me, q); face($('vsThem'), q); $('vsScore').textContent = `${r.me}:${r.they}`; $('vsRows').innerHTML = r.html; if (world) await world.setVersus(q, Math.sign(r.me - r.they)); if (!quiet) sound.clash(); }
const say = (text) => { document.querySelector('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text; document.body.append(t); setTimeout(() => t.remove(), 3200); };

/* ---------- share card ---------- */
async function drawCard() {
  await document.fonts.ready; const c = $('card'); if (!c) return; const g = c.getContext('2d'), W = 1080, H = 1350, p = me, D = '"Tiny5","Pixelify Sans",monospace';
  const tex = await blockImage(p);
  g.imageSmoothingEnabled = false; g.fillStyle = '#17131f'; g.fillRect(0, 0, W, H);
  if (tex) { g.globalAlpha = .85; for (let y = 0; y < 3; y++) for (let x = 0; x < 9; x++) g.drawImage(tex, 0, 0, 16, 16, x * 120, 786 + y * 120, 120, 120); g.globalAlpha = 1; const q = g.createLinearGradient(0, 786, 0, 1010); q.addColorStop(0, '#17131f00'); q.addColorStop(1, '#17131f'); g.fillStyle = q; g.fillRect(0, 786, W, 370); }
  if (world) { const s = world.portrait(860, 860); g.drawImage(s, 330, 150); }
  g.fillStyle = '#e8b04a'; g.font = `44px ${D}`; g.textBaseline = 'alphabetic'; g.fillText('Moggers · итоги 2026', 64, 104);
  const fit = (t, size, w, x, y, col) => { do g.font = `${size}px ${D}`; while (g.measureText(t).width > w && (size -= 4) > 20); g.fillStyle = col; g.fillText(t, x, y); };
  fit(p.name, 124, 950, 64, 236, '#f5f3ee'); fit(p.title[1], 70, 600, 64, 330, '#e8b04a'); fit(p.title[2](p), 38, 480, 64, 386, '#d3d0c8');
  [[p.hours < 1 ? `${int(Math.max(1, p.hours * 60))} мин` : `${int(p.hours)} ч`, 'в игре'], [int(p.mined), 'блоков сломано'], [int(p.kills), 'мобов убито'], [`${int(p.km)} км`, 'пройдено'], [int(p.deaths), forms(p.deaths, 'смерть', 'смерти', 'смертей')], [p.mate ? p.mate[0] : 'сам по себе', 'чаще всего вместе']].forEach(([v, t], i) => { const x = 64 + (i % 2) * 490, y = 1010 + Math.floor(i / 2) * 122; fit(v, 76, 450, x, y, '#f5f3ee'); g.font = '30px Inter,sans-serif'; g.fillStyle = '#d3d0c8'; g.fillText(t, x, y + 38); });
}
const blockImage = (p) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `tex/${p.topMined.map(([k]) => data.tex[k]).find(Boolean) || 'stone'}.png`; });
let filming = false;      // the world rests while a video is being made
async function shoot() {
  const b = $('film'), p = me, name = b.textContent; if (b.disabled) return; b.disabled = true; sound.click();
  try {
    const period2 = `${+data.from.slice(8)}–${day(data.to)}`, len = Math.PI * 4 / 7, reel = world ? world.reel(660, 760, 32, len) : [document.createElement('canvas')], stats = [[p.hours < 1 ? p.hours * 60 : p.hours, p.hours < 1 ? 'минут в игре' : 'часов в игре', int], [p.mined, 'блоков сломано', int, '#ff9c5a'], [p.placed, 'блоков поставлено', int, '#7fe3b0'], [p.kills, 'мобов убито', int, '#ff7a6b'], [p.km, 'км пройдено', int, '#d9b8ff']];
    filming = true; const { blob, ext } = await film({ p, reel, period: len, tex: await blockImage(p), stats, period2 }, sound, (k) => { b.textContent = `Снимаю ${Math.round(k * 100)}%`; });
    if (!blob.size) throw new Error('empty video'); give(blob, `moggers-2026-${p.name}.${ext}`); say('Видео готово');
  } catch (e) { console.error(e); say('Видео не получилось'); } filming = false; b.disabled = false; b.textContent = name;
}
function give(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
function save() { sound.click(); $('card').toBlob((b) => give(b, `moggers-2026-${me.name}.png`)); }

/* ---------- scroll, chapters, text ---------- */
const sound = new Sound(), lenis = new Lenis({ lerp: still ? 1 : .085, wheelMultiplier: .9, smoothWheel: !still }); lenis.stop();
let world = null, secs = [], shown = null, live = null, started = false, last = -1, lastAct = null, jumpTo = null;
const measure = () => { secs = [...document.querySelectorAll('main section')].map((el) => { const r = el.getBoundingClientRect(); return { el, top: r.top + scrollY, h: r.height }; }); };
const go = (i, duration = 1.7) => { const s = secs[i]; if (!s) return; jumpTo = i; lenis.scrollTo(s.top + (i === CH.length - 1 ? 0 : Math.min(s.h * .2, innerHeight * .6)), { duration: still ? 0 : duration, immediate: still, force: true, easing: (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, onComplete: () => { jumpTo = null; } }); };
function rail() {
  $('rail').innerHTML = ''; const player = lastAct != null, list = player ? you.map((c, i) => [CH.length + i, ({ hello: 'Ты', time: 'Время', mine: 'Блоки', fight: 'Мобы', death: 'Смерти', road: 'Дорога', mate: 'Напарник', build: 'Стройка', finds: 'Находки', odd: 'Мелочи', firsts: 'Первые', card: 'Звание', rhythm: 'Ритм', skills: 'Навыки', versus: 'Сравнение' })[c.act]]) : CH.map((c, i) => [i, c.name]);
  for (const [i, n] of list) { const b = document.createElement('button'); b.innerHTML = `<span>${n}</span>`; b.setAttribute('aria-label', n); b.dataset.i = i; b.onclick = () => { sound.click(); go(i); }; $('rail').append(b); }
}
const where = () => { const y = lenis.scroll ?? scrollY; let i = 0; while (i < secs.length - 1 && y >= secs[i + 1].top) i++; return [i, Math.min(1, Math.max(0, (y - secs[i].top) / secs[i].h))]; };

// Lets the parts of a text in one after another: words, numbers that count up, bars that grow.
function rise(tl, roots, at = 0) {
  const all = (q) => roots.flatMap((el) => [...(el.matches(q) ? [el] : []), ...el.querySelectorAll(q)]);
  if (!still) {
    const word = all('.num:not([data-n])'); if (word.length) tl.fromTo(word, { scaleY: 0, transformOrigin: '0 100%' }, { scaleY: 1, duration: .6, ease: 'back.out(2)' }, at + .22);
    const l = all('p,.facts li,.ores li,.cardrow,.cal i,.roll,.opts button,.ahead,.radar,.vs,.vote,.tale'); if (l.length) tl.fromTo(l, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out', stagger: { amount: .42 } }, at + .38);
    const own = all('.radar .own'); if (own.length) tl.fromTo(own, { scale: 0 }, { scale: 1, duration: 1.1, ease: 'elastic.out(1, .6)' }, at + .6);
    const ray = all('.ray'); if (ray.length) tl.fromTo(ray, { scaleY: 0 }, { scaleY: 1, duration: .7, ease: 'back.out(1.6)', stagger: .025 }, at + .5);
  }
  for (const f of all('.facts,.vs,.ahead')) { f.classList.remove('in'); tl.call(() => f.classList.add('in'), null, at + .5); }
  all('[data-n]').forEach((el, k) => {
    const to = +el.dataset.n, node = el.firstChild, o = { v: 0 }; let step = -1; if (still) return; node.data = '0';
    tl.to(o, { v: to, duration: 1.5, ease: 'expo.out', onUpdate() { node.data = int(o.v); const n = Math.floor(this.progress() * 26); if (n !== step && k === 0) { step = n; sound.tick(this.progress()); } }, onComplete() { node.data = int(to); } }, at + .16 + k * .05);
  });
}
// The guess is made, or time is up: show the right number and the rest of the text.
const score = [0, 0]; let vote = null;
function answer(s, box, picked) {
  if (box.classList.contains('done')) return; s.fuse?.kill(); box.classList.add('done'); const ok = picked?.dataset.ok === '1';
  box.querySelectorAll('button').forEach((b) => { b.disabled = true; b.classList.add(b.dataset.ok === '1' ? 'right' : b === picked ? 'wrong' : 'off'); });
  if (picked) { score[0] += ok; score[1]++; $('score').hidden = false; $('score').innerHTML = `Угадано чисел: <b>${score[0]} из ${score[1]}</b>.`; ok ? sound.levelUp() : sound.hurt(); if (world && !still) { const c = world.cam.position; if (ok) for (let i = 0; i < 3; i++) world.sparks.rocket(c.x + i * 4, c.y - 6, -5, [0xffd24a, 0x7fe3b0, 0x8fd0ff][i], 8 + i, .6 + i * .15); else world.shake = .7; } }
  rise(gsap.timeline(), [box.nextElementSibling]);
}

function enter(i) {
  const s = secs[i], box = s.el.querySelector('.txt'), chapter = CH[i] || you[i - CH.length], first = !s.split; live = i;
  document.documentElement.style.setProperty('--hot', chapter.hot); $('veil').className = `veil ${chapter.mid ? 'c' : chapter.act ? 'y' : ''}`;
  s.el.querySelector('.pin').style.visibility = 'visible';
  s.split ??= new SplitText(s.el.querySelectorAll('h1,h2'), { type: 'words,chars' });
  s.tl?.kill(); const tl = s.tl = gsap.timeline({ delay: performance.now() - left < 400 ? .24 : 0 });   // the old line goes first
  gsap.set(box, { opacity: 0 });
  const open = box.querySelector('.guess:not(.done)');
  if (still) tl.to(box, { opacity: 1, y: 0, duration: .3 });
  else {
    tl.set(box, { opacity: 1, y: 0 });
    tl.fromTo(s.split.chars, { yPercent: -160, opacity: 0, rotation: () => gsap.utils.random(-24, 24) }, { yPercent: 0, opacity: 1, rotation: 0, duration: .62, ease: 'bounce.out', stagger: { each: .018, from: 'random' } }, 0);
  }
  rise(tl, [...box.children].filter((el) => !open || !el.matches('.after')));
  if (open) { s.fuse?.kill(); s.fuse = gsap.fromTo(open.querySelector('.fuse i'), { scaleX: 1 }, { scaleX: 0, duration: 11, delay: 1.2, ease: 'none', onComplete: () => answer(s, open) }); open.querySelectorAll('button').forEach((b) => { b.onclick = () => answer(s, open, b); }); }
  if (chapter.id === 'noms') vote?.act();
  const id = chapter.id || chapter.act;
  ({ mined: () => sound.dig(), built: () => sound.dig(), build: () => sound.dig(), duel: () => sound.clash(), fight: () => sound.clash(), oops: () => sound.hurt(), abyss: () => sound.heart(), odd: () => sound.bigBell(), egg: () => sound.levelUp(), finds: () => sound.levelUp(), nether: () => sound.boom(), deaths: () => sound.hurt(), death: () => sound.hurt(), sculk: () => sound.heart(), dragon: () => sound.boom(), card: () => sound.levelUp(), feud: () => sound.clash(), versus: () => sound.clash(), streak: () => sound.dig(), heat: () => sound.dig(), noms: () => sound.levelUp(), mine: () => sound.dig(), firsts: () => sound.levelUp() }[id] || (() => sound.chime()))();
  if (world && ['nether', 'dragon'].includes(id)) world.shake = 1;
  if (id === 'card' && first) setTimeout(drawCard, 700);
}
let left = -1e4;
function leave() {
  if (live == null) return; left = performance.now(); const s = secs[live]; live = null; if (!s || !s.el.isConnected) return; const pin = s.el.querySelector('.pin'); s.tl?.kill(); s.fuse?.kill();
  s.tl = gsap.to(s.el.querySelector('.txt'), { opacity: 0, y: still ? 0 : -46, duration: still ? .1 : .28, ease: 'power2.in', onComplete() { pin.style.visibility = 'hidden'; } });
}
const mainWorld = $('world'), live$ = {}, pool = [], tale = [...document.querySelectorAll('.tale li')], over = $('over');
for (const el of document.querySelectorAll('[data-live]')) live$[`${el.closest('section').dataset.id}.${el.dataset.live}`] = el;
const put = (k, v) => { const el = live$[k]; if (el && el.textContent !== v) el.textContent = v; };
// What a chart shows right now, and the words pinned to places in the world.
function notes(id, p) {
  const n = world.note; if (n && id === 'pulse') { put('pulse.n', String(n.n)); put('pulse.when', `${n.day} ${MONTHS[n.month]}, ${String(n.hour).padStart(2, '0')}:00`); } if (n && id === 'chase') { put('chase.day', String(n.day)); put('chase.lead', n.lead); }
  if (id === 'events') { const k = Math.floor(Math.min(.9999, Math.max(0, (p - EVENTS_FROM) / EVENTS_LEN)) * tale.length); tale.forEach((li, i) => { li.className = i === k ? 'now' : i < k ? 'past' : ''; }); }
  const l = started ? world.tags : []; while (pool.length < l.length) { const el = document.createElement('span'); over.append(el); pool.push(el); }
  pool.forEach((el, i) => { const t = l[i]; if (!t) { el.style.opacity = 0; return; } const [x, y, ok] = world.project(t[1], t[2], t[3]), left = t[4] < 0; if (el.textContent !== t[0]) el.textContent = t[0]; el.style.opacity = ok && y > 50 && x > -60 && x < innerWidth + 20 ? 1 : 0; el.style.transform = `translate(${x}px,${y}px) translate(${left ? 0 : '-50%'},-50%) scale(${Math.abs(t[4])})`; el.style.transformOrigin = left ? '0 50%' : '50% 50%'; });
}
const labels = S.races.slice(0, 7).map(([r, n]) => { const s = document.createElement('span'); s.innerHTML = `${RACES[r] || r}<b>${n}</b>`; $('tags').append(s); return s; });

let prev = performance.now(), beat = 0, seen = null, rolled = -1, turning = false; const tag = $('who');
addEventListener('pointerdown', (e) => { if (!started || !world || e.target.closest('button,a,input,select,canvas#card') || (world.orb && !world.hover)) return; const hit = world.touch(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); hit === 'me' ? sound.hurt() : hit ? sound.chime() : sound.pop(); });
function loop(now) {
  requestAnimationFrame(loop); lenis.raf(now); const dt = Math.min(.05, (now - prev) / 1000); prev = now; if (!secs.length || filming) return;
  const [i, p] = where(), inYou = i >= CH.length, act = inYou ? you[i - CH.length].act : null, pickAt = CH.length - 1;
  if (started) {
    // text belongs to the nearest landing: it appears just before arrival and goes before the next drop
    const near = p > .95 && i !== pickAt - 1 && i !== pickAt ? i + 1 : i, q = near === i ? p : 0, last_ = i === secs.length - 1;
    const want = near === pickAt || near >= secs.length ? null : (q < .72 || last_) ? near : null;
    if (want !== shown) { leave(); shown = want; if (want != null) enter(want); }
    if (i === pickAt && shown == null) document.documentElement.style.setProperty('--hot', CH[pickAt].hot);
    $('veil').style.opacity = want == null && i !== pickAt ? .15 : 1;
    if (act !== lastAct) { const cross = (act == null) !== (lastAct == null); lastAct = act; if (cross) { rail(); last = -1; world && (act == null ? world.st && (world.st.visible = false) : (world.st.visible = true, world.camS = null)); gsap.fromTo(mainWorld, { opacity: 0 }, { opacity: 1, duration: .5 }); } }
    if (near !== last) { last = near; sound.setMood(inYou ? ({ death: 'sculk', road: 'flight', mate: 'farewell', versus: 'farewell', firsts: 'farewell', card: 'farewell' }[act] || 'you') : CH[near]?.mood || 'you'); if (near > 0 && near < pickAt) { if (jumpTo == null) sound.land(); world?.land(CH[near].layer); } document.querySelectorAll('.rail button').forEach((b) => b.toggleAttribute('aria-current', +b.dataset.i === near)); }
    sound.wind(still ? 0 : Math.min(1, Math.abs(lenis.velocity || 0) / 70));
    if (CH[i]?.id === 'sculk' && (beat += dt) > 1.9) { beat = 0; sound.heart(); }
    if (CH[i]?.id === 'firsts') { const ol = secs[i].el.querySelector('ol'), n = ol.children.length, k = firstAt(p, n), li = ol.children[k], view = ol.parentElement.clientHeight; if (rolled !== k) { rolled = k; [...ol.children].forEach((x, j) => x.classList.toggle('now', j === k)); ol.style.transform = `translateY(${-Math.min(Math.max(0, li.offsetTop - (view - li.offsetHeight) / 2), Math.max(0, ol.scrollHeight - view))}px)`; } } else rolled = -1;
    if (CH[i]?.id === 'noms') vote?.turn(turnAt(p, NOMS.length + 1));
  }
  if (world) {
    world.frame(inYou ? pickAt : i === pickAt ? pickAt + .3 : i + p, dt, act, p);
    notes(CH[i]?.id, p); if (turning !== !!world.orb) document.body.classList.toggle('orbit', turning = !!world.orb);
    const pos = i + p, on = pos > 1.97 && pos < 2.7 && started; $('tags').style.opacity = on ? 1 : 0;
    const h = started && !inYou && world.hover; if (h !== seen) { seen = h; tag.hidden = !h; if (h) tag.textContent = h.p.name; } if (h) { const v = h.root.getWorldPosition(h.at ??= h.root.position.clone()), [x, y] = world.project(v.x, v.y + .9, v.z); tag.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
    if (on) labels.forEach((el, r) => { const W = world.wide, n = Math.min(S.races[r][1], 99), [x, y] = world.project(W ? .1 + n * .95 - .3 : -4.6 + n * .8 - .2, (W ? 5.4 : 8.4) - r * (W ? 1.75 : 1.35) - 2 * 46, W ? -4 : -7); el.style.transform = `translate(${x}px,${y}px) translateY(-50%)`; });
  }
}

/* ---------- start ---------- */
// The song this recap was made to, C418 — Blind Spots, from its author's own release on YouTube: no copy is kept here. It starts by itself together with the sound.
// The player stands on the first screen and scrolls away with it, the music goes on. If it does not start in time or at all, the piano plays instead.
const SONG = 'vFFqBW1njo0', FROM = 5.7; let tube = null, api = null, tabbed = false, paused = false;
const youtube = () => (api ??= new Promise((ok, no) => { window.onYouTubeIframeAPIReady = () => ok(window.YT); const q = document.createElement('script'); q.src = 'https://www.youtube.com/iframe_api'; q.onerror = no; document.head.append(q); }));
const playing = () => tube?.getPlayerState?.() === 1;
async function tune() {
  const box = $('tune'), note = $('tuneOpen'); if (!box.hidden) return; box.hidden = false; sound.yield(true); const late = setTimeout(() => sound.yield(false), 7000);
  const off = () => { clearTimeout(late); tube = null; note.hidden = box.hidden = true; box.replaceChildren(); sound.yield(false); };
  box.innerHTML = '<div id="tuneFrame"></div>';
  try {
    const YT = await youtube();
    new YT.Player('tuneFrame', { width: 200, height: 200, videoId: SONG, playerVars: { autoplay: 1, start: Math.floor(FROM), playsinline: 1, rel: 0, origin: location.origin }, events: {
      onReady({ target }) { tube = target; note.hidden = false; tube.setVolume(65); sound.on && !document.hidden ? tube.playVideo() : tube.pauseVideo(); },
      onStateChange({ data, target }) { if (data === 1) { clearTimeout(late); sound.yield(true); } if (data === 0) { target.seekTo(FROM, true); target.playVideo(); } if (data === 1 || data === 2) note.setAttribute('aria-pressed', data === 1); },
      onError: off } });
  } catch { off(); }
}
$('tuneOpen').onclick = () => { if (playing()) tube.pauseVideo(); else tube?.playVideo(); };
document.addEventListener('visibilitychange', () => { if (!tube) return; if (document.hidden) { paused = playing(); tube.pauseVideo(); } else if (paused) tube.playVideo(); });
addEventListener('keydown', (e) => { tabbed = e.key === 'Tab'; }, true); addEventListener('pointermove', () => { tabbed = false; }, { passive: true });
addEventListener('blur', () => setTimeout(() => { const f = $('tune').querySelector('iframe'); if (f && document.activeElement === f && !tabbed) { f.blur(); focus(); } }));      // after a click in the player the keys still scroll the page
$('mute').onclick = async () => { if (sound.on) { sound.stop(); tube?.pauseVideo(); } else { if (!sound.track) tube ? tube.playVideo() : tune(); await sound.start(); } label(); if (sound.on) sound.click(); };
const label = () => { const on = sound.on; $('mute').textContent = on ? 'Звук: вкл' : 'Звук: выкл'; $('mute').setAttribute('aria-pressed', on); };
$('skip').onclick = () => { sound.click(); go(CH.length - 1, 2.2); };
async function begin(loud) {
  if (loud) { if (!sound.track) tune(); await sound.start(); label(); }
  store.set('moggers-year-2026', 'seen'); document.body.classList.remove('locked'); scrollTo(0, 0); measure(); rail(); $('skip').hidden = false;
  gsap.to('#gate', { opacity: 0, duration: .5, onComplete() { $('gate').remove(); } }); gsap.to('#rail', { opacity: 1, duration: .6, delay: 1.2 });
  started = true; lenis.start(); lenis.resize(); gsap.to('#hint', { opacity: 1, duration: .6, delay: 2.2 }); if (!still) gsap.to('#hint', { y: 8, repeat: -1, yoyo: true, duration: .7, ease: 'steps(3)' });
  lenis.on('scroll', function once() { if (lenis.scroll > 60) { lenis.off('scroll', once); gsap.killTweensOf('#hint'); gsap.to('#hint', { opacity: 0, duration: .3 }); } });
  const asked = byName(new URLSearchParams(location.search).get('p') || ''); if (asked) choose(asked);
}
$('withSound').onclick = () => begin(true); $('noSound').onclick = () => begin(false);
addEventListener('keydown', (e) => {
  if (!started || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,button,select')) return; const [i, p] = where(), d = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (!d || (CH[i]?.id === 'pick' && e.key.startsWith('Arrow'))) return;
  e.preventDefault(); const from = jumpTo ?? (p > .8 ? i + 1 : i); go(Math.min(secs.length - 1, Math.max(0, from + d)));
});
addEventListener('resize', () => { measure(); lenis.resize(); }); document.addEventListener('visibilitychange', () => sound.hush(document.hidden));
function motion(full) {
  still = !full; document.body.classList.toggle('still', still); if (world) world.still = still;
  lenis.options.lerp = still ? 1 : .085; lenis.options.smoothWheel = !still;
}
if (calm) { $('motionRow').hidden = false; $('motion').checked = !still; $('motion').onchange = () => { store.set('moggers-year-motion', $('motion').checked ? 'full' : 'calm'); motion($('motion').checked); }; }
motion(!still); measure(); requestAnimationFrame(loop);
const bar = document.querySelector('#load i'), fonts = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 4000))]);
try { const w = new World(mainWorld, data, CH.map(({ id, layer }) => ({ id, layer })), still); await w.build((k) => { bar.style.transform = `scaleX(${k})`; }); world = w; w.still = still; w.onboom = w.sparks.onboom = () => sound.pop(); w.onbell = () => sound.bigBell(); w.onland = () => sound.land(); w.onstep = () => sound.chime(); w.onlead = () => sound.pop(); vote = ballot($('vote'), NOMS, { store, face, cast: (l, x) => w.cast(l, x), sound, say, goto: (k) => { const s = secs[CH.findIndex((c) => c.id === 'noms')]; lenis.scrollTo(s.top + s.h * turnMid(k, NOMS.length + 1), { duration: still ? 0 : 1, immediate: still, force: true }); } }); } catch (e) { console.error(e); $('gateText').textContent = 'Браузер не смог показать 3D, поэтому итоги будут без него.'; }
await fonts; await Promise.race([sound.ready, new Promise((r) => setTimeout(r, 8000))]); if (!sound.track) youtube().catch(() => {}); $('load').remove(); $('gateGo').hidden = false; $('withSound').focus({ preventScroll: true });
