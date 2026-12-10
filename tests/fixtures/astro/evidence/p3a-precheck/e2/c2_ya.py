"""Claim 2: the eccentric closed form in the plan's convention (relmp.ya, regular at e = 0) and the paper's form as
recalled (relmp.ya_paper, explicit anomaly and e) against the exact linearization: 33 (family, e) pairs x 5 start
anomalies x 8 dt = 1320 cases.  Also: the paper's closed-form inverse at theta0 times the paper's matrix at theta0."""
import sys
from multiprocessing import Pool
from relmp import *
import grid
FR = ['10s', '100s', '1000s', 0.25, 0.5, 1, 2.3, 5]
OR = grid.orientations()
def work(job):
    name, mu, kind, size, e, nu = job
    a = grid.semi_major(kind, size, e)
    inc, raan, argp = OR[(name, e)]
    r0, v0 = elements_to_state(mu, a, e, inc, raan, argp, mp.radians(nu))
    n = mp.sqrt(mu/a**3); P = 2*mp.pi/n
    res = []
    for f in FR:
        dt = mpf(f[:-1]) if isinstance(f, str) else f*P
        r1, v1 = step(mu, r0, v0, dt)
        E = exact_lin(mu, r0, v0, dt)
        Y = ya(mu, r0, v0, r1, v1, dt)
        Yp, (Pinv, th0, ee) = ya_paper(mu, r0, v0, r1, v1, dt)
        res.append((str(f), [float(mp.log10(max(x, mpf(10)**-200))) for x in scaled_err(Y, E, n)],
                    [float(mp.log10(max(x, mpf(10)**-200))) for x in scaled_err(Yp, E, n)],
                    float(mp.log10(max(max(block_err(Y, E)), mpf(10)**-200)))))
    # the paper's inverse at theta0: Phi(theta0, J = 0) Pinv = I ?
    rho0 = 1+ee*mp.cos(th0); s = rho0*mp.sin(th0); c = rho0*mp.cos(th0)
    sp = mp.cos(th0)+ee*mp.cos(2*th0); cp = -(mp.sin(th0)+ee*mp.sin(2*th0)); z = mpf(0)
    Phi0 = [[mpf(1), -c*(1+1/rho0), s*(1+1/rho0), z], [z, s, c, mpf(2)], [z, 2*s, 2*c-ee, mpf(3)], [z, sp, cp, -3*ee*s/rho0**2]]
    I4 = mm(Phi0, Pinv)
    inv_defect = float(mp.log10(max(max(abs(I4[i][j]-(1 if i == j else 0)) for i in range(4) for j in range(4)), mpf(10)**-200)))
    return (name, e, nu, res, inv_defect)
if __name__ == '__main__':
    jobs = [(name, mu, kind, size, e, nu) for name, mu, kind, size, es in grid.FAMILIES for e in es for nu in grid.NUS]
    with Pool(4) as pool:
        out = pool.map(work, jobs, chunksize=4)
    print('Form A (time in units of 1/n, floor 1), log10 of the worst of the four blocks; worst over 5 start anomalies; columns are dt')
    print('family | e | form | ' + ' | '.join(f if isinstance(f, str) else f'{f} rev' for f in FR) + ' | paper inverse at theta0: log10 |Phi0 Pinv - I|')
    tot = {'plan': -999.0, 'paper': -999.0, 'unfloored': -999.0}; ncase = 0
    for name, mu, kind, size, es in grid.FAMILIES:
        for e in es:
            rows = [o for o in out if o[0] == name and o[1] == e]
            wp = [-999.0]*len(FR); wq = [-999.0]*len(FR)
            for o in rows:
                for k, (f, a, b, u) in enumerate(o[3]):
                    wp[k] = max(wp[k], max(a)); wq[k] = max(wq[k], max(b)); tot['unfloored'] = max(tot['unfloored'], u); ncase += 1
            tot['plan'] = max(tot['plan'], max(wp)); tot['paper'] = max(tot['paper'], max(wq))
            print(f'{name} | {e} | plan  | ' + ' | '.join(f'{x:.1f}' for x in wp) + ' |')
            print(f'{name} | {e} | paper | ' + ' | '.join(f'{x:.1f}' for x in wq) + f' | {max(o[4] for o in rows):.1f}')
    print()
    print('cases:', ncase)
    print(f'worst log10 over all cases: plan\'s form {tot["plan"]:.1f}; paper\'s form as recalled {tot["paper"]:.1f}')
    print(f'worst log10 with the plain "over the block\'s largest entry" (no floor), plan\'s form: {tot["unfloored"]:.1f}')
