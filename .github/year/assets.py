"""Adds block textures, default skins and Russian names to year/. Usage: assets.py <client.jar> <ru_ru.json> <year dir> <input dir>"""
import json, os, sys, uuid, zipfile
jar, lang, out, src = sys.argv[1:5]
z = zipfile.ZipFile(jar); L = json.load(open(lang, encoding='utf-8')); D = json.load(open(os.path.join(out, 'data.json'), encoding='utf-8'))
files = set(z.namelist()); os.makedirs(os.path.join(out, 'tex'), exist_ok=True)
SCENE = ['netherrack', 'deepslate', 'deepslate_top', 'stone', 'basalt_side', 'blackstone', 'sculk', 'dirt', 'grass_block_side', 'tuff', 'andesite', 'diorite', 'granite', 'end_stone',
         'obsidian', 'magma', 'gold_block', 'diamond_block', 'ancient_debris_side', 'nether_quartz_ore', 'nether_gold_ore', 'deepslate_diamond_ore', 'deepslate_gold_ore', 'deepslate_redstone_ore',
         'deepslate_lapis_ore', 'deepslate_emerald_ore', 'diamond_ore', 'gold_ore', 'iron_ore', 'copper_ore', 'coal_ore', 'emerald_ore', 'glowstone', 'soul_sand', 'purpur_block', 'crying_obsidian', 'sculk_catalyst_top', 'bedrock', 'shroomlight', 'polished_blackstone_bricks']
def tex(block):
    alias = {'grass_block': 'grass_block_side', 'basalt': 'basalt_side', 'ancient_debris': 'ancient_debris_side', 'magma_block': 'magma', 'polished_basalt': 'polished_basalt_side', 'stone_slab': 'stone'}
    for n in (alias.get(block, block), block + '_side', block + '_top', block + '_front'):
        if f'assets/minecraft/textures/block/{n}.png' in files: return n
    return None
need = set(SCENE); marks = {}
for k in {k for p in D['players'] for k, _ in p['topMined'][:3]} | {k for k, _ in D['server']['topMined']}:
    t = tex(k)
    if t: marks[k] = t; need.add(t)
for n in need:
    p = f'assets/minecraft/textures/block/{n}.png'
    if p in files: open(os.path.join(out, 'tex', n + '.png'), 'wb').write(z.read(p))
    else: print('no texture', n)
def ru(kind, k): return next((L[f'{t}.minecraft.{k}'] for t in kind if f'{t}.minecraft.{k}' in L), k)
B, E = {}, {}
for p in D['players'] + [D['server']]:
    for k, _ in p['topMined'] + p['topCrafted']: B[k] = ru(('block', 'item'), k)
    for k, _ in p['topKilled'] + p.get('nemesis', []) + p.get('killers', []): E[k] = ru(('entity',), k)
A = {a: L.get('advancements.' + a.replace('/', '.') + '.title', a) for p in D['players'] for a in p['firsts']}
A.update({a: L.get('advancements.' + a.replace('/', '.') + '.title', a) for a, _, _ in D['server']['firsts']})
D['names'] = {'block': B, 'mob': E, 'adv': A}; D['tex'] = marks
DEF = ['alex', 'ari', 'efe', 'kai', 'makena', 'noor', 'steve', 'sunny', 'zuri']
ids = {u['name']: u['uuid'] for u in json.load(open(os.path.join(src, 'usercache.json'), encoding='utf-8'))}
for p in D['players']:
    if p['skin']: p['skinFile'] = p['name']; continue
    v = uuid.UUID(ids[p['name']]).int; x = (v >> 64) ^ (v & (1 << 64) - 1); h = ((x >> 32) ^ x) & 0xffffffff   # java.util.UUID.hashCode
    h = h - (1 << 32) if h >> 31 else h; i = h % 18; n = DEF[i % 9]; kind = 'slim' if i < 9 else 'wide'
    p['slim'] = kind == 'slim'; p['skinFile'] = f'_{kind}_{n}'
    open(os.path.join(out, 'skins', p['skinFile'] + '.png'), 'wb').write(z.read(f'assets/minecraft/textures/entity/player/{kind}/{n}.png'))
json.dump(D, open(os.path.join(out, 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(need), 'textures', sorted(B.items()), E, A)
