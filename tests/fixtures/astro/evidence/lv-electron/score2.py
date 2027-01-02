"""The second exam of the Electron ascent, scored once. DRAFT: freeze it (sha256 in RULE-2.md) before the opening.
usage: score2.py SEALED NEW SIX BASE MISSIONS [--test] [--out result-2.json]
  SEALED    held-out-2.json, {F..: reader's file}. Its sha256 must be the one of RULE-2.md point 12 (--test: any file, any flights).
  NEW SIX BASE   flights of the model: the frozen method in point mass, in six-DOF, and the app of main 1fdf8023 in point mass on its own designed ascent.
            Each is one file or several with commas. Keys 'tag|F74|pointMass' or 'F74'; a record holds tr [[t s, earth-relative speed m/s, height m], ...] and
            events [[name, t], ...]; the first exam's form (trace [[t, height, speed, ...]]) is read too.
  MISSIONS  missions-2.json.
How RULE.md 15 to 18 and RULE-2.md 6, 10, 14, 15 are read (every choice is one of this list, none is made after the opening):
  R1 clock    a file with `still_shift_s` has it added to the time of every row and every event, before any row is chosen. `still_lag_s` is already in the times
              and is not added. Both in one file: stop. Neither: no shift, and the flight is named.
  R2 rows     readings with both figures, in order of time. For T = 20, 30 ... up to the second cut-off (the last reading where none was read) the nearest reading;
              kept when it is within 4.5 s of T, above 1 km as the overlay prints it and not after the cut-off. The readers have already dropped what rule 7
              drops; nothing is dropped here for standing still.
  R3 graded   five rows or more, and not F39 (amendment 14), which is reported apart and counts in no bound. A flight with fewer rows counts in E5 and E6 only.
  R4 model    its own flight up to its own insertion (the first parkingOrbit, targetOrbit or offTargetOrbit; else its seco), the values of that instant after it.
              A flight that ends without an insertion keeps its last values and is scored like any other: it is never left out.
  R5 measure  the mean of |model / flight - 1| over a flight's rows, in height and in speed apart; then the mean over flights, a flight a vote. Nothing is rounded
              before it is compared with a bound.
  R6 E3       strictly nearer than the baseline on at least 70 % of the graded flights, rounded up (14 of 19), in height, and again in speed.
  R7 E4       new less baseline, height, at most 5 points on each graded flight.
  R8 E5       evt.targetOrbit in the app's own log, every flight but F39.
  R9 E6       |model / flight - 1| <= 10 % for the first cut-off (meco) and for the second (the second stage's own: stageCutoff where it ran dry before the kick
              stage took over, else seco), on every flight but F39 that shows the event. The model has no such event: fails.
  R10 E7      decides the class (B or C), it is no bound that can fail.
  R11 six-DOF E1, E2 and E5 on the same flights and rows. E3, E4, E6 of it are printed for the record.
"""
import json,sys,re,glob,math,hashlib
import numpy as np
SEALED='1ac046afb30e14d10dffd1cb5bfdd4833100f1a7d4f7337baddba1619aa309c6'; EXAM=20; APART={'F39'}
FIRST,STEP,REACH,LOW,ROWS=20.,10.,4.5,1.,5
class Stop(Exception): pass
num=lambda n:int(n[1:])
def reading(n,d):
    """rows [t s, m/s, m] and events {name: t} on the overlay's clock (R1). Says nothing of a figure when it stops."""
    shift,lag=d.get('still_shift_s'),d.get('still_lag_s')
    if shift is not None and lag is not None: raise Stop(f'{n}: both still_shift_s and still_lag_s')
    if d.get('offsets'): raise Stop(f'{n}: `offsets` of the first set, which this scorer does not read')
    if [k for k in d if ('shift' in k or 'lag' in k) and k not in('still_shift_s','still_lag_s','picture_lag_s')]: raise Stop(f'{n}: an unknown clock field')
    how='added' if shift is not None else 'in the times already' if lag is not None else 'NO FIELD'
    s=float(shift or 0)
    if not 0<=s<1: raise Stop(f'{n}: a shift outside 0 to 1 s')
    out=[];odd=0
    for r in d.get('rows') or []:
        t,v,h=(r['t'],r.get('v_kmh'),r.get('h_km')) if isinstance(r,dict) else r[:3]
        if t is None or v is None or h is None: continue
        if any(not isinstance(x,(int,float)) for x in(t,v,h)): raise Stop(f'{n}: a row that is not numbers')
        if not isinstance(r,dict) and len(r)>3 and r[3] is not None and d.get('offset_s') is not None and abs(r[3]-1-d['offset_s']-t)>1: odd+=1
        out.append((t+s,v/3.6,h*1e3))
    out.sort();A=np.array(out) if out else np.zeros((0,3))
    if len(A): A=A[np.r_[True,np.diff(A[:,0])>.05]]
    e=d.get('events') or [];ev={}
    for k,t in (e.items() if isinstance(e,dict) else [(x.get('event') or x.get('name'),x.get('t')) for x in e]):
        if t is None: continue
        if not isinstance(t,(int,float)): raise Stop(f'{n}: the time of {k} is not a number')
        if k in ev and k in('meco','seco'): raise Stop(f'{n}: {k} twice')
        ev.setdefault(k,t+s)
    return A,ev,how,odd
def chosen(A,end):
    out=[]
    for T in np.arange(FIRST,math.floor(end)+1,STEP):
        i=int(np.argmin(abs(A[:,0]-T)))
        if abs(A[i,0]-T)<=REACH+1e-9 and A[i,2]>LOW*1e3 and A[i,0]<=end: out.append(A[i])
    return np.array(out) if out else np.zeros((0,3))
def flights(spec,model,want):
    """{F..: record} of one model; the same flight twice, or a flight missing, stops the run."""
    R={}
    for f in [g for p in spec.split(',') for g in (sorted(glob.glob(p)) or [p])]:
        D=json.load(open(f))
        if 'trace' in D: D={D['name']:D}
        for k,x in D.items():
            p=k.split('|');n=p[1] if len(p)==3 else p[0];m=p[2] if len(p)==3 else x.get('model',model)
            if not re.fullmatch(r'F\d+',n) or m!=model or n not in want: continue
            if n in R: raise Stop(f'{f}: {n} {model} is there twice')
            R[n]=x
    miss=sorted(set(want)-set(R),key=num)
    if miss: raise Stop(f'{spec}: no {model} flight of {" ".join(miss)}')
    return R
def flown(x):
    T=np.array([[p[0],p[2],p[1]] for p in x['trace']] if 'trace' in x else [p[:3] for p in x['tr']],float)
    E=[(e[0].replace('evt.',''),float(e[1])) for e in x['events']];at=lambda *k:next((t for a,t in E if a in k),None)
    ins=at('parkingOrbit','targetOrbit','offTargetOrbit');ins=at('seco') if ins is None else ins
    if ins is not None and ins<T[-1,0]:
        T=np.r_[T[T[:,0]<ins],[[ins,np.interp(ins,T[:,0],T[:,1]),np.interp(ins,T[:,0],T[:,2])]]]
    dry,seco=at('stageCutoff'),at('seco');alone=dry is None or (seco is not None and seco<dry)
    return dict(T=T,ins=ins,meco=at('meco'),seco=seco if alone else dry,alone=alone,orbit=at('targetOrbit') is not None,end=x.get('end'),designed=x.get('designed',x.get('best') is not None if 'best' in x else (x.get('note') or {}).get('best') is not None))
def compare(R,m):
    if not len(R): return None
    T=m['T'];v=np.interp(R[:,0],T[:,0],T[:,1])/R[:,1]-1;h=np.interp(R[:,0],T[:,0],T[:,2])/R[:,2]-1
    return dict(h=100*float(np.mean(abs(h))),v=100*float(np.mean(abs(v))),worst=100*float(max(abs(h).max(),abs(v).max())),sh=[round(100*float(x),2) for x in h],sv=[round(100*float(x),2) for x in v])
def main(a):
    test='--test' in a;out=a[a.index('--out')+1] if '--out' in a else 'result-2.json';a=[x for i,x in enumerate(a) if not x.startswith('--') and (i==0 or a[i-1]!='--out')]
    sealed,new,six,base,mis=a;raw=open(sealed,'rb').read();sha=hashlib.sha256(raw).hexdigest()
    if not test and sha!=SEALED: raise Stop('the sealed file is not the one of RULE-2.md point 12')
    H=json.loads(raw);N=sorted(H,key=num);M={x['key']:x for x in json.load(open(mis))}
    if not test and (len(N)!=EXAM or not APART<=set(N)): raise Stop(f'{len(N)} flights, not {EXAM}, or F39 is not among them')
    # everything is read and checked before one figure is printed
    if set(N)-set(M): raise Stop('no mission for '+' '.join(sorted(set(N)-set(M),key=num)))
    F={}
    for n in N:
        A,ev,how,odd=reading(n,H[n]);end=ev.get('seco',A[-1,0] if len(A) else 0.);F[n]=dict(A=A,ev=ev,how=how,odd=odd,R=chosen(A,end))
    W={'new':flights(new,'pointMass',N),'six':flights(six,'sixDof',N),'base':flights(base,'pointMass',N)};X={t:{n:flown(x) for n,x in D.items()} for t,D in W.items()}
    for t,D in W.items():
        for n,x in D.items():
            if x.get('mission') and any(x['mission'].get(k)!=M[n].get(k) for k in('kg','pe','ap','inc','site')): raise Stop(f'{t} {n} did not fly the mission of {mis}')
    print('sealed file',sha,'| scorer',hashlib.sha256(open(__file__,'rb').read()).hexdigest()[:16]);[print(f'clock, still_shift_s {w}:',' '.join(n for n in N if F[n]['how']==w)) for w in dict.fromkeys(F[n]['how'] for n in N)]
    if any(F[n]['odd'] for n in N): print('row time and still number more than 1 s apart (nothing changed):',' '.join(f"{n} ({F[n]['odd']})" for n in N if F[n]['odd']))
    G=[n for n in N if n not in APART and len(F[n]['R'])>=ROWS];V=[n for n in N if n not in APART];res={}
    if not G: raise Stop('no flight to grade')
    f1=lambda x:'  -  ' if x is None else f'{x:5.1f}'
    for n in N:
        r=F[n];res[n]=dict(rows=len(r['R']),graded=n in G,apart=n in APART,meco=r['ev'].get('meco'),seco=r['ev'].get('seco'),mission={k:M[n][k] for k in('kg','pe','ap','inc','site')},t=[round(float(t),2) for t in r['R'][:,0]])
        print(f"{n:5}{M[n]['kg']:6} kg {M[n]['pe']}x{M[n]['ap']} km | rows {len(r['R']):2}{'' if n in G else ' APART' if n in APART else ' (not graded)'} | cut-offs {f1(r['ev'].get('meco'))} {f1(r['ev'].get('seco'))}",end='')
        for t in('base','new','six'):
            m=X[t][n];c=compare(r['R'],m);res[n][t]=dict(c or {},meco=m['meco'],seco=m['seco'],insertion=m['ins'],secondStageAlone=m['alone'],orbit=m['orbit'],end=m['end'],designed=m['designed'])
            early=len(r['R']) and m['ins'] is None and m['T'][-1,0]<r['R'][-1,0]
            print(f" | {t}: h {f1(c and c['h'])} v {f1(c and c['v'])} worst {f1(c and c['worst'])} cut-offs {f1(m['meco'])} {f1(m['seco'])}{'' if m['alone'] else ' (dry, the kick stage ends the climb)'}{'' if m['orbit'] else ' NO ORBIT'}{'' if m['designed'] else ' own guidance'}{' ENDS EARLY' if early else ''}",end='')
        print()
    col=lambda t,k,S=G:np.array([res[n][t][k] for n in S]);need=math.ceil(.7*len(G)-1e-9);B={}
    print(f'graded {len(G)}: '+' '.join(G))
    for t in('base','new','six'): print(f"{t:4} mean over {len(G)} flights: height {col(t,'h').mean():.3f} %, speed {col(t,'v').mean():.3f} %; median {np.median(col(t,'h')):.2f} and {np.median(col(t,'v')):.2f} %")
    def cuts(t):
        o=[]
        for n in V:
            for k in('meco','seco'):
                f=res[n][k]
                if f is not None: m=res[n][t][k];o.append((abs(m/f-1)*100 if m is not None else math.inf,n,k))
        return sorted(o,reverse=True)
    def put(name,ok,text): B[name]=dict(holds=bool(ok),result=text);print(f"{name:8} {'holds' if ok else 'FAILS'}  {text}")
    for t,p in(('new',''),('six','six-DOF ')):
        rec=t=='six'
        put(p+'E1',col(t,'h').mean()<=10,f"height {col(t,'h').mean():.3f} % (at most 10)");put(p+'E2',col(t,'v').mean()<=10,f"speed {col(t,'v').mean():.3f} % (at most 10)")
        lost=[n for n in V if not res[n][t]['orbit']];put(p+'E5',not lost,f"{len(V)-len(lost)} of {len(V)} in their orbit {' '.join(lost)}")
        nh,nv=int((col(t,'h')<col('base','h')).sum()),int((col(t,'v')<col('base','v')).sum());d=col(t,'h')-col('base','h');c=cuts(t);bad=[x for x in c if x[0]>10]
        L=[('E3',nh>=need and nv>=need,f'nearer on {nh} in height and {nv} in speed of {len(G)} (at least {need} each)'),('E4',d.max()<=5,f'farthest behind {d.max():+.2f} points, {G[int(d.argmax())]} (at most 5)'),
           ('E6',not bad,f"{len(c)} cut-offs, the farthest "+', '.join(f'{n} {k} {x:.1f} %' for x,n,k in (bad or c[:3])))]
        for q in L:
            if rec: print(f'   six-DOF {q[0]}, no bound: {q[2]}')
            else: put(*q)
    w=max(col('new','worst'));print(f"E7       class {'B' if w<=5 else 'C'}: the worst row is {w:.1f} % away (B: every row within 5 %)")
    print('ALL BOUNDS HOLD' if all(b['holds'] for b in B.values()) else 'FAILED: '+', '.join(k for k,b in B.items() if not b['holds']))
    json.dump(dict(sealed=sha,test=test,graded=G,apart=sorted(APART&set(N)),bounds=B,klass='B' if w<=5 else 'C',flights=res),open(out,'w'),indent=1)
if __name__=='__main__':
    try: main(sys.argv[1:])
    except Stop as e: sys.exit(f'STOPPED before any figure was printed: {e}')
