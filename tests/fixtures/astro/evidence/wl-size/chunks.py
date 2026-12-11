# chunks.py <dist-a> <dist-b>: every file of dist/assets by its name without the hash, its size in each build and the change
# (unchanged files are counted, not listed). Evidence of W-L's D-38 table; no test reads it.
import os,re,sys
def scan(d):
    out={}
    for root,_,fs in os.walk(os.path.join(d,'assets')):
        for f in fs:
            p=os.path.join(root,f); rel=os.path.relpath(p,d)
            key=re.sub(r'-[A-Za-z0-9_-]{8}(\.[a-z0-9.]+)$',r'-*\1',rel)
            out.setdefault(key,[]).append(os.path.getsize(p))
    return {k:sum(v) for k,v in out.items()}, {k:len(v) for k,v in out.items()}
(a,na),(b,nb)=scan(sys.argv[1]),scan(sys.argv[2])
rows=[]
for k in sorted(set(a)|set(b)):
    x,y=a.get(k),b.get(k)
    rows.append((k,x,y,(y or 0)-(x or 0)))
tot=0
print(f"{'file':52s} {'base B':>10s} {'head B':>10s} {'change B':>9s}")
for k,x,y,d in sorted(rows,key=lambda r:-abs(r[3])):
    if d==0: continue
    tot+=d
    print(f"{k:52s} {'' if x is None else x:>10} {'' if y is None else y:>10} {d:>+9d}{'  NEW' if x is None else ''}{'  GONE' if y is None else ''}")
print('files',len(a),'->',len(b),'; sum of changes',tot,'B; unchanged files',sum(1 for r in rows if r[3]==0))
