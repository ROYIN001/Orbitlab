import json,glob,math,numpy as np
exec(open('var.py').read().split("meth=")[0])
rows=[]
for x in R:
    s=S0[(x['n'],x['lead'])]; j,a,M=cut(s,365); b=huber(j,a,M); c=np.polyfit(M,a[0]-a,1); r=a[0]-a-np.polyval(c,M); sc=1.4826*np.median(abs(r-np.median(r)))
    span=j[-1]-j[0]; se=sc/ (np.std(M)*math.sqrt(len(a)))/b if b>0 else 9
    h=len(a)//2; b1,b2=huber(j[:h+1],a[:h+1],M[:h+1]),huber(j[h:],a[h:],M[h:])
    spl=math.log(b2/b1) if b1>0 and b2>0 else float('nan')
    rows.append((a[0]-a[-1],x['n'],x['lead'],len(a),sc,b,se,spl,math.log(b/x['T']['full']) if b>0 else float('nan'),x['type'],(a[-1]*(1-np.array(s['e'])[-1])-6378137)/1e3))
rows.sort()
print('fell m  n lead sets resid b rel.se split err type hp')
for r in rows[:45]: print('%7.0f %6d %5s %3d %6.1f %.4f %.4f %+.3f %+.3f %s %.0f'%r)
v=np.array([(r[7],r[8]) for r in rows if r[1]!=24838 and r[7]==r[7]]); print('corr split/err',np.corrcoef(v.T)[0,1],'sd split',v[:,0].std())
print('worst'); 
for r in sorted(rows,key=lambda r:-abs(r[8]))[:14]: print('%7.0f %6d %5s %3d %6.1f %.4f %.4f %+.3f %+.3f %s %.0f'%r)
