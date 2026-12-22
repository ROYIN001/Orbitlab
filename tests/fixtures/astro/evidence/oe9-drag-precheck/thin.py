import json,math,numpy as np,statistics as S
exec(open('var.py').read().split("meth=")[0])
T=json.load(open('thin.json')); full={(x['n'],x['lead']):huber(*cut(x,365)) for x in T if x['th']==1}
for th in (3,6,12,36):
    v=[]
    for x in T:
        if x['th']!=th or x['n']==24838 or len(x['jd'])<2: continue
        j,a,M=map(np.array,(x['jd'],x['a'],x['M'])); b=huber(j,a,M) if len(j)>2 else ratio(j,a,M); v.append((math.log(b/full[(x['n'],x['lead'])]),x['n'],x['lead'],float(a[0]-a[-1])))
    q=[t[0] for t in v]; print(th*10,'d apart',len(q),'mean %+.4f sd %.4f max %.3f'%(S.mean(q),S.pstdev(q),max(map(abs,q))),sorted(v,key=lambda t:-abs(t[0]))[:3])
