import numpy as np, math, sys, mpmath as mp
import engine
from engine import fit
from linear import *
from problems import measures
seedbase=int(sys.argv[1]) if len(sys.argv)>1 else 1000
agg={}
rows=[]
k=0
worst=dict(x=0,cost=0); ratio={}
counts={}
for n in (6,7,8):
    for m in (n,n+1,18,40):
        for cond in (1,1e3,1e6,1e8):
            k+=1
            A,b=make_linear(n,m,cond,seedbase+k)
            ref=lin_ref(A,b); kap=float(ref['cond'])
            calls=[]
            res=fit(lin_model(A,b,calls),[0.0]*n)
            ms=measures(res,ref)
            # F5 second half
            again=lin_model(A,b)(res['x'],False)['residuals']
            same=again==res['residuals']
            ms['cond_m']=ms.pop('cond'); rr=dict(n=n,m=m,cond=cond,kap=kap,why=res['why'],steps=res['steps'],ev=res['evaluations'],par=res['partials'],same=same,calls=''.join('W' if c else 'o' for c in calls),**ms)
            rows.append(rr)
for r in rows:
    print("n=%d m=%2d asked=%-6g kappa=%-9.4g ratio=%.3f %s steps=%d ev=%d par=%d %s x=%.2g sig=%.2g(%.2g k) cov=%.2g(%.2g k) cond=%.2g(%.2g k) cost=%.2g same=%s"%(r['n'],r['m'],r['cond'],r['kap'],r['kap']/r['cond'],r['why'],r['steps'],r['ev'],r['par'],r['calls'],r['x'],r['sigma'],r['sigma']/r['kap'],r['cov'],r['cov']/r['kap'],r['cond'] if False else r['cond'],0,r['cost'],r['same']) if False else
          "n=%d m=%2d asked=%-6g kappa=%-9.4g ratio=%.3f %s steps=%d ev=%d par=%d %-7s x=%.2g sig=%.2g cov=%.2g condm=%.2g cost=%.2g same=%s"%(r['n'],r['m'],r['cond'],r['kap'],r['kap']/r['cond'],r['why'],r['steps'],r['ev'],r['par'],r['calls'],r['x'],r['sigma'],r['cov'],measures.__defaults__ and 0 or r.get('cond_m',float('nan')),r['cost'],r['same']))
