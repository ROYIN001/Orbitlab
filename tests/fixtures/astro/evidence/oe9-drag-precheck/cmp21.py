import json,glob,math,statistics as S
L=lambda g:{(r['n'],r['lead']):r for f in glob.glob(g) for r in map(json.loads,open(f))}
A,B=L('dev-?.jsonl'),L('dev21-?.jsonl')
for lead in ['5y','3y','1y','180d']:
    K=[k for k in A if k[1]==lead and k in B and k[0]!=24838]
    for m in ['decay','h90','h180','h365']:
        o=[]
        for D in (A,B):
            P=[D[k]['P'].get(m) for k in K]; q=[math.log(1+p) for p in P if p is not None and p>-1]
            o.append('in20 %d/%d med %+.3f sd %.3f med|.| %.3f'%(sum(p is not None and abs(p)<=.2 for p in P),len(K),S.median(q),S.pstdev(q),S.median(map(abs,q))))
        print(lead,m.ljust(6),'00:',o[0],' 2.1:',o[1])
