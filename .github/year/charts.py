"""Adds the charts to year/data.json: online through the season, the week by hours, who plays with whom and who fights whom.

Usage: python -X utf8 charts.py <year dir> <input dir>   (after build.py and extra.py; needs only logs*/ of the input)
Only counts and names of players leave: no IP addresses, no chat text, no coordinates.
"""
import collections, datetime as dt, glob, gzip, itertools, json, os, re, sys
out, src = sys.argv[1:3]
D = json.load(open(os.path.join(out, 'data.json'), encoding='utf-8')); S = D['server']; P = {p['name'] for p in D['players']}
SHIFT = dt.timedelta(hours=2)          # the server writes +03, the recap shows Astana, +05
STEP = 30                              # minutes in one point of the online line
A, Z = dt.datetime.fromisoformat(D['from']), dt.datetime.fromisoformat(D['to']) + dt.timedelta(days=1)

ANSI = re.compile(r'\x1b\[[0-9;]*m|§.')
key = lambda f: (lambda m: (m[1], int(m[2])) if m else ('9999', 0))(re.search(r'(\d{4}-\d\d-\d\d)-(\d+)\.log', f))
def lines():
    fs = sorted([f for f in glob.glob(os.path.join(src, 'logs*', '*')) if key(f)[0] != '9999' or f.endswith('latest.log')], key=key); last = key(fs[-2])[0]
    for f in fs:
        d, prev = dt.date.fromisoformat(key(f)[0] if key(f)[0] != '9999' else last), None
        for l in (gzip.open if f.endswith('gz') else open)(f, 'rt', encoding='utf-8', errors='replace'):
            m = re.match(r'\[(\d\d):(\d\d):(\d\d)\] \[[^\]]*\]: ?(.*)', ANSI.sub('', l.rstrip()))
            if not m: continue
            t = dt.datetime(d.year, d.month, d.day, int(m[1]), int(m[2]), int(m[3]))
            if prev and prev - t > dt.timedelta(hours=6): d += dt.timedelta(days=1); t += dt.timedelta(days=1)
            prev = t; yield t + SHIFT, m[4]

on, ses, seen, duel, t = {}, [], {}, collections.Counter(), None
for t, b in lines():
    if m := re.match(r'(\w+)\[/.*logged in with entity id', b): on.setdefault(m[1], t)
    elif (m := re.match(r'(\w+) lost connection', b)) and m[1] in on: ses.append((m[1], on.pop(m[1]), t))
    elif 'Stopping server' in b or 'Starting minecraft server' in b: ses += [(w, a, t) for w, a in on.items()]; on.clear()
    elif m := re.match(r'(?:System chat: )?(\w+) was (?:slain|smashed|shot|blown up|speared)[\w ]*? by (\w+)', b):
        k = (m[1], m[2])               # a death is printed twice: by the game and as a chat line
        if m[1] in P and m[2] in P and m[1] != m[2] and t >= A and not (k in seen and (t - seen[k]).total_seconds() < 3): duel[m[2], m[1]] += 1
        seen[k] = t
ses += [(w, a, t) for w, a in on.items()]
ses = [(w, max(a, A), min(b, Z)) for w, a, b in ses if w in P and a >= A + SHIFT and a < Z]   # like build.py: the season opened at midnight server time

points = [0] * int((Z - A).total_seconds() // 60 // STEP); heat = [[0.0] * 24 for _ in range(7)]; played = collections.Counter()
marks = sorted([(a, 1) for _, a, b in ses] + [(b, -1) for _, a, b in ses], key=lambda m: (m[0], m[1])); n = 0
for (a, d), (b, _) in itertools.pairwise(marks + [(Z, 0)]):
    n += d
    for i in range(int((a - A).total_seconds() // 60 // STEP), min(len(points), int((b - A).total_seconds() // 60 // STEP) + 1)): points[i] = max(points[i], n)
for _, a, b in ses:
    while a < b:
        e = min(b, a.replace(minute=0, second=0) + dt.timedelta(hours=1)); h = (e - a).total_seconds() / 3600; heat[a.weekday()][a.hour] += h; played[a.weekday()] += h; a = e
many = collections.Counter((A + dt.timedelta(days=i)).weekday() for i in range((Z - A).days))
pairs = collections.Counter(); ses.sort(key=lambda s: s[1])
for i, (p, a, b) in enumerate(ses):
    for q, c, e in itertools.islice(ses, i + 1, None):
        if c >= b: break
        if p != q: pairs[tuple(sorted((p, q)))] += (min(b, e) - c).total_seconds() / 3600
S['online'] = {'step': STEP, 'v': points}
S['heat'] = [[round(x / many[w], 2) for x in r] for w, r in enumerate(heat)]
visits = sum(d[1] for d in S['days'])
S['avg'] = {'hours': round(S['hours'] / len(S['days'])), 'players': round(visits / len(S['days'])), 'each': round(S['hours'] / visits, 1),
            'work': round(sum(played[w] for w in range(5)) / sum(many[w] for w in range(5))), 'rest': round((played[5] + played[6]) / (many[5] + many[6]))}
web = dict(pairs.most_common(46))      # the strongest ties, and for everybody else their own strongest one
for (a, b), h in pairs.most_common():
    if h >= 1 and any(not any(x in e for e in web) for x in (a, b)): web[a, b] = h
S['web'] = [[a, b, round(h, 1)] for (a, b), h in web.items()]
S['feud'] = [[a, b, n] for (a, b), n in duel.most_common()]
json.dump(D, open(os.path.join(out, 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('sessions', len(ses), 'peak', max(points), S['peak'], S['avg'], 'edges', len(S['web']), 'of', len({x for e in S['web'] for x in e[:2]}), 'players; pairs top', S['web'][:3], S['pairs'][:3])
print('feud', len(S['feud']), sum(e[2] for e in S['feud']), 'pvp by statistics', S['pvp'], S['feud'][:6], 'duels', S['duels'])
print('heat max', max((v, w, h) for w, r in enumerate(S['heat']) for h, v in enumerate(r)), 'min', min((v, w, h) for w, r in enumerate(S['heat']) for h, v in enumerate(r)))
