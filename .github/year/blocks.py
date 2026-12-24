"""Adds the game's own block models, hearts, armour and boss textures to year/. Usage: blocks.py <client.jar> <year dir> [models.json made by Models.java]
A block becomes a list of parts, a part is a list of quads [x,y,z,u,v]*4 (one unit is a block, x and z are centred, y starts at 0);
its textures are packed into tex/model/<name>.png with a wrapped border round each tile, so that mipmaps do not mix them."""
import io, json, os, sys, zipfile
from PIL import Image
jar, out = sys.argv[1:3]; z = zipfile.ZipFile(jar); T = 'assets/minecraft/textures/'
def png(n):
    im = Image.open(io.BytesIO(z.read(f'{T}{n}.png'))).convert('RGBA'); return im.crop((0, 0, im.width, im.width)) if im.height > im.width and n.startswith('block/') else im
def tint(im, c): return Image.merge('RGBA', [*(ch.point(lambda v, k=k: v * k // 255) for ch, k in zip(im.split()[:3], c)), im.split()[3]])
def grass():
    c = (0x91, 0xbd, 0x59); side = png('block/grass_block_side'); side.alpha_composite(tint(png('block/grass_block_side_overlay'), c)); return {'top': tint(png('block/grass_block_top'), c), 'side': side, 'bottom': png('block/dirt')}
def cube(t):
    f = lambda n: {'uv': [0, 0, 16, 16], 'texture': '#' + n}
    return [{'from': [0, 0, 0], 'to': [16, 16, 16], 'faces': {'up': f('top'), 'down': f('bottom'), **{k: f('side') for k in ('north', 'south', 'west', 'east')}}}], t
def pillar(side, top): return cube({'top': png('block/' + top), 'side': png('block/' + side), 'bottom': png('block/' + top)})
def model(n):
    tex, el = {}, None; k = 'block/' + n
    while k:
        m = json.loads(z.read(f"assets/minecraft/models/{k.replace('minecraft:', '')}.json")); tex = {**m.get('textures', {}), **tex}; el = el or m.get('elements'); k = m.get('parent')
    look = lambda v: look(tex[v[1:]]) if v.startswith('#') else v
    used = sorted({f['texture'] for e in el for f in e['faces'].values()}); return el, {u[1:]: png(look(u).replace('minecraft:', '')) for u in used}
def corners(k, a, b):
    (x, y, w), (X, Y, Z) = a, b
    return {'north': [(X, Y, w), (X, y, w), (x, y, w), (x, Y, w)], 'south': [(x, Y, Z), (x, y, Z), (X, y, Z), (X, Y, Z)], 'west': [(x, Y, w), (x, y, w), (x, y, Z), (x, Y, Z)],
            'east': [(X, Y, Z), (X, y, Z), (X, y, w), (X, Y, w)], 'up': [(x, Y, w), (x, Y, Z), (X, Y, Z), (X, Y, w)], 'down': [(x, y, Z), (x, y, w), (X, y, w), (X, y, Z)]}[k]
B = {'grass': cube(grass()), 'debris': pillar('ancient_debris_side', 'ancient_debris_top'), 'basalt': pillar('basalt_side', 'basalt_top'), 'log': pillar('dark_oak_log', 'dark_oak_log_top'), 'pillar': pillar('purpur_pillar_side', 'purpur_pillar_top'),
     **{n: model(m) for n, m in {'dragon_egg': 'dragon_egg', 'sniffer_egg': 'sniffer_egg_not_cracked', 'beacon': 'beacon', 'enchanting_table': 'enchanting_table', 'end_rod': 'end_rod'}.items()}}
os.makedirs(out + '/tex/model', exist_ok=True); R = {}
for n, (el, tex) in B.items():
    names = list(tex); w = 1
    while w < len(names): w *= 2
    at = Image.new('RGBA', (32 * w, 32))
    for i, k in enumerate(names):
        for dx in (-8, 8, 24):
            for dy in (-8, 8, 24): at.paste(tex[k].crop((max(0, -dx), max(0, -dy), min(16, 32 - dx), min(16, 32 - dy))), (i * 32 + max(0, dx), max(0, dy)))
    at.save(f'{out}/tex/model/{n}.png'); parts = []
    for e in el:
        q = []
        for k, f in e['faces'].items():
            u0, v0, u1, v1 = f['uv']; i = names.index(f['texture'][1:]); uv = [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]; r = f.get('rotation', 0) // 90; uv = uv[r:] + uv[:r]
            q.append([round(v, 5) for (x, y, c), (u, v_) in zip(corners(k, e['from'], e['to']), uv) for v in (x / 16 - .5, y / 16, c / 16 - .5, (i * 32 + 8 + u) / (32 * w), (8 + v_) / 32)])
        parts.append(q)
    R[n] = parts
json.dump(R, open(out + '/blocks.json', 'w'), separators=(',', ':'))
def copy(src, dst): os.makedirs(os.path.dirname(f'{out}/tex/{dst}'), exist_ok=True); open(f'{out}/tex/{dst}.png', 'wb').write(z.read(f'{T}{src}.png'))
for h in ('container', 'full', 'half'): copy('gui/sprites/hud/heart/' + h, 'item/heart_' + h)
for i in ('fire_charge',):
    if f'{T}item/{i}.png' in z.namelist(): copy('item/' + i, 'item/' + i)
for s, d in {'entity/wither/wither': 'wither', 'entity/end_crystal/end_crystal': 'end_crystal', 'entity/shulker/shulker': 'shulker', 'entity/equipment/humanoid/diamond': 'diamond_armor', 'entity/equipment/humanoid_leggings/diamond': 'diamond_legs', 'entity/beacon/beacon_beam': 'beacon_beam'}.items(): copy(s, 'mob/' + d)
for b in ('iron_block', 'nether_portal'): copy('block/' + b, b)
if len(sys.argv) > 3:
    p = out + '/models.json'; m = json.load(open(p)); m.update(json.load(open(sys.argv[3]))); json.dump(m, open(p, 'w'), separators=(',', ':')); print(sorted(m))
print({k: (len(v), sum(map(len, v))) for k, v in R.items()})
