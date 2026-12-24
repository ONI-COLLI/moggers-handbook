"""Adds the stories to year/data.json: duels, the dragon egg, finds of the server's own plugins and small oddities.

Usage: python -X utf8 extra.py <client.jar> <ru_ru.json> <handbook data.json> <year dir> <input dir>   (after build.py and assets.py)
Extra input next to build.py's: pl/ with copies of plugin databases. As before only counts, dates and names of players leave:
no IP addresses, no chat text, no coordinates.
"""
import collections, datetime as dt, glob, gzip, json, math, os, re, sqlite3, sys, zipfile
jar, lang, book, out, src = sys.argv[1:6]
Z = zipfile.ZipFile(jar); files = set(Z.namelist()); L = json.load(open(lang, encoding='utf-8'))
D = json.load(open(os.path.join(out, 'data.json'), encoding='utf-8')); P = {p['name']: p for p in D['players']}; S = D['server']
path = lambda *p: os.path.join(src, *p)
uuids = {u['uuid']: u['name'] for u in json.load(open(path('usercache.json'), encoding='utf-8'))}
SHOW = dt.timezone(dt.timedelta(hours=5))
ru = lambda k: L.get(f'item.minecraft.{k}') or L.get(f'block.minecraft.{k}') or k

# ---- the log, line by line, in Astana time
ANSI = re.compile(r'\x1b\[[0-9;]*m|§.')
def lines():
    key = lambda f: (lambda m: (m[1], int(m[2])) if m else ('9999', 0))(re.search(r'(\d{4}-\d\d-\d\d)-(\d+)\.log', f))
    fs = sorted([f for f in glob.glob(path('logs*', '*')) if key(f)[0] != '9999' or f.endswith('latest.log')], key=key); last = key(fs[-2])[0]
    for f in fs:
        day = key(f)[0] if key(f)[0] != '9999' else last
        if day < '2026-12-01': continue
        d, prev = dt.date.fromisoformat(day), None
        for l in (gzip.open if f.endswith('gz') else open)(f, 'rt', encoding='utf-8', errors='replace'):
            m = re.match(r'\[(\d\d):(\d\d):(\d\d)\] \[([^\]]*)\]: ?(.*)', ANSI.sub('', l.rstrip()))
            if not m: continue
            t = dt.datetime(d.year, d.month, d.day, int(m[1]), int(m[2]), int(m[3]))
            if prev and prev - t > dt.timedelta(hours=6): d += dt.timedelta(days=1); t += dt.timedelta(days=1)
            prev = t; yield t + dt.timedelta(hours=2), m[5]
DEATH = re.compile(r'^(was (slain|shot|blown|smashed|obliterated|killed|impaled|speared|doomed|burned)|fell|tried to swim|burned to|drowned|hit the ground|suffocated|went up|discovered|experienced|starved|вышел из игры во время)')
CAUSE = [('fell from a high|hit the ground|doomed to fall|fell off', 'fall'), ('lava|floor was', 'lava'), ('drowned', 'water'), ('sonically', 'boom'), ('blown up', 'boom2'), ('kinetic', 'kinetic'),
         ('starved', 'hunger'), ('out of the world', 'void'), ('suffocated', 'wall'), ('burned|went up', 'fire'), ('stalagmite', 'spike')]
seen, deaths, duel, egg, cmds, raid, cause, abyssKills = {}, [], collections.Counter(), [], collections.defaultdict(collections.Counter), collections.Counter(), collections.defaultdict(collections.Counter), 0
for t, b in lines():
    m = re.match(r'(\w+) issued server command: /(\S+)', b)
    if m: cmds[m[2].lower()][m[1]] += 1; continue
    b = b.removeprefix('System chat: ')
    if b.startswith('[MoggersZones] Dragon egg'):
        w = re.search(r'player=(\w+)', b) or re.search(r'left by (\w+)', b)
        if w: egg.append((t, w[1]))
        elif 'x=' in b and 'world=NORMAL' in b and (x := re.search(r'x=(-?\d+).*z=(-?\d+)', b)): egg.append((t, None, math.hypot(int(x[1]), int(x[2]))))
        continue
    if 'Station raid: Core' in b: raid['won' if 'saved' in b else 'lost'] += 1; continue
    if re.match(r"Named entity \w+\['[^']*([Сс]калк|Sculk|Слепой|шахты|кузни)", b): abyssKills += 1; continue
    w = b.split(' ', 1)
    if len(w) == 2 and w[0] in P and DEATH.match(w[1]):
        k = (w[0], w[1])                      # the log prints a death twice: from the game and as a chat line
        if k in seen and (t - seen[k]).total_seconds() < 3: continue
        seen[k] = t; deaths.append((t, w[0], w[1]))
        for r, c in CAUSE:
            if re.search(r, w[1]): cause[w[0]][c] += 1; break
        m = re.search(r'(?:slain|smashed|shot|blown up|speared) by (\w+)', w[1])
        if m and m[1] in P and m[1] != w[0]: duel[m[1], w[0]] += 1
iso = lambda t: t.strftime('%Y-%m-%dT%H:%M')
deaths.sort(key=lambda d: d[0])
pairs = {}
for (a, b), n in duel.items(): pairs.setdefault(tuple(sorted((a, b))), collections.Counter())[a] += n
S['duels'] = sorted(([a, c[a], b, c[b]] for (a, b), c in pairs.items()), key=lambda r: -(r[1] + r[3]))[:4]
holders = []
for e in egg:
    if e[1] and e[1] in P and e[1] not in holders: holders.append(e[1])
hands, prev = 0, None
for e in egg:
    if e[1] and e[1] != prev: hands += prev is not None; prev = e[1]
S['egg'] = {'holders': holders, 'hands': hands, 'far': round(max((e[2] for e in egg if not e[1]), default=0) / 1000), 'said': sum(1 for e in egg)}
S['deathDay'] = list(collections.Counter(d[0].date().isoformat() for d in deaths).most_common(1)[0])
def streak(l):
    best = (0, None)
    for i, t in enumerate(l):
        n = sum(1 for x in l[i:] if (x - t).total_seconds() <= 600)
        if n > best[0]: best = (n, t)
    return best
own = collections.defaultdict(list)
for t, w, _ in deaths: own[w].append(t)
w = max(own, key=lambda n: streak(own[n])[0]); n, t = streak(own[w]); S['deathRun'] = [w, n, iso(t)]
S['abyss'] = {'kills': abyssKills, 'won': raid['won'], 'lost': raid['lost']}
S['firstDeath'] = [deaths[0][1], iso(deaths[0][0])]
S['causes'] = dict(sum((c for c in cause.values()), collections.Counter()))

# ---- the server's own plugins
B = json.load(open(book, encoding='utf-8')); B = B['sections'] if isinstance(B, dict) else B
title = {}
for s in B:
    if s['id'] in ('artifacts', 'echoes'):
        for b in s['blocks']:
            for i in b.get('items') or []:
                if isinstance(i, dict): title[i['id']] = i['title']
db = lambda f: sqlite3.connect(path('pl', f))
got = collections.defaultdict(collections.Counter); trims, books, cages = collections.Counter(), collections.Counter(), collections.Counter()
for u, r, n in db('MoggersPlatform_reward-receipts.db').execute("select recipient, reward, sum(amount) from rewards where status='DELIVERED' group by 1, 2"):
    if uuids.get(u) not in P: continue       # test accounts
    kind, k = r.split(':'); k = k.split('/')[0]; {'artifacts': trims, 'echoes': books, 'spawners': cages}[kind][k] += n
    got[uuids[u]][kind, k] += n
S['trims'] = [sum(trims.values()), [[k, title.get(k, k), n] for k, n in trims.most_common()]]
S['books'] = [sum(books.values()), [[k, title.get(k, k), n] for k, n in books.most_common()]]
S['cages'] = sum(cages.values())
ml = {(a, k): v for a, k, v in db('MLang_state.db').execute('select namespace, key, value from mlang_state')}
S['chess'] = int(ml.get(('chess', 'nextGame'), '1')) - 1; S['santa'] = len(json.loads(ml.get(('secret_santa', 'participants'), '{}')))
S['passports'] = db('MoggersPassport_passports.db').execute("select count(*) from documents where status='ACTIVE'").fetchone()[0]
done = [(uuids.get(u), a, t) for u, a, t in db('achievements.db').execute("select player, achievement, completed_at from progress where completed_at > 0") if uuids.get(u) in P]
S['ach'] = [len(done), len({a for _, a, _ in done})]; c = collections.Counter(n for n, _, _ in done); S['achTop'] = list(c.most_common(1)[0])
has = lambda a: [n for t, n in sorted((t, n) for n, k, t in done if k == a)]
S['abyss'] |= {'entered': len(has('moggersabyss:enter')), 'first': has('moggersabyss:enter')[0], 'heroes': has('moggersabyss:raid_victory')}
S['beer'] = len(has('moggersalcohol:first_sip')); S['sets'] = len(has('moggersartifacts:full_set'))
for n, p in P.items():
    p['ach'] = c[n]
    p['trims'] = [sum(v for (a, _), v in got[n].items() if a == 'artifacts'), len({k for a, k in got[n] if a == 'artifacts'})]
    p['books'] = [sum(v for (a, _), v in got[n].items() if a == 'echoes'), len({k for a, k in got[n] if a == 'echoes'})]
    best = sorted(((v, k) for (a, k), v in got[n].items() if a == 'artifacts'), reverse=True)[:5]; p['trimTop'] = [[k, title.get(k, k), v] for v, k in best]
    p['egg'] = n in holders
    r = sorted(((c[a] + c[b], a, b, c) for (a, b), c in pairs.items() if n in (a, b)), key=lambda x: -x[0])
    if r: _, a, b, c = r[0]; o = b if a == n else a; p['rival'] = [o, c[n], c[o]]
    p['deathRun'] = streak(own[n])[0] if own[n] else 0; p['causes'] = dict(cause[n])

# ---- small habits from the game's own statistics
blocks = {k.split('.')[2] for k in L if k.startswith('block.minecraft.') and k.count('.') == 2} - {'carrots', 'potatoes', 'wheat', 'water', 'lava', 'fire', 'air'}
FOOD = set('apple baked_potato beef beetroot beetroot_soup bread carrot chicken chorus_fruit cod cooked_beef cooked_chicken cooked_cod cooked_mutton cooked_porkchop cooked_rabbit cooked_salmon cookie dried_kelp enchanted_golden_apple glow_berries golden_apple golden_carrot honey_bottle melon_slice mushroom_stew mutton poisonous_potato porkchop potato pufferfish pumpkin_pie rabbit rabbit_stew rotten_flesh salmon spider_eye suspicious_stew sweet_berries tropical_fish'.split()) - {'carrot', 'potato'}
RARE = ['wither', 'elder_guardian', 'sniffer', 'happy_ghast', 'wandering_trader', 'zombie_horse', 'skeleton_horse', 'nautilus', 'zombie_nautilus', 'polar_bear', 'frog', 'cat', 'fox', 'bee', 'endermite', 'strider']
total = collections.Counter(); T = collections.Counter(); dust = collections.Counter(); eaten = collections.Counter(); names = set()
for f in glob.glob(path('stats', '*.json')):
    n = uuids.get(os.path.basename(f)[:-5]); s = {c.split(':')[1]: {k.split(':')[1]: v for k, v in d.items()} for c, d in json.load(open(f, encoding='utf-8'))['stats'].items()}
    c = s.get('custom', {}); T.update(c)
    put = collections.Counter({k: v for k, v in s.get('used', {}).items() if k in blocks and k not in FOOD and k not in ('wheat_seeds',)}); total.update(put)
    food = collections.Counter({k: v for k, v in s.get('used', {}).items() if k in FOOD}); eaten.update(food); dust.update(s.get('broken', {}))
    if n not in P: continue
    p = P[n]; p['placed'] = sum(put.values()); p['topPlaced'] = put.most_common(3); names.update(k for k, _ in p['topPlaced'])
    p['odd'] = {k: v for k, v in {
        'bell': c.get('bell_ring', 0), 'cake': c.get('eat_cake_slice', 0), 'sneak': round(c.get('sneak_time', 0) / 72000, 1), 'climb': round(c.get('climb_one_cm', 0) / 100), 'fall': round(c.get('fall_one_cm', 0) / 100000, 1),
        'hurt': round(c.get('damage_taken', 0) / 20), 'dealt': round(c.get('damage_dealt', 0) / 20), 'shield': round(c.get('damage_blocked_by_shield', 0) / 20), 'records': c.get('play_record', 0), 'notes': c.get('tune_noteblock', 0) + c.get('play_noteblock', 0),
        'broken': sum(s.get('broken', {}).values()), 'crawl': cmds['crawl'][n], 'sit': cmds['sit'][n], 'horse': round(c.get('horse_one_cm', 0) / 100000, 1), 'boat': round(c.get('boat_one_cm', 0) / 100000, 1), 'ghast': round(c.get('happy_ghast_one_cm', 0) / 100000, 1),
        'cart': round(c.get('minecart_one_cm', 0) / 100000, 1), 'swim': round((c.get('swim_one_cm', 0) + c.get('walk_under_water_one_cm', 0)) / 100000, 1), 'traps': c.get('trigger_trapped_chest', 0), 'furnace': c.get('interact_with_furnace', 0), 'anvil': c.get('interact_with_anvil', 0),
        'drop': c.get('drop', 0), 'alive': round(c.get('time_since_death', 0) / 72000, 1), 'lecterns': s.get('used', {}).get('lectern', 0), 'wind': s.get('used', {}).get('wind_charge', 0), 'villagers': s.get('killed', {}).get('villager', 0), 'flowers': c.get('pot_flower', 0),
    }.items() if v}
    if food: p['food'] = [*food.most_common(1)[0]]; names.add(p['food'][0])
    rare = [(k, s['killed'][k]) for k in RARE if s.get('killed', {}).get(k)]; p['rare'] = rare[:2]
    for k, _ in rare: D['names']['mob'][k] = L.get(f'entity.minecraft.{k}', k)
S['placed'] = sum(total.values()); S['topPlaced'] = total.most_common(5); names.update(k for k, _ in S['topPlaced'])
S['odd'] = {'bell': T['bell_ring'], 'cake': T['eat_cake_slice'], 'sneak': round(T['sneak_time'] / 72000), 'records': T['play_record'], 'lecterns': total['lectern'], 'broken': sum(dust.values()), 'hearts': round(T['damage_taken'] / 20), 'dealt': round(T['damage_dealt'] / 20),
            'carrots': 0, 'shield': round(T['damage_blocked_by_shield'] / 20), 'crawl': sum(cmds['crawl'].values()), 'sit': sum(cmds['sit'].values()), 'ghast': round(T['happy_ghast_one_cm'] / 100000), 'sticks': 0, 'food': eaten.most_common(1)[0]}
names.add(S['odd']['food'][0]); S['odd'].pop('carrots'); S['odd'].pop('sticks')
for k in names: D['names']['block'][k] = ru(k)

# ---- textures: mobs, things in the hands, templates and the blocks players place
def save(z, name):
    if z not in files: return False
    os.makedirs(os.path.dirname(os.path.join(out, 'tex', name)), exist_ok=True); open(os.path.join(out, 'tex', name), 'wb').write(Z.read(z)); return True
E = 'assets/minecraft/textures/'
for a, b in {'warden/warden': 'warden', 'warden/warden_bioluminescent_layer': 'warden_glow', 'warden/warden_heart': 'warden_heart', 'ghast/ghast': 'ghast', 'ghast/ghast_shooting': 'ghast_shooting', 'ghast/happy_ghast': 'happy_ghast', 'enderdragon/dragon': 'dragon', 'enderdragon/dragon_eyes': 'dragon_eyes',
             'creeper/creeper': 'creeper', 'zombie/zombie': 'zombie', 'skeleton/skeleton': 'skeleton', 'spider/spider': 'spider', 'silverfish/silverfish': 'silverfish', 'blaze/blaze': 'blaze', 'slime/slime': 'slime', 'horse/horse_skeleton': 'skeleton_horse', 'bell/bell_body': 'bell', 'bat/bat': 'bat',
             'illager/vindicator': 'vindicator', 'illager/pillager': 'pillager', 'enderman/enderman': 'enderman', 'zombie/husk': 'husk', 'zombie/drowned': 'drowned', 'skeleton/stray': 'stray', 'skeleton/bogged': 'bogged', 'skeleton/wither_skeleton': 'wither_skeleton', 'slime/magmacube': 'magma_cube',
             'piglin/piglin': 'piglin', 'piglin/zombified_piglin': 'zombified_piglin', 'pig/pig_temperate': 'pig', 'pig/temperate_pig': 'pig', 'sheep/sheep': 'sheep', 'chicken/temperate_chicken': 'chicken', 'chicken/chicken_temperate': 'chicken', 'cow/temperate_cow': 'cow', 'cow/cow_temperate': 'cow', 'fish/salmon': 'salmon', 'illager/vex': 'vex', 'parrot/parrot_red_blue': 'parrot', 'equipment/wings/elytra': 'elytra'}.items(): save(f'{E}entity/{a}.png', f'mob/{b}.png')
for i in ['netherite_pickaxe', 'netherite_sword', 'netherite_axe', 'enchanted_book', 'firework_rocket', 'cake', 'clock_00', 'totem_of_undying', 'compass_16', 'diamond', 'netherite_ingot'] + [f'{k}_armor_trim_smithing_template' for k in trims]: save(f'{E}item/{i}.png', f'item/{i}.png')
alias = {'grass_block': 'grass_block_side', 'smooth_stone': 'smooth_stone', 'glass': 'glass'}
for k in {k for p in P.values() for k, _ in p.get('topPlaced', [])[:3]} | {k for k, _ in S['topPlaced']}:
    if k in D['tex']: continue
    base = re.sub(r'_(slab|stairs|wall|fence|fence_gate|button|pressure_plate|carpet)$', '', k)
    for n in (alias.get(k, k), k + '_side', k + '_top', k + '_front', base, base + '_planks', base + 's', k.replace('_wood', '_log'), k.replace('waxed_', '')):
        if f'{E}block/{n}.png' in files: save(f'{E}block/{n}.png', n + '.png'); D['tex'][k] = n; break
bad = [n for n, l in own.items() if len(l) > P[n]['deaths']]; print('more deaths in the log than in statistics:', bad)
json.dump(D, open(os.path.join(out, 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({k: S[k] for k in ['duels', 'egg', 'deathDay', 'deathRun', 'abyss', 'firstDeath', 'causes', 'trims', 'books', 'cages', 'chess', 'santa', 'passports', 'ach', 'achTop', 'beer', 'sets', 'placed', 'topPlaced', 'odd']}, ensure_ascii=False))
