# Closed forms from the table of task1.md. Each: f(x, L) -> (c list, J rows) with L a math-like namespace.
import math, numpy as np
import mpmath as mp

class DL:  # doubles
    exp=staticmethod(np.exp); sqrt=staticmethod(np.sqrt); atan=staticmethod(np.arctan)
    cos=staticmethod(np.cos); sin=staticmethod(np.sin); pi=math.pi
    num=staticmethod(np.float64)
class ML:  # mpmath
    exp=staticmethod(mp.exp); sqrt=staticmethod(mp.sqrt); atan=staticmethod(mp.atan)
    cos=staticmethod(mp.cos); sin=staticmethod(mp.sin)
    pi=None
    num=staticmethod(lambda v: mp.mpf(v))

BARD_Y=[0.14,0.18,0.22,0.25,0.29,0.32,0.35,0.39,0.37,0.58,0.73,0.96,1.34,2.10,4.39]
KO_Y=[0.1957,0.1947,0.1735,0.1600,0.0844,0.0627,0.0456,0.0342,0.0323,0.0235,0.0246]
KO_U=[4,2,1,0.5,0.25,0.167,0.125,0.1,0.0833,0.0714,0.0625]
OS_Y=[0.844,0.908,0.932,0.936,0.925,0.908,0.881,0.850,0.818,0.784,0.751,0.718,0.685,0.658,0.628,0.603,0.580,0.558,0.538,0.522,0.506,0.490,0.478,0.467,0.457,0.448,0.438,0.431,0.424,0.420,0.414,0.411,0.406]
MEYER_Y=[34780,28610,23650,19630,16370,13720,11540,9744,8261,7030,6005,5147,4427,3820,3307,2872]

def rosen(x,L):
    return [10*(x[1]-x[0]**2), x[0]], [[-20*x[0],10],[1,0]]
def powell(x,L):
    s5=L.sqrt(L.num(5)); s10=L.sqrt(L.num(10))
    c=[x[0]+10*x[1], s5*(x[2]-x[3]), (x[1]-2*x[2])**2, s10*(x[0]-x[3])**2]
    J=[[1,10,0,0],[0,0,s5,-s5],[0,2*(x[1]-2*x[2]),-4*(x[1]-2*x[2]),0],[2*s10*(x[0]-x[3]),0,0,-2*s10*(x[0]-x[3])]]
    return c,J
def bard(x,L):
    c=[];J=[]
    for i in range(1,16):
        u=i; v=16-i; w=min(u,v); q=v*x[1]+w*x[2]
        c.append(x[0]+u/q); J.append([1,-u*v/q**2,-u*w/q**2])
    return c,J
def ko(x,L):
    c=[];J=[]
    for uu in KO_U:
        u=L.num(uu); nu=u*u+u*x[1]; de=u*u+u*x[2]+x[3]
        c.append(x[0]*nu/de); J.append([nu/de, x[0]*u/de, -x[0]*nu*u/de**2, -x[0]*nu/de**2])
    return c,J
def helical(x,L):
    if x[0]==0: return None
    pi = L.pi if L.pi is not None else mp.pi
    th=L.atan(x[1]/x[0])/(2*pi)
    if x[0]<0: th=th+L.num(0.5)
    r2=x[0]**2+x[1]**2; r=L.sqrt(r2)
    c=[10*(x[2]-10*th), 10*(r-1), x[2]]
    J=[[100*x[1]/(2*pi*r2), -100*x[0]/(2*pi*r2), 10],[10*x[0]/r,10*x[1]/r,0],[0,0,1]]
    return c,J
def osborne(x,L):
    c=[];J=[]
    for i in range(1,34):
        t=10*(i-1); e4=L.exp(-t*x[3]); e5=L.exp(-t*x[4])
        c.append(x[0]+x[1]*e4+x[2]*e5); J.append([1,e4,e5,-t*x[1]*e4,-t*x[2]*e5])
    return c,J
def meyer(x,L):
    c=[];J=[]
    for i in range(1,17):
        t=45+5*i; e=L.exp(x[1]/(t+x[2]))
        c.append(x[0]*e); J.append([e, x[0]*e/(t+x[2]), -x[0]*e*x[1]/(t+x[2])**2])
    return c,J
def brown(x,L):
    return [x[0],x[1],x[0]*x[1]], [[1,0],[0,1],[x[1],x[0]]]
R=6378137; GM=L_GM=3.986004418e14; OM=7.292115e-5
def circle(x,L):
    a,ph,be=x; c=[];J=[]
    Rr=L.num(R); gm=L.num(GM); om=L.num(OM)
    nn=L.sqrt(gm/a**3)
    for k in range(91):
        t=60*k; psi=ph+(nn-om)*t
        rho=L.sqrt(a*a+Rr*Rr-2*a*Rr*L.cos(psi))
        dpsi=-L.num(1.5)*nn*t/a
        c.append(rho+be)
        J.append([(a-Rr*L.cos(psi)+a*Rr*L.sin(psi)*dpsi)/rho, a*Rr*L.sin(psi)/rho, 1])
    return c,J

def make_model(f, y, sigma=1.0, calls=None):
    def model(x, want):
        if calls is not None: calls.append(want)
        x=[np.float64(v) for v in x]
        with np.errstate(all='ignore'): o=f(x,DL)
        if o is None: return None
        c,J=o
        with np.errstate(all='ignore'):
            r=[float((yi-ci)/sigma) for yi,ci in zip(y,c)]
            out=dict(residuals=r)
            if want: out['partials']=[float(v)/sigma for row in J for v in row]
        return out
    return model

def mp_ref(f, y, sigma, x0, digits=50):
    """Gauss-Newton in many digits, step halved while it raises the cost, to a size under 1e-30."""
    mp.mp.dps=digits
    x=[mp.mpf(v) for v in x0]; n=len(x); y=[mp.mpf(v) for v in y]; sg=mp.mpf(sigma)
    def at(x):
        o=f(x,ML)
        c,J=o
        r=mp.matrix([(yi-ci)/sg for yi,ci in zip(y,c)])
        A=mp.matrix([[mp.mpf(v)/sg for v in row] for row in J])
        return r,A
    for it in range(400):
        r,A=at(x); cost=sum(v*v for v in r)
        N=A.T*A; C=N**-1; d=C*(A.T*r)
        size=max(abs(d[i])/mp.sqrt(C[i,i]) for i in range(n))
        if size<mp.mpf('1e-30'): break
        h=mp.mpf(1)
        while True:
            xn=[x[i]+h*d[i] for i in range(n)]
            rn,_=at(xn)
            if sum(v*v for v in rn)<=cost or h<mp.mpf('1e-40'): break
            h/=2
        x=xn
    sig=[mp.sqrt(C[i,i]) for i in range(n)]
    d=[mp.sqrt(sum(A[i,j]**2 for i in range(A.rows))) for j in range(n)]
    Bm=mp.matrix(A.rows,n)
    for i in range(A.rows):
        for j in range(n): Bm[i,j]=A[i,j]/d[j]
    ev=mp.eigsy(Bm.T*Bm, eigvals_only=True)
    cond=mp.sqrt(max(ev)/min(ev))
    g=A.T*r
    grad=max(abs(g[j])/(d[j]*mp.sqrt(cost) if cost>0 else 1) for j in range(n))
    return dict(x=x,sig=sig,C=C,cost=cost,cond=cond,it=it,grad=grad)

def measures(res, ref):
    n=len(ref['x'])
    mx=max(abs(mp.mpf(res['x'][i])-ref['x'][i])/ref['sig'][i] for i in range(n))
    out=dict(x=float(mx))
    if all(math.isfinite(v) for v in res['sigmas']):
        out['sigma']=float(max(abs(mp.mpf(res['sigmas'][i])/ref['sig'][i]-1) for i in range(n)))
        out['cov']=float(max(abs(mp.mpf(res['covariance'][i*n+k])-ref['C'][i,k])/(ref['sig'][i]*ref['sig'][k]) for i in range(n) for k in range(n)))
        out['cond']=float(abs(mp.mpf(res['condition'])/ref['cond']-1))
    cr=ref['cost'] if ref['cost']>=1 else mp.mpf(1)
    out['cost']=float(abs(mp.mpf(res['cost'])-ref['cost'])/cr)
    return out
