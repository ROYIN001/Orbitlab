"""The third exam of the Electron ascent (RULE-3.md), scored once. What reads a file, picks the rows and measures them is score2.py's own (functions reading, chosen, flights, flown
and compare), unchanged; the bounds are read here.
usage: score3.py SEALED NEW SIX BASE OLD MISSIONS --sealed SHA256 [--test] [--out result-3.json]
  SEALED    {F..: {rows: [[t s, km/h, km, the seconds the overlay's clock shows], ...], events: [{event, t}, ...]}}, every time on the overlay's own clock (RULE-3.md, point 4).
            Its sha256 must be the one given, which RULE-3.md prints before the opening.
  NEW SIX   flights of the model on the frozen method, point mass and six-DOF.
  BASE OLD  the app of main 1fdf8023, and the version of the second exam (c881b6cc), point mass. Each record carries the mission it flew.
Everything is read and checked, and every bound worked out, before one figure is printed or written: a stop says nothing of the result.
--test: any file and any of the flights, to try the scorer; the result is marked and is no exam.
"""
import json,sys,math,hashlib,os,importlib.util
import numpy as np
spec=importlib.util.spec_from_file_location('score2',os.path.join(os.path.dirname(os.path.abspath(__file__)),'score2.py'));s2=importlib.util.module_from_spec(spec);spec.loader.exec_module(s2)
Stop=s2.Stop
TEN=['F16','F17','F45','F49','F50','F52','F64','F65','F87','F99'];APART={'F16'};PAIR=('F64','F99');REPEATS={'F45','F49','F50','F64','F65','F99'}
ROWS,LEAST,SHARE,NEAR,MOST,TICK=s2.ROWS,7,.7,3.,8.,.35
sha=lambda f:hashlib.sha256(open(f,'rb').read()).hexdigest()
def clock(n,d):
    """RULE-3.md, point 4: no shift is left to add, and each row's time is that of the second the clock shows in it."""
    bad=[k for k in d if ('shift' in k or 'lag' in k or k=='offsets') and k!='picture_lag_s']
    if bad: raise Stop(f'{n}: a clock field {bad}')
    for r in d.get('rows') or []:
        if len(r)<4 or r[3] is None: raise Stop(f'{n}: a row without the seconds of the clock')
        if not -TICK<=r[0]-r[3]<=1+TICK: raise Stop(f'{n}: a row whose time is not that of its clock')
def height(m):
    """the model's height at its own second cut-off, m"""
    return None if m['seco'] is None else float(np.interp(m['seco'],m['T'][:,0],m['T'][:,2]))
def main(a):
    get=lambda k:a[a.index(k)+1] if k in a else None
    want,out,test=get('--sealed'),get('--out') or 'result-3.json','--test' in a
    f=[x for i,x in enumerate(a) if not x.startswith('--') and (i==0 or a[i-1] not in('--out','--sealed'))]
    sealed,new,six,base,old,mis=f
    if not test and sha(sealed)!=want: raise Stop('the sealed file is not the one of RULE-3.md')
    H=json.load(open(sealed));N=sorted(H,key=s2.num);M={x['key']:x for x in json.load(open(mis))}
    if not test and N!=TEN: raise Stop('the sealed file does not hold the ten flights')
    if set(N)-set(M): raise Stop('a flight without a mission')
    F={}
    for n in N:
        if not test: clock(n,H[n])
        A,ev,_,_=s2.reading(n,H[n]);R=s2.chosen(A,ev.get('seco',A[-1,0])) if len(A) else A
        t=ev.get('seco');i=int(np.argmin(abs(A[:,0]-t))) if t is not None and len(A) else None
        F[n]=dict(R=R,ev=ev,top=float(A[i,2]) if i is not None and abs(A[i,0]-t)<=NEAR else None)
    pair=[n for n in PAIR if n in N]
    W={'new':s2.flights(new,'pointMass',N),'six':s2.flights(six,'sixDof',N),'base':s2.flights(base,'pointMass',N),'old':s2.flights(old,'pointMass',pair)}
    for t,D in W.items():
        for n,x in D.items():
            if not x.get('mission') or any(x['mission'].get(k)!=M[n][k] for k in('kg','pe','ap','inc','site')): raise Stop(f'{t} {n} did not fly the mission of {os.path.basename(mis)}')
    X={t:{n:s2.flown(x) for n,x in D.items()} for t,D in W.items()}
    V=[n for n in N if n not in APART];G=[n for n in V if len(F[n]['R'])>=ROWS]
    if not test and (len(G)<LEAST or any(n not in G for n in PAIR)): raise Stop(f'{len(G)} flights with {ROWS} rows; the rule asks for {LEAST}, F64 and F99 among them')
    if not G: raise Stop('no flight to grade')
    C={t:{n:s2.compare(F[n]['R'],X[t][n]) for n in N} for t in('base','new','six')}
    col=lambda t,k,S=None:np.array([C[t][n][k] for n in (S or G)]);need=math.ceil(SHARE*len(G)-1e-9);B={}
    far=lambda t,n:100*abs(height(X[t][n])/F[n]['top']-1) if height(X[t][n]) is not None else math.inf
    seen=[n for n in V if F[n]['top'] is not None]
    for t,p in(('new',''),('six','six-DOF ')):
        B[p+'E1']=(col(t,'h').mean()<=10,f"height {col(t,'h').mean():.3f} % (at most 10)");B[p+'E2']=(col(t,'v').mean()<=10,f"speed {col(t,'v').mean():.3f} % (at most 10)")
        if t=='new':
            nh,nv=[int((col('new',k)<col('base',k)).sum()) for k in 'hv'];d=col('new','h')-col('base','h')
            B['E3']=(min(nh,nv)>=need,f'nearer on {nh} in height and {nv} in speed of {len(G)} (at least {need} each)');B['E4']=(d.max()<=5,f'farthest behind {d.max():+.2f} points, {G[int(d.argmax())]} (at most 5)')
        lost=[n for n in V if not X[t][n]['orbit']];dry=[n for n in V if not X[t][n]['alone']]
        B[p+'E5']=(not lost and not dry,f"{len(V)-len(lost)} of {len(V)} in their orbit, the second stage alone as far as the insertion on {len(V)-len(dry)}"+(' ('+' '.join(lost+dry)+')' if lost+dry else ''))
        if t=='new':
            c=sorted([(abs(X[t][n][k]/F[n]['ev'][k]-1)*100 if X[t][n][k] is not None else math.inf,n,k) for n in V for k in('meco','seco') if F[n]['ev'].get(k) is not None],reverse=True);bad=[x for x in c if x[0]>10]
            B['E6']=(bool(c) and not bad,f'{len(c)} cut-offs, the farthest '+', '.join(f'{n} {k} {x:.1f} %' for x,n,k in(bad or c[:3])))
        mean=float(np.mean([far(t,n) for n in seen])) if seen else math.inf;hid=[n for n in PAIR if n not in seen];near=[n for n in pair if n in seen and far(t,n)<far('old',n)]
        B[p+'E8']=(mean<=MOST and not hid and len(near)==len(PAIR),f"{mean:.3f} % over {len(seen)} flights (at most {MOST:.0f}); "+', '.join(f"{n} {far(t,n):.1f} % for {far('old',n):.1f} with 190 km" for n in pair if n in seen)+(f"; NOT DECIDED, no height at the second cut-off of {' '.join(hid)}" if hid else ''))
    worst=max(col('new','worst'));B={k:(bool(ok),x) for k,(ok,x) in B.items()}
    # from here on it prints
    print('THIS IS A TEST, NO EXAM' if test else 'sealed file '+sha(sealed),'| score3.py',sha(os.path.abspath(__file__))[:16],'score2.py',sha(s2.__file__)[:16],'missions',sha(mis)[:16])
    f1=lambda x:'  -  ' if x is None else f'{x:5.1f}';res={}
    for n in N:
        r=F[n];res[n]=dict(rows=len(r['R']),t=[round(float(t),2) for t in r['R'][:,0]],graded=n in G,apart=n in APART,meco=r['ev'].get('meco'),seco=r['ev'].get('seco'),height_at_seco=r['top'],mission={k:M[n][k] for k in('kg','pe','ap','inc','site')})
        print(f"{n:5}{M[n]['kg']:6} kg {M[n]['pe']}x{M[n]['ap']} km | rows {len(r['R']):2}{'' if n in G else ' APART' if n in APART else ' (not graded)'} | cut-offs {f1(r['ev'].get('meco'))} {f1(r['ev'].get('seco'))} at {f1(r['top'] and r['top']/1e3)} km",end='')
        for t in('base','new','six'):
            m,c=X[t][n],C[t][n];h=height(m);res[n][t]=dict(c or {},meco=m['meco'],seco=m['seco'],height_at_seco=h,secondStageAlone=m['alone'],orbit=m['orbit'],end=m['end'])
            print(f" | {t}: h {f1(c and c['h'])} v {f1(c and c['v'])} worst {f1(c and c['worst'])} cut-offs {f1(m['meco'])} {f1(m['seco'])} at {f1(h and h/1e3)} km{'' if m['alone'] else ' (dry, the kick stage ends the climb)'}{'' if m['orbit'] else ' NO ORBIT'}",end='')
        print()
    print(f'graded {len(G)}: '+' '.join(G)+'; apart: '+(' '.join(n for n in N if n in APART) or 'none'))
    for t in('base','new','six'): print(f"{t:4} mean over {len(G)} flights: height {col(t,'h').mean():.3f} %, speed {col(t,'v').mean():.3f} %")
    once=[n for n in G if n not in REPEATS]
    if once: print(f"without the missions flown before ({len(once)} left: {' '.join(once)}): height {col('new','h',once).mean():.2f} %, speed {col('new','v',once).mean():.2f} %")
    for k,(ok,x) in B.items(): print(f"{k:11} {'holds' if ok else 'FAILS'}  {x}")
    print(f"E7          class {'B' if worst<=5 else 'C'}: the worst row is {worst:.1f} % away (B: every row within 5 %)")
    bad=[k for k,(ok,_) in B.items() if not ok];print('ALL BOUNDS HOLD' if not bad else 'FAILED: '+', '.join(bad))
    json.dump(dict(sealed=sha(sealed),test=test,graded=G,apart=sorted(APART&set(N)),bounds={k:dict(holds=ok,result=x) for k,(ok,x) in B.items()},klass='B' if worst<=5 else 'C',flights=res),open(out,'w'),indent=1)
if __name__=='__main__':
    try: main(sys.argv[1:])
    except Stop as e: sys.exit(f'STOPPED before any figure was printed: {e}')
