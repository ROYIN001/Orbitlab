"""W-L 4e: which chunk holds which module, from a build with source maps (npx vite build --sourcemap --outDir dist-map).
python3 map_modules.py <dist-map/assets> [regex of module paths]"""
import json, os, re, sys
d = sys.argv[1]; pat = re.compile(sys.argv[2] if len(sys.argv) > 2 else r'src/(astro/base/|physics/(simulation|orbital|gravity|geodesy|guidance|integrator|constants|mission|vehicle)\.ts|physics/sim/(forces|burns)\.ts)')
rows = []
for f in sorted(os.listdir(d)):
    if not f.endswith('.js.map'): continue
    m = json.load(open(os.path.join(d, f)))
    chunk = re.sub(r'-[A-Za-z0-9_-]{8}\.js\.map$', '-*.js', f)
    size = os.path.getsize(os.path.join(d, f[:-4]))
    for s in m.get('sources', []):
        s2 = s.split('src/', 1)[-1] if 'src/' in s else s
        if pat.search('src/' + s2): rows.append((s2, chunk, size))
for s2, chunk, size in sorted(rows): print(f'| src/{s2} | {chunk} | {size} |')
