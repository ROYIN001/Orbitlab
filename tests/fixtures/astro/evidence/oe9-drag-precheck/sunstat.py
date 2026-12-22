import json,glob,math,statistics as S
R=[json.loads(l) for f in glob.glob('sun-?.jsonl') for l in open(f)]
for lead in ['5y','3y','1y','180d']:
    q=[x for x in R if x['lead']==lead and x['meas'] and x['n']!=24838]
    print(lead,len(q),'Sun known: in20 %.2f sd %.3f'%(S.mean(abs(x['meas']-1)<.2 for x in q),S.pstdev([math.log(x['meas']) for x in q])))
    for m in ['mean','fade']:
        g=[(x['G'][m+'exp'],x['G'][m+'high'],x['G'][m+'low']) for x in q]
        ok=[a for a,_,_ in g if a]
        L=[math.log(a) for a in ok]
        cov=S.mean((b or 99)<=1<=(c or 99) for a,b,c in g); cov2=S.mean((b or 99)*.88<=1<=(c or 99)*1.12 for a,b,c in g)
        w=[math.log((c or 6)/(b or 6)) for a,b,c in g]
        print('  ',m,'none',len(g)-len(ok),'in20 %.2f in40 %.2f mean %+.3f sd %.3f cover %.2f withB %.2f medwidth %.2f'%(sum(abs(a-1)<.2 for a in ok)/len(g),sum(abs(a-1)<.4 for a in ok)/len(g),S.mean(L),S.pstdev(L),cov,cov2,math.exp(S.median(w))))
print('--- bands, all leads')
A=[x for x in R if x['meas'] and x['n']!=24838]
for m in ['mean','fade']:
  for kb in [.12,.15,.2,.24]:
    for ks in [1,1.5,2]:
      out=[]
      for x in A:
        e,h,l=[x['G'][m+z] or 6 for z in ('exp','high','low')]
        lo=math.log(h/e)*ks; hi=math.log(l/e)*ks; t=-math.log(e)
        q=(-math.hypot(lo,kb)<=t<=math.hypot(hi,kb)); out.append((x['lead'],q,math.exp(math.hypot(lo,kb)+math.hypot(hi,kb))))
      print(m,kb,ks,'cover %.2f'%S.mean(o[1] for o in out),{L:'%.2f/%.2f'%(S.mean(o[1] for o in out if o[0]==L),S.median(o[2] for o in out if o[0]==L)) for L in ['5y','3y','1y','180d']})
