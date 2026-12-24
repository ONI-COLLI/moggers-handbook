"""Builds year/data.json for the yearly recap from files copied off the server.

Usage: python -X utf8 build.py <input dir> <output dir>
Input: stats/ adv/ usercache.json races.db logs*/ (server logs) sr/ (SkinsRestorer skins and players).
Only counts and dates reach the output: no IP addresses, no chat text, no coordinates.
"""
import base64, collections, datetime as dt, glob, gzip, itertools, json, os, re, sqlite3, sys, urllib.request

SRC, OUT = sys.argv[1], sys.argv[2]
OPEN = '2026-12-01'                    # first day of the season; test days before it are left out
SERVER_TZ = dt.timezone(dt.timedelta(hours=3))
SHOW_TZ = dt.timezone(dt.timedelta(hours=5))   # Astana, where most players are
path = lambda *p: os.path.join(SRC, *p)
load = lambda f: json.load(open(f, encoding='utf-8'))

names = {u['uuid']: u['name'] for u in load(path('usercache.json'))}
stats = {os.path.basename(f)[:-5]: {c.split(':')[-1]: {k.split(':')[-1]: n for k, n in v.items()} for c, v in load(f)['stats'].items()}
         for f in glob.glob(path('stats', '*.json'))}
MOVES = ['walk', 'sprint', 'crouch', 'swim', 'walk_under_water', 'walk_on_water', 'climb', 'aviate', 'boat', 'horse', 'pig',
         'strider', 'minecart', 'happy_ghast', 'nautilus', 'camel']
FLOWN = ['aviate', 'happy_ghast']
ORES = {'diamond': ['diamond_ore', 'deepslate_diamond_ore'], 'netherite': ['ancient_debris'], 'emerald': ['emerald_ore', 'deepslate_emerald_ore'],
        'gold': ['gold_ore', 'deepslate_gold_ore', 'nether_gold_ore'], 'iron': ['iron_ore', 'deepslate_iron_ore'],
        'copper': ['copper_ore', 'deepslate_copper_ore'], 'coal': ['coal_ore', 'deepslate_coal_ore'], 'lapis': ['lapis_ore', 'deepslate_lapis_ore'],
        'redstone': ['redstone_ore', 'deepslate_redstone_ore'], 'quartz': ['nether_quartz_ore']}
custom = lambda s, k: s.get('custom', {}).get(k, 0)
km = lambda s, kinds: sum(custom(s, m + '_one_cm') for m in kinds) / 100000
top = lambda s, cat, n=1: sorted(s.get(cat, {}).items(), key=lambda x: -x[1])[:n]

# ---- sessions from the logs
ANSI = re.compile(r'\x1b\[[0-9;]*m|§.')
files = [f for f in glob.glob(path('logs*', '*')) if re.search(r'\d{4}-\d\d-\d\d-\d+\.log\.gz$|latest\.log$', f)]
def order(f):
    m = re.search(r'(\d{4}-\d\d-\d\d)-(\d+)\.log\.gz$', f)
    return (m[1], int(m[2])) if m else ('9999', 0)
files.sort(key=order)
last_day = order(files[-2])[0] if order(files[-1])[0] == '9999' else order(files[-1])[0]
latest_day = dt.datetime.fromtimestamp(os.path.getmtime(files[-1])).date().isoformat() if order(files[-1])[0] == '9999' else last_day
online, sessions, chat, restarts, marks = {}, [], collections.Counter(), 0, []
clock = None
for f in files:
    day = dt.date.fromisoformat(last_day if order(f)[0] == '9999' else order(f)[0])
    prev = None
    opener = gzip.open if f.endswith('.gz') else open
    for line in opener(f, 'rt', encoding='utf-8', errors='replace'):
        line = ANSI.sub('', line)
        t = re.match(r'\[(\d\d):(\d\d):(\d\d)\]', line)
        if not t: continue
        h, m, s = map(int, t.groups())
        now = dt.datetime(day.year, day.month, day.day, h, m, s, tzinfo=SERVER_TZ)
        if prev and (prev - now) > dt.timedelta(hours=6): day += dt.timedelta(days=1); now += dt.timedelta(days=1)
        prev = clock = now
        x = re.search(r'\]: ([A-Za-z0-9_]{2,16})\[/.*logged in with entity id', line)
        if x: online.setdefault(x[1], now); marks.append((now, len(online)))
        x = re.search(r'\]: ([A-Za-z0-9_]{2,16}) lost connection', line)
        if x and x[1] in online: sessions.append((x[1], online.pop(x[1]), now))
        if 'Stopping server' in line or 'Starting minecraft server' in line:
            restarts += 'Starting minecraft server' in line
            for who, since in online.items(): sessions.append((who, since, now))
            online.clear()
        x = re.search(r'Async Chat Thread.*?\]: .*?([A-Za-z0-9_]{3,16}) »', line)
        if x and now.date().isoformat() >= OPEN: chat[x[1]] += 1
for who, since in online.items(): sessions.append((who, since, clock))
opened = dt.datetime.fromisoformat(OPEN + 'T00:00:00+03:00')
sessions = [s for s in sessions if s[1] >= opened]
peak = max(((n, t) for t, n in marks if t >= opened), key=lambda p: p[0])
by_player = collections.defaultdict(list)
for who, a, b in sessions: by_player[who].append((a, b))

days = collections.OrderedDict()
d = dt.date.fromisoformat(OPEN)
end_day = clock.astimezone(SHOW_TZ).date()
if clock.astimezone(SHOW_TZ).hour < 6: end_day -= dt.timedelta(days=1)   # a night that has just begun is not a day yet
while d <= end_day: days[d.isoformat()] = {'who': set(), 'h': 0.0}; d += dt.timedelta(days=1)
hours = [0.0] * 24
def pieces(a, b):
    a, b = a.astimezone(SHOW_TZ), b.astimezone(SHOW_TZ)
    while a < b:
        nxt = min(b, a.replace(minute=0, second=0, microsecond=0) + dt.timedelta(hours=1))
        yield a.date().isoformat(), a.hour, (nxt - a).total_seconds() / 3600
        a = nxt
own_hours = collections.defaultdict(lambda: [0.0] * 24)
own_days = collections.defaultdict(lambda: collections.Counter())
for who, a, b in sessions:
    for day, hour, part in pieces(a, b):
        if day in days: days[day]['who'].add(who); days[day]['h'] += part; own_days[who][day] += part
        hours[hour] += part; own_hours[who][hour] += part
# time two players spent online together
pairs = collections.Counter()
flat = sorted(sessions, key=lambda s: s[1])
for i, (p, a, b) in enumerate(flat):
    for q, c, e in itertools.islice(flat, i + 1, None):
        if c >= b: break
        if p != q: pairs[tuple(sorted((p, q)))] += (min(b, e) - c).total_seconds() / 3600

# ---- first to do it
firsts, own_adv, own_first = {}, collections.Counter(), collections.defaultdict(list)
for f in glob.glob(path('adv', '*.json')):
    u = os.path.basename(f)[:-5]
    for k, v in load(f).items():
        if not isinstance(v, dict) or 'recipes/' in k or not v.get('done') or not k.startswith('minecraft:'): continue
        t = dt.datetime.strptime(min(v['criteria'].values()) if k.endswith('mine_diamond') else max(v['criteria'].values()), '%Y-%m-%d %H:%M:%S %z')
        if k.count('/root') == 0: own_adv[u] += 1
        if k not in firsts or t < firsts[k][0]: firsts[k] = (t, u)
for k, (t, u) in firsts.items(): own_first[u].append(k.split(':')[1])
FIRSTS = ['story/mine_diamond', 'story/shiny_gear', 'story/enchant_item', 'adventure/totem_of_undying', 'adventure/hero_of_the_village', 'story/enter_the_nether',
          'nether/obtain_ancient_debris', 'nether/netherite_armor', 'nether/summon_wither', 'husbandry/obtain_sniffer_egg', 'story/enter_the_end',
          'end/kill_dragon', 'end/elytra', 'end/find_end_city', 'nether/create_beacon']

# ---- skins: texture values SkinsRestorer already holds
skins = {}
def texture(f):
    try: v = load(f)['value']
    except Exception: return None
    s = json.loads(base64.b64decode(v + '=='))['textures'].get('SKIN')
    return s and (s['url'].replace('http:', 'https:'), s.get('metadata', {}).get('model') == 'slim')
by_mojang = {}
for f in glob.glob(path('sr', 'skins', '*.playerskin')):
    j = load(f); by_mojang[os.path.basename(f)[:-11]] = f; by_mojang[str(j.get('lastKnownName')).lower()] = f
def skin(u, name):
    chosen = path('sr', 'players', u + '.player')
    ident = (load(chosen).get('skinIdentifier') or {}) if os.path.exists(chosen) else {}
    f = None
    if ident.get('type') == 'PLAYER': f = by_mojang.get(ident['identifier'])
    if ident.get('type') == 'CUSTOM': f = path('sr', 'skins', ident['identifier'] + '.customskin')
    if ident.get('type') == 'URL':
        import hashlib
        h = hashlib.sha256(ident['identifier'].encode()).hexdigest()
        f = next(iter(glob.glob(path('sr', 'skins', h + '_*'))), None)
    f = f or by_mojang.get(name.lower())
    return texture(f) if f and os.path.exists(f) else None
os.makedirs(os.path.join(OUT, 'skins'), exist_ok=True)

races = dict(sqlite3.connect(path('races.db')).execute('select uuid, race_id from player_races where choice_finalized=1'))

players = []
for u, s in stats.items():
    name = names.get(u)
    if not name: continue
    h = custom(s, 'play_time') / 72000
    tm = sorted(((n, a if b == name else b) for (a, b), n in pairs.items() if name in (a, b)), reverse=True)[:1]
    ses = by_player.get(name, [])
    longest = max(((b - a).total_seconds() / 3600 for a, b in ses), default=0)
    best = own_days[name].most_common(1)
    tex = skin(u, name)
    mined = {k: n for k, n in s.get('mined', {}).items()}
    p = {'name': name, 'hours': round(h, 2), 'sessions': len(ses), 'longest': round(longest, 2), 'days': len(own_days[name]),
         'bestDay': [best[0][0], round(best[0][1], 1)] if best else None, 'first': min((a for a, _ in ses), default=None),
         'clock': [round(x, 2) for x in own_hours[name]], 'cal': [round(own_days[name][d], 1) for d in days], 'chat': chat[name],
         'mined': sum(mined.values()), 'topMined': top(s, 'mined', 3), 'ores': {o: sum(mined.get(b, 0) for b in l) for o, l in ORES.items()},
         'kills': custom(s, 'mob_kills'), 'topKilled': top(s, 'killed', 3), 'pvp': custom(s, 'player_kills'), 'deaths': custom(s, 'deaths'), 'nemesis': top(s, 'killed_by', 2),
         'km': round(km(s, MOVES), 1), 'flown': round(km(s, FLOWN), 1), 'foot': round(km(s, ['walk', 'sprint', 'crouch']), 1),
         'jumps': custom(s, 'jump'), 'trades': custom(s, 'traded_with_villager'), 'chests': custom(s, 'open_chest'), 'crafted': sum(s.get('crafted', {}).values()),
         'topCrafted': top(s, 'crafted', 1), 'rockets': s.get('used', {}).get('firework_rocket', 0), 'sleep': custom(s, 'sleep_in_bed'), 'fish': custom(s, 'fish_caught'),
         'bred': custom(s, 'animals_bred'), 'enchants': custom(s, 'enchant_item'), 'raids': custom(s, 'raid_win'), 'wardens': s.get('killed', {}).get('warden', 0),
         'adv': own_adv[u], 'firsts': own_first[u], 'race': races.get(u), 'mate': [tm[0][1], round(tm[0][0], 1)] if tm else None,
         'skin': bool(tex), 'slim': bool(tex and tex[1])}
    p['first'] = p['first'] and p['first'].astimezone(SHOW_TZ).strftime('%Y-%m-%d')
    if tex:
        out = os.path.join(OUT, 'skins', name + '.png')
        if not os.path.exists(out):
            open(out, 'wb').write(urllib.request.urlopen(urllib.request.Request(tex[0], headers={'User-Agent': 'Mozilla/5.0'}), timeout=20).read())
    players.append(p)
players.sort(key=lambda p: -p['hours'])

def total(cat):
    c = collections.Counter()
    for s in stats.values(): c.update(s.get(cat, {}))
    return c
T = {c: total(c) for c in ['custom', 'mined', 'killed', 'killed_by', 'crafted', 'used', 'broken']}
whole = {'custom': dict(T['custom'])}
when = lambda t: t.astimezone(SHOW_TZ).strftime('%Y-%m-%dT%H:%M')
uname = lambda u: names.get(u, '?')
data = {
    'from': OPEN, 'to': end_day.isoformat(), 'built': when(clock),
    'server': {
        'players': len(stats), 'hours': round(sum(custom(s, 'play_time') for s in stats.values()) / 72000), 'sessions': len(sessions),
        'peak': [peak[0], when(peak[1])], 'days': [[d, len(v['who']), round(v['h'], 1)] for d, v in days.items()], 'clock': [round(x, 1) for x in hours],
        'longest': (lambda s: [s[0], round((s[2] - s[1]).total_seconds() / 3600, 1), when(s[1])])(max(sessions, key=lambda s: s[2] - s[1])),
        'chat': sum(chat.values()), 'mined': sum(T['mined'].values()), 'topMined': T['mined'].most_common(12),
        'ores': {o: sum(T['mined'][b] for b in l) for o, l in ORES.items()}, 'kills': T['custom']['mob_kills'], 'topKilled': T['killed'].most_common(12),
        'pvp': T['custom']['player_kills'], 'deaths': T['custom']['deaths'], 'killers': T['killed_by'].most_common(8), 'crafted': sum(T['crafted'].values()),
        'topCrafted': T['crafted'].most_common(5), 'km': round(km(whole, MOVES)), 'moves': {m: round(km(whole, [m])) for m in MOVES if km(whole, [m]) >= 1},
        'jumps': T['custom']['jump'], 'chests': T['custom']['open_chest'], 'trades': T['custom']['traded_with_villager'], 'rockets': T['used']['firework_rocket'],
        'sleep': T['custom']['sleep_in_bed'], 'fish': T['custom']['fish_caught'], 'raids': T['custom']['raid_win'], 'races': collections.Counter(races.values()).most_common(),
        'firsts': [[k, uname(firsts['minecraft:' + k][1]), when(firsts['minecraft:' + k][0])] for k in FIRSTS if 'minecraft:' + k in firsts],
        'pairs': [[a, b, round(n, 1)] for (a, b), n in pairs.most_common(5)],
    },
    'players': players,
}
json.dump(data, open(os.path.join(OUT, 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({k: v for k, v in data['server'].items()}, ensure_ascii=False, indent=0)[:6000])
print(len(players), sum(p['skin'] for p in players), 'skins; without:', [p['name'] for p in players if not p['skin']])
print(json.dumps(players[0], ensure_ascii=False))
