"""How good the reference (the difference quotient of exact Kepler steps) is, measured against better things:
(a) the same quotient with steps 1e5 times larger (the truncation error falls as the step squared);
(b) an exact invariant: the inertial transition matrix T1^-1 M T0 must be symplectic;
(c) the group property M(t0->t2) = M(t1->t2) M(t0->t1);
(d) the Kepler step against the folder's second, independent propagation (classical elements, bisection);
(e) dt < 0: closed form backwards times closed form forwards = identity; exact linearization backwards = closed form;
(f) a hyperbolic target (e = 1.5): the closed form against the exact linearization (the product returns NaN there by contract)."""
import numpy as np
from relmp import *
rng = np.random.default_rng(20261209)
def Tmat(r, v):
    rh, s, w = rsw(r, v); C = [rh, s, w]
    om = scl(1/dot(r, r), cross(r, v))
    Om = [[0, -om[2], om[1]], [om[2], 0, -om[0]], [-om[1], om[0], 0]]
    CO = mm(C, Om)
    T = [[mpf(0)]*6 for _ in range(6)]
    for i in range(3):
        for j in range(3):
            T[i][j] = C[i][j]; T[i+3][j+3] = C[i][j]; T[i+3][j] = -CO[i][j]
    return T
def inv(M):
    return (mp.matrix(M)**-1).tolist()
def symp_defect(Phi):
    Jm = [[mpf(0)]*6 for _ in range(6)]
    for i in range(3): Jm[i][i+3] = mpf(1); Jm[i+3][i] = mpf(-1)
    Pt = [[Phi[j][i] for j in range(6)] for i in range(6)]
    D = mm(Pt, mm(Jm, Phi))
    return max(abs(D[i][j]-Jm[i][j]) for i in range(6) for j in range(6))
sample = [(MU_E, 6778e3, 0.0, 0.0, 0.25), (MU_E, 6778e3, 1e-8, 1.0, 1), (MU_E, 6778e3, 0.1, 2.356, 5), (MU_E, 6778e3, 0.9, 3.14159, 1),
          (MU_E, 6778e3, 0.9, 0.0, 5), (MU_E, 42164e3*(1-0.728312), 0.728312, 4.712, 2.3), (MU_M, 1838e3, 0.3, 1.047, 0.5),
          (MU_M, 1838e3, 0.5, 0.0, '10s'), (MU_M, 2500e3, 0.5, 3.0, 5), (MU_E, 42164e3, 0.0, 0.0, '10s')]
print('mu | perigee radius (m) | e | start anomaly | dt | (a) quotient: step x 1e5 against step | (b) symplectic defect | (c) group | (d) Kepler step, two methods (relative) | (e1) back.forward - I | (e2) exact back vs closed')
for mu, rp, e, nu, f in sample:
    a = rp/(1-e)
    inc, raan, argp = [float(x) for x in rng.uniform(0.1, 3.0, 3)]
    r0, v0 = elements_to_state(mu, a, e, inc, raan, argp, nu)
    P = period(mu, a)
    dt = mpf(f[:-1]) if isinstance(f, str) else f*P
    E = exact_lin(mu, r0, v0, dt)
    E2 = exact_lin(mu, r0, v0, dt, D_POS*10**5, D_VEL*10**5)
    qa = max(block_err(E2, E))
    r1, v1 = step(mu, r0, v0, dt)
    Phi = mm(inv(Tmat(r1, v1)), mm(E, Tmat(r0, v0)))
    # scale to a dimensionless symplectic matrix: lengths by |r0|, times by 1/n
    L = norm(r0); Tn = mp.sqrt(mpf(a)**3/mu)
    for i in range(6):
        for j in range(6):
            si = L if i < 3 else L/Tn; sj = L if j < 3 else L/Tn
            Phi[i][j] = Phi[i][j]*sj/si
    qb = symp_defect(Phi)
    tm = dt*mpf('0.37')
    rm, vm = step(mu, r0, v0, tm)
    Ea = exact_lin(mu, r0, v0, tm); Eb = exact_lin(mu, rm, vm, dt-tm)
    qc = max(block_err(mm(Eb, Ea), E))
    rc, vc = K.classical_check(mu, r0, v0, dt)
    with mp.workdps(60):
        qd = max(norm(sub(rc, r1))/norm(r1), norm(sub(vc, v1))/norm(v1))
    Yf = ya(mu, r0, v0, r1, v1, dt)
    Yb = ya(mu, r1, v1, r0, v0, -dt)
    I6 = mm(Yb, Yf)
    qe1 = max(abs(I6[i][j]-(1 if i == j else 0))*( (1 if (i < 3) == (j < 3) else (1/Tn if i < 3 else Tn)) ) for i in range(6) for j in range(6))
    Eback = exact_lin(mu, r1, v1, -dt)
    qe2 = max(block_err(Yb, Eback))
    print(f'{S(mu,10)} | {rp:.0f} | {e} | {nu} | {f if isinstance(f, str) else str(f)+" rev"} | {S(qa)} | {S(qb)} | {S(qc)} | {S(qd)} | {S(qe1)} | {S(qe2)}')
print()
print('(f) hyperbolic target, mu Earth, perigee 7000 km, e = 1.5, generic orientation: closed form against exact linearization, Form A per block')
a = 7000e3/(1-1.5)
for nu, dt in [(-1.2, 600), (0.0, 1800), (0.5, 3600), (-2.0, 20000)]:
    r0, v0 = elements_to_state(MU_E, a, 1.5, 0.7, 1.3, 2.1, nu)
    r1, v1 = step(MU_E, r0, v0, dt)
    print('  start anomaly', nu, 'rad, dt', dt, 's:', [S(x) for x in block_err(ya(MU_E, r0, v0, r1, v1, dt), exact_lin(MU_E, r0, v0, dt))])
