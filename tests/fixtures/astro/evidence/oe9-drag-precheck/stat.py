import json,sys,glob,math,statistics as S
R=[json.loads(l) for f in glob.glob('dev-*.jsonl') for l in open(f)]
print(len(R))
def q(x,p): x=sorted(x); return x[min(len(x)-1,int(p*len(x)))]
for lead in ['5y','3y','1y','180d']:
    r=[x for x in R if x['lead']==lead]
    for m in ['decay','h30','h90','h180','h365','e90','e180','e365']:
        v=[math.log(x['B'][m]/x['T']['full']) for x in r if x['B'].get(m) and x['B'][m]>0]
        if v: print(lead,m.ljust(6),'n',len(v),'/',len(r),'bias %+.3f'%S.mean(v),'med %+.3f'%S.median(v),'sd %.3f'%(S.pstdev(v)),'med|.| %.3f'%S.median(map(abs,v)),'in20 %d'%sum(abs(math.exp(-a)-1)<.2 for a in v),'p90 %.2f'%q(list(map(abs,v)),.9))
    print(lead,'P', {m:(sum(x['P'].get(m) is not None and abs(x['P'][m])<=.2 for x in r),len(r)) for m in ['decay','h90','h180','h365']})
