import numpy as np, math, sys
import engine
from engine import fit
from problems import *
truth=[7e6,0.3,25]
c0,_=circle([np.float64(v) for v in truth],DL)
c0=[float(v) for v in c0]
s1=[7.001e6,0.3001,0]; s2=[7.05e6,0.31,0]
def run(tag, sigma, noise, start, seed=11, **kw):
    rng=np.random.default_rng(seed); z=rng.standard_normal(91)
    y=[c+ (sigma*zz if noise else 0.0) for c,zz in zip(c0,z)]
    ref=mp_ref(circle,y,sigma,truth,digits=80)
    tr=[]
    res=fit(make_model(circle,y,sigma),start,trace=tr,**kw)
    m=measures(res,ref)
    print(f"{tag:14s} seed={seed} why={res['why']:9s} steps={res['steps']:3d} ev={res['evaluations']:3d} par={res['partials']:3d} cost={res['cost']:.6g} size={res['size']:.3g} cond={res['condition']:.4g} | "+' '.join(f"{k}={v:.2g}" for k,v in m.items()))
    return res,tr,ref
for seed in (11,12,13,14):
    run('(i)',10,True,s1,seed)
    if seed==11: run('(ii)',10,False,s1,seed)
    run('(iii)',10,True,s2,seed)
    r,tr,_=run('(iv)',1e-3,True,s1,seed)
    if seed==11: print('   ', [(t[0],'%.3g'%t[1],'%.1g'%t[4]) for t in tr])
    r,tr,_=run('(v)',1e-6,True,s1,seed)
    if seed==11: print('   ', [(t[0],'%.3g'%t[1],'%.1g'%t[4]) for t in tr])
print('sequential cost sum:')
engine.SEQ[0]=True
for seed in (11,12,13):
    run('(iv)',1e-3,True,s1,seed); run('(v)',1e-6,True,s1,seed)
