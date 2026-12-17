import numpy as np, math, sys
from engine import fit
from problems import *
np.set_printoptions(precision=6, linewidth=200)
def show(name, res, ref=None, extra=''):
    s=f"{name:28s} why={res['why']:9s} steps={res['steps']:3d} ev={res['evaluations']:3d} par={res['partials']:3d} cost={res['cost']:.6g} size={res['size']:.3g} cond={res['condition']:.3g}"
    if ref is not None:
        m=measures(res,ref); s+=' | '+' '.join(f"{k}={v:.2g}" for k,v in m.items())
    print(s, extra); sys.stdout.flush()

# Rosenbrock
res=fit(make_model(rosen,[0,1]),[-1.2,1],steps=120); ref=mp_ref(rosen,[0,1],1,[1,1]); show('Rosenbrock s120',res,ref, str(res['x']))
res=fit(make_model(rosen,[0,1]),[-1.2,1]); show('Rosenbrock default',res,ref)
# Powell
res=fit(make_model(powell,[0]*4),[3,-1,0,1]); show('Powell singular',res,None,str(res['x'])+' finite='+str(all(math.isfinite(v) for v in res['covariance']+res['sigmas']+res['x'])))
tr=[]; fit(make_model(powell,[0]*4),[3,-1,0,1],trace=tr); print('  powell cond by step',[f"{t[3]:.3g}" for t in tr])
# Bard
bref=mp_ref(bard,BARD_Y,1,[0.08241056,1.133036,2.343695])
print('  Bard least cost', mp.nstr(bref['cost'],10), 'cond', mp.nstr(bref['cond'],6), 'grad', mp.nstr(bref['grad'],3))
tr=[]; res=fit(make_model(bard,BARD_Y),[1,1,1],trace=tr); show('Bard (1,1,1)',res,bref)
print('  trace', [(t[0],f"{t[1]:.3g}",f"{t[4]:.1g}") for t in tr])
res0=res
for tol in (1e-2,1e-4):
    res=fit(make_model(bard,BARD_Y),[1,1,1],tolerance=tol); show(f'Bard tol {tol}',res,bref)
for st in (1,3):
    res=fit(make_model(bard,BARD_Y),[1,1,1],steps=st); show(f'Bard steps {st}',res,bref)
calls=[]
def cb(at):
    calls.append(at); return False if len(calls)==3 else None
res=fit(make_model(bard,BARD_Y),[1,1,1],onStep=cb); show('Bard onStep stop@3',res,None,'calls='+str([(c['step'],c['damping']) for c in calls])+' covfinite='+str(all(math.isfinite(v) for v in res['covariance'])))
calls=[]
res=fit(make_model(bard,BARD_Y),[1,1,1],onStep=lambda at: calls.append(at)); print('  onStep steps',[c['step'] for c in calls],'dampings',[c['damping'] for c in calls],'last size==result',calls[-1]['size']==res['size'])
tr=[]
for hyp in (False,True):
    res=fit(make_model(bard,BARD_Y),[10,10,10],trace=tr,hyp=hyp); show(f'Bard (10,10,10) hyp={hyp}',res,None,str(res['x'])+' sig='+str(res['sigmas'])+' cov0='+str(res['covariance'][:4]))
res=fit(make_model(bard,BARD_Y),[10,10,10],steps=120); show('Bard (10,10,10) s120',res,None,str(res['x']))
# KO
kref=mp_ref(ko,KO_Y,1,[0.1928065,0.1912928,0.1230585,0.1360672]); print('  KO least cost',mp.nstr(kref['cost'],10))
res=fit(make_model(ko,KO_Y),[0.25,0.39,0.415,0.39],steps=120); show('Kowalik-Osborne s120',res,kref)
res=fit(make_model(ko,KO_Y),[0.25,0.39,0.415,0.39]); show('Kowalik-Osborne default',res,kref)
# helical
href=mp_ref(helical,[0,0,0],1,[1,0,0])
nulls=[0]
def hm(x,want):
    o=make_model(helical,[0,0,0])(x,want)
    if o is None: nulls[0]+=1
    return o
res=fit(hm,[-1,0,0],steps=120); show('Helical valley s120',res,href,str(res['x'])+f' nulls={nulls[0]}')
res=fit(hm,[-1,0,0]); show('Helical valley default',res,href)
# Osborne 1
oref=mp_ref(osborne,OS_Y,1,[0.3754101,1.935847,-1.464687,0.01286753,0.02212270]); print('  Osborne least cost',mp.nstr(oref['cost'],10))
res=fit(make_model(osborne,OS_Y),[0.5,1.5,-1,0.01,0.02],steps=120); show('Osborne 1 s120',res,oref)
# Meyer
m0=make_model(meyer,MEYER_Y)([0.02,4000,250],False); c0=sum(v*v for v in m0['residuals'])
res=fit(make_model(meyer,MEYER_Y),[0.02,4000,250]); show('Meyer',res,None,f'start cost={c0:.4g} finite='+str(all(math.isfinite(v) for v in res['covariance']+res['sigmas']+res['x'])))
res=fit(make_model(meyer,MEYER_Y),[0.02,4000,250],steps=300); show('Meyer s300',res)
# Brown
brref=mp_ref(brown,[1e6,2e-6,2],1,[1e6,2e-6])
res=fit(make_model(brown,[1e6,2e-6,2]),[1,1],steps=120); show('Brown s120',res,brref,str(res['x']))
res=fit(make_model(brown,[1e6,2e-6,2]),[1,1]); show('Brown default',res,brref)
