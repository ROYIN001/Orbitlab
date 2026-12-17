import numpy as np, math, sys, mpmath as mp
import engine
from engine import fit
from linear import *
from problems import *
def P(tag,res,extra=''):
    print(f"{tag:34s} why={res['why']:9s} steps={res['steps']:3d} ev={res['evaluations']:3d} par={res['partials']:3d} cost={res['cost']:.12g} size={res['size']:.3g} cond={res['condition']:.4g}",extra)
for seed in (1010, 2010, 3010, 4010):
    print('--- seed',seed)
    A,b=make_linear(6,18,1e3,seed); ref=lin_ref(A,b)
    base=fit(lin_model(A,b),[0.0]*6); P('unchanged',base,'x=%.2g'%measures(base,ref)['x'])
    # F14
    for seq in (False,True):
        engine.SEQ[0]=seq
        Az=A.copy(); Az[:,3]=0; Ae=A.copy(); Ae[:,3]=A[:,2]
        A5=np.delete(A,3,axis=1); r5=lin_ref(A5,b)
        tr=[]
        rz=fit(lin_model(Az,b),[0.0]*6,trace=tr)
        P('F14 zero col seq=%s'%seq,rz,'x4=%r costrel=%.2g nan=%s'%(rz['x'][3],abs(rz['cost']/float(r5['cost'])-1),all(math.isnan(v) for v in rz['covariance']+rz['sigmas'])))
        if seed==1010: print('    dampings',['%.0e'%t[4] for t in tr])
        tr=[]
        re=fit(lin_model(Ae,b),[0.0]*6,trace=tr)
        P('F14 equal cols seq=%s'%seq,re,'x3,x4=%r,%r rel=%.2g costrel=%.2g nan=%s'%(re['x'][2],re['x'][3],abs(re['x'][2]-re['x'][3])/abs(re['x'][2]),abs(re['cost']/float(r5['cost'])-1),all(math.isnan(v) for v in re['covariance']+re['sigmas'])))
        if seed==1010: print('    dampings',['%.0e'%t[4] for t in tr])
    engine.SEQ[0]=False
    # F16
    tr=[]
    r2=fit(lin_model(A,b,null_at=2),[0.0]*6,trace=tr); P('F16 null at call 2',r2,'x=%.2g'%measures(r2,ref)['x']+' sizes '+str(['%.2g/%.0e'%(t[1],t[4]) for t in tr]))
    r3=fit(lin_model(A,b,null_at=3),[0.0]*6); P('F16 null at call 3',r3,'x==start %s residuals len %d cost %r'%(r3['x']==[0.0]*6,len(r3['residuals']),r3['cost']))
    # F19 linear
    for j in (0,3):
      for f in (1e-6,1e6,3.0):
        def wrap(x,want,f=f,j=j,base_m=lin_model(A,b)):
            xx=list(x); xx[j]=xx[j]/f
            o=base_m(xx,want)
            if o is not None and want:
                p=o['partials']
                for i in range(18): p[i*6+j]=p[i*6+j]/f
            return o
        r=fit(wrap,[0.0]*6)
        xb=list(r['x']); xb[j]/=f; sb=list(r['sigmas']); sb[j]/=f
        dx=max(abs(xb[i]-base['x'][i])/base['sigmas'][i] for i in range(6)); ds=max(abs(sb[i]/base['sigmas'][i]-1) for i in range(6))
        P(f'F19 linear par{j+1} x{f:g}',r,'dx=%.2g dsig=%.2g steps equal %s'%(dx,ds,r['steps']==base['steps']))
    # F20
    r=fit(lin_model(A,b,scale=0.5),[0.0]*6)
    P('F20 halved',r,'x equal %s sig doubled %s cost quarter %s'%(r['x']==base['x'],all(a==2*c for a,c in zip(r['sigmas'],base['sigmas'])),r['cost']==base['cost']/4))
# F19 Bard
base=fit(make_model(bard,BARD_Y),[1,1,1])
for j in (0,1,2):
  for f in (1e-6,1e6,3.0):
    def wrap(x,want,f=f,j=j,base_m=make_model(bard,BARD_Y)):
        xx=list(x); xx[j]=xx[j]/f
        o=base_m(xx,want)
        if o is not None and want:
            p=o['partials']
            for i in range(15): p[i*3+j]=p[i*3+j]/f
        return o
    st=[1.0,1.0,1.0]; st[j]*=f
    r=fit(wrap,st)
    xb=list(r['x']); xb[j]/=f; sb=list(r['sigmas']); sb[j]/=f
    dx=max(abs(xb[i]-base['x'][i])/base['sigmas'][i] for i in range(3)); ds=max(abs(sb[i]/base['sigmas'][i]-1) for i in range(3))
    P(f'F19 Bard par{j+1} x{f:g}',r,'dx=%.2g dsig=%.2g steps equal %s'%(dx,ds,r['steps']==base['steps']))
# F20 Bard-like and F21 determinism
# F15
A,b=make_linear(6,18,1e3,1010)
cnt=[0]
def counting(x,want):
    cnt[0]+=1; return lin_model(A,b)(x,want)
def brief(r): return (r['why'],r['x'],r['steps'],r['evaluations'],r['partials'],len(r['residuals']),r['cost'],r['size'],r['condition'],len(r['covariance']))
for st in ([float('nan')]+[0]*5,[float('inf')]+[0]*5,[-float('inf')]+[0]*5,[]):
    print('F15 start',st[:1],brief(fit(counting,st)),'asked',cnt[0])
for tol in (0,-1,float('nan'),float('inf')):
    print('F15 tol',tol,brief(fit(counting,[0.0]*6,tolerance=tol))[0],'asked',cnt[0])
for s in (0,1.5,float('nan'),float('inf')):
    print('F15 steps',s,brief(fit(counting,[0.0]*6,steps=s))[0],'asked',cnt[0])
print('F15 null at start',brief(fit(lin_model(A,b,null_at=1),[0.0]*6)))
def nanres(x,want):
    o=lin_model(A,b)(x,want); o['residuals'][2]=float('nan'); return o
print('F15 NaN residual',brief(fit(nanres,[0.0]*6)))
def short(x,want):
    o=lin_model(A,b)(x,want)
    if want: o['partials']=o['partials'][:-1]
    return o
print('F15 partials short',brief(fit(short,[0.0]*6)))
A5,b5=A[:5],b[:5]
print('F15 five for six',brief(fit(lin_model(A5,b5),[0.0]*6)))
