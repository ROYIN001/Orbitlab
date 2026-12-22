import json,glob,math,statistics as S,numpy as np
S0={(x['n'],x['lead']):x for x in json.load(open('series.json'))}
R=[json.loads(l) for f in glob.glob('dev-*.jsonl') for l in open(f)]
def cut(x,w): 
    j=np.array(x['jd']);k=j>=j[-1]-w-5; return j[k],np.array(x['a'])[k],np.array(x['M'])[k]
def huber(j,a,M,rec=None):
    y=a[0]-a; W0=np.ones(len(a)) if rec is None else 0.5**((j[-1]-j)/rec); w=W0.copy()
    for _ in range(30):
        A=np.c_[np.ones(len(a)),M]; sw=np.sqrt(w); c,*_=np.linalg.lstsq(A*sw[:,None],y*sw,rcond=None); r=y-A@c; sc=1.4826*np.median(np.abs(r))+1e-9; w=W0*np.minimum(1,1.5*sc/np.maximum(abs(r),1e-9))
    return c[1]
def ratio(j,a,M): return (a[0]-a[-1])/(M[-1]-M[0])
def theil(j,a,M):
    # median of slopes between points at least a third of the window apart, weighted by model fall
    s=[];w=[]
    for p in range(len(a)):
        for q in range(p+1,len(a)):
            if M[q]-M[p]>(M[-1]-M[0])/3: s.append((a[p]-a[q])/(M[q]-M[p])); w.append(M[q]-M[p])
    o=np.argsort(s); s=np.array(s)[o]; c=np.cumsum(np.array(w)[o]); return s[np.searchsorted(c,c[-1]/2)]
meth={'huber365':lambda x:huber(*cut(x,365)),'huber180':lambda x:huber(*cut(x,180)),'ratio365':lambda x:ratio(*cut(x,365)),'ratio180':lambda x:ratio(*cut(x,180)),'ratio270':lambda x:ratio(*cut(x,270)),'theil365':lambda x:theil(*cut(x,365)),'theil180':lambda x:theil(*cut(x,180)),'theil270':lambda x:theil(*cut(x,270))}
tot={}
for lead in ['5y','3y','1y','180d']:
    for m,f in meth.items():
        v=[]
        for x in R:
            if x['lead']!=lead or x['n']==24838: continue
            b=f(S0[(x['n'],lead)]); 
            if b>0: v.append(math.log(b/x['T']['full']))
        tot.setdefault(m,[]).extend(v)
        print(lead,m.ljust(9),len(v),'mean %+.3f sd %.3f rms %.3f med %.3f p90 %.3f max %.2f'%(S.mean(v),S.pstdev(v),math.sqrt(S.mean(a*a for a in v)),S.median(map(abs,v)),sorted(map(abs,v))[int(.9*len(v))],max(map(abs,v))))
for m,v in tot.items(): print('ALL',m.ljust(9),'rms %.4f med %.4f in10 %.2f in20 %.3f'%(math.sqrt(S.mean(a*a for a in v)),S.median(map(abs,v)),np.mean(np.abs(v)<.1),np.mean(np.abs(v)<.2)))
