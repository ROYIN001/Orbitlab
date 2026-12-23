# One set in eight moved by 1 km up or down: what Huber's fit and the ratio of the ends make of it (needs series.json of var.ts and dev-*.jsonl).
import json,math,random,statistics as S,numpy as np
exec(open('var.py').read().split("meth=")[0])
random.seed(1)
v=[];w=[]
for x in S0.values():
    j,a,M=cut(x,365)
    if x['n']==24838 or len(a)<20: continue
    b=huber(j,a,M)
    for t in range(5):
        q=a.copy()
        for k in random.sample(range(len(a)),len(a)//8): q[k]+=random.choice([-1000,1000])
        v.append((abs(math.log(max(huber(j,q,M),1e-9)/b)),float(a[0]-a[-1]),x['n'],x['lead']))
        w.append(abs(math.log(max(ratio(j,q,M),1e-9)/b)))
v.sort(reverse=True); print('Huber: worst',v[:8]); d=[t[0] for t in v]; print('median %.4f p90 %.4f p99 %.4f'%(S.median(d),d[len(d)//10],d[len(d)//100]))
w.sort(reverse=True); print('ratio: worst %.2f p90 %.3f p99 %.3f'%(w[0],w[len(w)//10],w[len(w)//100]))
