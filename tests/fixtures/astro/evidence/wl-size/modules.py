# modules.py <attr-base.json> <attr-head.json> (attribute.mjs's outputs): per source module, its bytes over every chunk in each
# build and the change; then where the modules W-L's plan names live. Evidence of W-L's D-38 table; no test reads it.
import json,re,sys
A=json.load(open(sys.argv[1])); B=json.load(open(sys.argv[2]))
strip=lambda c: re.sub(r'-[A-Za-z0-9_-]{8}(\.js)$',r'-*\1',c)
def by_module(X):
    m={}
    for c,v in X.items():
        for s,b in v['sources'].items(): m.setdefault(s,{})[strip(c)]=m.setdefault(s,{}).get(strip(c),0)+b
    return m
ma,mb=by_module(A),by_module(B)
tot=lambda d: sum(d.values()) if d else 0
rows=sorted(((tot(mb.get(s))-tot(ma.get(s)),s) for s in set(ma)|set(mb)),key=lambda r:-abs(r[0]))
print('== source modules by change of their bytes over every chunk (head - base), |change| >= 300 B')
for d,s in rows:
    if abs(d)<300: continue
    wa=ma.get(s,{}); wb=mb.get(s,{})
    print(f"{d:+8d}  {s:58s} base {tot(wa):7d} in {','.join(sorted(wa)) or '-'} | head {tot(wb):7d} in {','.join(sorted(wb)) or '-'}"[:330])
print('sum of all module changes', sum(d for d,_ in rows), 'B; new modules', sum(1 for s in mb if s not in ma), '; gone', sum(1 for s in ma if s not in mb))
print()
print('== where the modules the plan names live')
for name in ['src/physics/flight-data.ts','src/data/solar-daily.json','public/data/space-weather.json','src/orbit/solar-series.ts','src/orbit/eop-table.ts','public/data/earth-orientation.json','src/orbit/solar-activity.ts','src/physics/flight-earth.ts','src/astro/base/msis','src/astro/base/gravity']:
    for tag,m in [('base',ma),('head',mb)]:
        hits={s:v for s,v in m.items() if name in s}
        print(f"  {name:38s} {tag}: "+('; '.join(f"{s.split('/')[-1]} {tot(v)} B in {','.join(sorted(v))}" for s,v in sorted(hits.items())) or 'not in any chunk')[:400])
