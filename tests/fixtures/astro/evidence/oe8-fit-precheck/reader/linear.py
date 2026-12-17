import numpy as np, mpmath as mp, math
def make_linear(n, m, cond, seed):
    rng=np.random.default_rng(seed)
    U,_=np.linalg.qr(rng.standard_normal((m,n)))
    V,_=np.linalg.qr(rng.standard_normal((n,n)))
    S=np.array([cond**(-k/(n-1)) for k in range(n)])
    A=(U*S)@V.T*math.sqrt(m)
    f=np.array([1e-4**(k/(n-1)) for k in range(n)]); f=f[rng.permutation(n)]
    A=A*f
    t=rng.standard_normal(n)*1e6
    mp.mp.dps=60
    At=[float(sum(mp.mpf(float(A[i,j]))*mp.mpf(float(t[j])) for j in range(n))) for i in range(m)]
    b=np.array(At)
    if m in (n+1,18): b=b+rng.standard_normal(m)
    return A,b
def lin_model(A,b,calls=None,null_at=None,scale=1.0):
    m,n=A.shape
    cnt=[0]
    def model(x,want):
        cnt[0]+=1
        if calls is not None: calls.append(want)
        if null_at is not None and cnt[0]==null_at: return None
        r=(b-A@np.array(x))*scale
        out=dict(residuals=[float(v) for v in r])
        if want: out['partials']=[float(v)*scale for v in A.ravel()]
        return out
    return model
def lin_ref(A,b,digits=80):
    mp.mp.dps=digits
    m,n=A.shape
    Am=mp.matrix([[mp.mpf(float(v)) for v in row] for row in A]); bm=mp.matrix([mp.mpf(float(v)) for v in b])
    N=Am.T*Am; C=N**-1; x=C*(Am.T*bm); r=bm-Am*x
    cost=sum(v*v for v in r)
    sig=[mp.sqrt(C[i,i]) for i in range(n)]
    d=[mp.sqrt(N[j,j]) for j in range(n)]
    G=mp.matrix(n,n)
    for i in range(n):
        for j in range(n): G[i,j]=N[i,j]/(d[i]*d[j])
    ev=mp.eigsy(G,eigvals_only=True)
    cond=mp.sqrt(max(ev)/min(ev))
    return dict(x=[x[i] for i in range(n)],sig=sig,C=C,cost=cost,cond=cond)
