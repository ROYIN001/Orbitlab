import json,math,glob,statistics as S
R=json.load(open('dev2.json'));A={(r['n'],r['lead']):r for f in glob.glob('dev-?.jsonl') for r in map(json.loads,open(f))}
print('refused',[(r['n'],r['lead'],r['reason'],r.get('b'),r.get('ch')) for r in R if not r['ok']])
ok=[r for r in R if r['ok']];print('ch max',sorted([(round(r['ch'],3),r['n'],r['lead']) for r in ok])[-6:],'sigma max %.4f'%max(r['sigma'] for r in ok))
q=[math.log(r['b']/A[(r['n'],r['lead'])]['B']['h365']) for r in ok];print('B 0.7 d against 1 d: med|.| %.4f max %.4f'%(S.median(map(abs,q)),max(map(abs,q))))
e=[math.log(r['b']/A[(r['n'],r['lead'])]['T']['full']) for r in ok];print('rms to landing B %.4f'%math.sqrt(S.mean(x*x for x in e)))
for lead in ['5y','3y','1y','180d']:
    b=[t for r in ok if r['lead']==lead for t in r['bad']];g=[abs(t[1]) for t in b if t[0]=='ok'];c={}
    for t in b:c[t[0]]=c.get(t[0],0)+1
    print(lead,'moved sets:',c,'err med %.4f max %.4f'%(S.median(g),max(g)))
    for d in ['-10000','-5000','-2000','2000','5000']:
        z=[(r['burn'][d],r['fall']) for r in ok if r['lead']==lead];c={}
        for (t,_),_f in z:c[t]=c.get(t,0)+1
        k=[abs(t[1]) for t,_ in z if t[0]=='ok'];print('   burn',d,c,'worst passed %.2f'%max(k,default=0))
