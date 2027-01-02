"""The fourth exam of the Electron ascent (RULE-4.md), scored once. What reads a file, picks the rows and measures them is score2.py's own (functions reading, chosen, flights, flown
and compare), and the clock's check and the model's height at its second cut-off are score3.py's, all unchanged; the groups and the bounds are read here.
usage: score4.py SEALED NEW SIX BASE OLD MISSIONS --sealed SHA256 [--test] [--out result-4.json]
  SEALED    {F..: {rows: [[t s, km/h, km, the seconds the overlay's clock shows], ...], events: [{event, t}, ...]}}, every time on the overlay's own clock (RULE-4.md, point 5).
            Its sha256 must be the one given, which RULE-4.md prints before the opening.
  NEW SIX   flights of the model on the frozen method, point mass and six-DOF.
  BASE OLD  the app of main 1fdf8023, and the version of the third exam (02621817), point mass. Each record carries the mission it flew.
Everything is read and checked, and every bound worked out, before one figure is printed or written: a stop says nothing of the result.
--test: any file and any of the flights, to try the scorer; the result is marked and is no exam.
"""
import json,sys,math,hashlib,os,importlib.util
import numpy as np
def load(n):
    spec=importlib.util.spec_from_file_location(n,os.path.join(os.path.dirname(os.path.abspath(__file__)),n+'.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
s2=load('score2');s3=load('score3');Stop=s2.Stop;s3.Stop=Stop;s3.s2=s2
SEVEN=['F19','F21','F27','F41','F54','F56','F90'];KNOWN={'F21','F27','F41','F56'};NEWER=['F54','F56','F90'];FIRST_ONLY={'F41'};MUST=('F27','F56');ONE=('F54','F90')
ROWS,LEAST,SHARE,NEAR,MOST=s2.ROWS,5,.7,s3.NEAR,s3.MOST
sha,clock,height=s3.sha,s3.clock,s3.height
def main(a):
    get=lambda k:a[a.index(k)+1] if k in a else None
    want,out,test=get('--sealed'),get('--out') or 'result-4.json','--test' in a
    f=[x for i,x in enumerate(a) if not x.startswith('--') and (i==0 or a[i-1] not in('--out','--sealed'))]
    sealed,new,six,base,old,mis=f
    if not test and sha(sealed)!=want: raise Stop('the sealed file is not the one of RULE-4.md')
    H=json.load(open(sealed));N=sorted(H,key=s2.num);M={x['key']:x for x in json.load(open(mis))}
    if not test and N!=SEVEN: raise Stop('the sealed file does not hold the seven flights')
    if set(N)-set(M): raise Stop('a flight without a mission')
    F={}
    for n in N:
        if not test: clock(n,H[n])
        A,ev,_,_=s2.reading(n,H[n])
        if n in FIRST_ONLY: ev={k:t for k,t in ev.items() if k=='meco'};A=A[A[:,0]<=ev['meco']] if 'meco' in ev and len(A) else A[:0]
        R=s2.chosen(A,ev.get('seco',A[-1,0])) if len(A) else A
        t=ev.get('seco');i=int(np.argmin(abs(A[:,0]-t))) if t is not None and len(A) else None
        F[n]=dict(R=R,ev=ev,top=float(A[i,2]) if i is not None and abs(A[i,0]-t)<=NEAR else None)
    W={'new':s2.flights(new,'pointMass',N),'six':s2.flights(six,'sixDof',N),'base':s2.flights(base,'pointMass',N),'old':s2.flights(old,'pointMass',N)}
    for t,D in W.items():
        for n,x in D.items():
            if not x.get('mission') or any(x['mission'].get(k)!=M[n][k] for k in('kg','pe','ap','inc','site')): raise Stop(f'{t} {n} did not fly the mission of {os.path.basename(mis)}')
    X={t:{n:s2.flown(x) for n,x in D.items()} for t,D in W.items()}
    V=N;G=[n for n in V if len(F[n]['R'])>=ROWS];K=[n for n in G if n in KNOWN or test]
    if not test and (len(G)<LEAST or any(n not in G for n in MUST) or not any(n in G for n in ONE)): raise Stop(f'{len(G)} flights with {ROWS} rows; the rule asks for {LEAST}, F56 and F27 among them, and one of F54 and F90')
    if not G: raise Stop('no flight to grade')
    C={t:{n:s2.compare(F[n]['R'],X[t][n]) for n in N} for t in('base','new','six','old')}
    col=lambda t,k,S=None:np.array([C[t][n][k] for n in (S or G)]);need=math.ceil(SHARE*len(G)-1e-9);B={}
    far=lambda t,n:100*abs(height(X[t][n])/F[n]['top']-1) if height(X[t][n]) is not None else math.inf
    seen=[n for n in V if F[n]['top'] is not None]
    for t,p in(('new',''),('six','six-DOF ')):
        B[p+'E1']=(max(col(t,'h').mean(),col(t,'h',K).mean())<=10,f"height {col(t,'h').mean():.3f} % over {len(G)}, {col(t,'h',K).mean():.3f} over the known {len(K)} (at most 10 each)");B[p+'E2']=(max(col(t,'v').mean(),col(t,'v',K).mean())<=10,f"speed {col(t,'v').mean():.3f} % over {len(G)}, {col(t,'v',K).mean():.3f} over the known {len(K)} (at most 10 each)")
        if t=='new':
            nh,nv=[int((col('new',k)<col('base',k)).sum()) for k in 'hv'];d=col('new','h')-col('base','h')
            B['E3']=(min(nh,nv)>=need,f'nearer on {nh} in height and {nv} in speed of {len(G)} (at least {need} each)');B['E4']=(d.max()<=5,f'farthest behind {d.max():+.2f} points, {G[int(d.argmax())]} (at most 5)')
        lost=[n for n in V if not X[t][n]['orbit']];dry=[n for n in V if not X[t][n]['alone']]
        B[p+'E5']=(not lost and not dry,f"{len(V)-len(lost)} of {len(V)} in their orbit, the second stage alone as far as the insertion on {len(V)-len(dry)}"+(' ('+' '.join(lost+dry)+')' if lost+dry else ''))
        if t=='new':
            c=sorted([(abs(X[t][n][k]/F[n]['ev'][k]-1)*100 if X[t][n][k] is not None else math.inf,n,k) for n in V for k in('meco','seco') if F[n]['ev'].get(k) is not None],reverse=True);bad=[x for x in c if x[0]>10]
            B['E6']=(bool(c) and not bad,f'{len(c)} cut-offs, the farthest '+', '.join(f'{n} {k} {x:.1f} %' for x,n,k in(bad or c[:3])))
        mean=float(np.mean([far(t,n) for n in seen])) if seen else math.inf
        B[p+'E8']=(mean<=MOST,f"{mean:.3f} % over {len(seen)} flights (at most {MOST:.0f}): "+', '.join(f"{n} {far(t,n):.1f}" for n in seen))
    worst=max(col('new','worst'));B={k:(bool(ok),x) for k,(ok,x) in B.items()}
    # from here on it prints
    print('THIS IS A TEST, NO EXAM' if test else 'sealed file '+sha(sealed),'| score4.py',sha(os.path.abspath(__file__))[:16],'score3.py',sha(s3.__file__)[:16],'score2.py',sha(s2.__file__)[:16],'missions',sha(mis)[:16])
    f1=lambda x:'  -  ' if x is None else f'{x:5.1f}';res={}
    for n in N:
        r=F[n];res[n]=dict(rows=len(r['R']),t=[round(float(t),2) for t in r['R'][:,0]],graded=n in G,known=n in KNOWN,meco=r['ev'].get('meco'),seco=r['ev'].get('seco'),height_at_seco=r['top'],mission={k:M[n][k] for k in('kg','pe','ap','inc','site')})
        print(f"{n:5}{M[n]['kg']:6} kg {M[n]['pe']}x{M[n]['ap']} km | rows {len(r['R']):2}{' known' if n in KNOWN else ' guessed'}{'' if n in G else ' (not graded)'} | cut-offs {f1(r['ev'].get('meco'))} {f1(r['ev'].get('seco'))} at {f1(r['top'] and r['top']/1e3)} km",end='')
        for t in('base','old','new','six'):
            m,c=X[t][n],C[t][n];h=height(m);res[n][t]=dict(c or {},meco=m['meco'],seco=m['seco'],height_at_seco=h,secondStageAlone=m['alone'],orbit=m['orbit'],end=m['end'])
            print(f" | {t}: h {f1(c and c['h'])} v {f1(c and c['v'])} worst {f1(c and c['worst'])} cut-offs {f1(m['meco'])} {f1(m['seco'])} at {f1(h and h/1e3)} km{'' if m['alone'] else ' (dry, the kick stage ends the climb)'}{'' if m['orbit'] else ' NO ORBIT'}",end='')
        print()
    print(f'graded {len(G)}: '+' '.join(G)+f'; known {len(K)}: '+' '.join(K))
    for t in('base','old','new','six'): print(f"{t:4} mean over {len(G)} flights: height {col(t,'h').mean():.3f} %, speed {col(t,'v').mean():.3f} %; over the known {len(K)}: {col(t,'h',K).mean():.3f} and {col(t,'v',K).mean():.3f} %")
    for nm,S in(('since December 2023',[n for n in G if n in NEWER]),('before',[n for n in G if n not in NEWER])):
        if S: print(f"{nm} ({' '.join(S)}): speed {col('new','v',S).mean():.2f} % for {col('old','v',S).mean():.2f} with the version of the third exam, height {col('new','h',S).mean():.2f} for {col('old','h',S).mean():.2f}")
    S=[n for n in G if n in NEWER];holds=bool(S) and float(col('new','v',S).mean())<float(col('old','v',S).mean())
    print('RULE-4.md, point 9: the rule by what the ascent has to spare '+('HOLDS' if holds else 'DOES NOT HOLD')+' on flights it was not read from')
    for k,(ok,x) in B.items(): print(f"{k:11} {'holds' if ok else 'FAILS'}  {x}")
    print(f"E7          class {'B' if worst<=5 else 'C'}: the worst row is {worst:.1f} % away (B: every row within 5 %)")
    bad=[k for k,(ok,_) in B.items() if not ok];print('ALL BOUNDS HOLD' if not bad else 'FAILED: '+', '.join(bad))
    json.dump(dict(sealed=sha(sealed),test=test,graded=G,known=K,point9=holds,bounds={k:dict(holds=ok,result=x) for k,(ok,x) in B.items()},klass='B' if worst<=5 else 'C',flights=res),open(out,'w'),indent=1)
if __name__=='__main__':
    try: main(sys.argv[1:])
    except Stop as e: sys.exit(f'STOPPED before any figure was printed: {e}')
