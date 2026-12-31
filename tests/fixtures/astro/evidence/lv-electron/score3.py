"""The third exam of the Electron ascent (RULE-3.md), scored once. The rows, the measure and E1 to E7 are score2.py's own, unchanged, on ten flights; this adds E8.
usage: score3.py SEALED NEW SIX BASE OLD MISSIONS --sealed SHA256 [--test] [--out result-3.json]
  SEALED    {F..: {rows: [[t s on the overlay's clock, km/h, km], ...], events: [{event, t}, ...]}}. Its sha256 must be the one given, which RULE-3.md prints before the opening.
            A file with a field that shifts the clock stops the scorer: the times are the overlay's own, read on every still.
  NEW SIX BASE   as in score2.py: the frozen method in point mass and in six-DOF, and the app of main 1fdf8023.
  OLD       the point-mass flights of F64 and F99 on the version of the second exam (c881b6cc).
E8  the height at the second cut-off: the reading nearest the flight's own cut-off, within 3 s, beside the model's height at its own second cut-off. The mean of |model / flight - 1|
    over the flights that show both at most 8 %, and F64 and F99, where they show it, each strictly nearer than OLD. In six-DOF the mean alone.
"""
import json,sys,hashlib,importlib.util,os
import numpy as np
spec=importlib.util.spec_from_file_location('score2',os.path.join(os.path.dirname(os.path.abspath(__file__)),'score2.py'));s2=importlib.util.module_from_spec(spec);spec.loader.exec_module(s2)
PAIR,NEAR,MOST=('F64','F99'),3.,8.
def height(m):
    if m['seco'] is None: return None
    return float(np.interp(m['seco'],m['T'][:,0],m['T'][:,2]))
def main(a):
    get=lambda k:a[a.index(k)+1] if k in a else None
    sha,out,test=get('--sealed'),get('--out') or 'result-3.json','--test' in a
    files=[x for i,x in enumerate(a) if not x.startswith('--') and (i==0 or a[i-1] not in('--out','--sealed'))]
    sealed,new,six,base,old,mis=files
    H=json.load(open(sealed));N=sorted(H,key=s2.num)
    for n in N:
        k=[k for k in H[n] if 'shift' in k or 'lag' in k or 'offsets' in k]
        if k and not test: raise s2.Stop(f'{n}: a clock field {k}')
    if not test and hashlib.sha256(open(sealed,'rb').read()).hexdigest()!=sha: raise s2.Stop('the sealed file is not the one of RULE-3.md')
    # E8 is worked out, and every file of it read, before a figure is printed
    W={'new':s2.flights(new,'pointMass',N),'six-DOF':s2.flights(six,'sixDof',N),'old':s2.flights(old,'pointMass',[n for n in PAIR if n in N])}
    X={t:{n:s2.flown(x) for n,x in D.items()} for t,D in W.items()};L=[]
    for n in N:
        A,ev,_,_=s2.reading(n,H[n]);t=ev.get('seco')
        if t is None or not len(A): continue
        i=int(np.argmin(abs(A[:,0]-t)))
        if abs(A[i,0]-t)<=NEAR: L.append((n,float(A[i,2])))
    s2.SEALED,s2.EXAM,s2.APART=sha,10,set()
    s2.main([sealed,new,six,base,mis,'--out',out]+(['--test'] if test else []))
    R=json.load(open(out));far=lambda t,n,h:100*abs(height(X[t][n])/h-1) if height(X[t][n]) is not None else float('inf')
    print('\nE8, the height at the second cut-off, km');E={}
    for n,h in L:
        E[n]={'flight':h/1e3,**{t:None if height(X[t][n]) is None else height(X[t][n])/1e3 for t in X if n in X[t]},'off':far('new',n,h),'off6':far('six-DOF',n,h)}
        print(f"{n:5} flight {h/1e3:6.1f}  "+'  '.join(f'{t} {v:6.1f}' for t,v in E[n].items() if t in X and v is not None)+f"  off {E[n]['off']:.1f} %")
    if not L: raise s2.Stop('no flight shows the height at its second cut-off')
    mean=lambda k:float(np.mean([e[k] for e in E.values()]));pair={n:(far('new',n,h),far('old',n,h)) for n,h in L if n in PAIR}
    ok=mean('off')<=MOST and all(x<y for x,y in pair.values())
    print(f"E8       {'holds' if ok else 'FAILS'}  {mean('off'):.3f} % over {len(L)} flights (at most {MOST:.0f}); "+', '.join(f'{n} {x:.1f} % for {y:.1f} before' for n,(x,y) in pair.items()))
    ok6=mean('off6')<=MOST;print(f"six-DOF E8 {'holds' if ok6 else 'FAILS'}  {mean('off6'):.3f} %")
    R['bounds']['E8']={'holds':bool(ok),'result':mean('off')};R['bounds']['six-DOF E8']={'holds':bool(ok6),'result':mean('off6')};R['e8']=E;json.dump(R,open(out,'w'),indent=1)
    bad=[k for k,b in R['bounds'].items() if not b['holds']];print('\nWITH E8: '+('ALL BOUNDS HOLD' if not bad else 'FAILED: '+', '.join(bad)))
if __name__=='__main__':
    try: main(sys.argv[1:])
    except s2.Stop as e: sys.exit(f'STOPPED: {e}')
