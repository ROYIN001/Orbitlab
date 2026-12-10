"""The many-digit largest revolution count of every problem (catalogue: both ways; extra and sample: the own way)
-> $P3_OUT/nmax.json  {pid: {way: {N: count, T: non-dimensional time, margin: T / T_min(count+1) - 1 (negative),
                                   margin_own: T / T_min(count) - 1 (>= 0; absent for count 0)}}}
T_min(N) >= N pi (T_N(x) = T_0(x) + N pi / (1 - x^2)^1.5), and T_min(N) <= T_0(0) + N pi <= (N + 1) pi, so the
count is floor(T / pi) or one less; both candidates are tried with mp_lambert.tmin.
Problems whose vectors are exactly parallel or opposite are included (lambda is defined; the interface says NaN there).
"""
import json, os, time
from multiprocessing import Pool
from e1common import OUT, all_sets
from mpmath import mp, mpf
import mp_lambert as L


def one(job):
    pid, mu, r1, r2, dt, way = job
    with mp.workdps(L.WORK):
        g = L.geometry(r1, r2, way == 'long', normal=[0, 0, 1] if way in ('hz+', 'hz-') else None)
        if g['status'] != 'ok':
            return pid, way, None
        T = mp.sqrt(2 * mpf(mu) / g['s'] ** 3) * mpf(dt)
        lam = g['lam']
        N = int(mp.floor(T / mp.pi))
        tm = {}
        def tmin(n):
            if n not in tm:
                tm[n] = L.tmin(lam, n)[1]
            return tm[n]
        while N >= 1 and T < tmin(N):
            N -= 1
        assert T < tmin(N + 1)
        out = dict(N=N, T=float(T), margin=float(T / tmin(N + 1) - 1))
        if N >= 1:
            out['margin_own'] = float(T / tmin(N) - 1)
    return pid, way, out


if __name__ == '__main__':
    jobs = []
    for name, P, C in all_sets():
        for p in P:
            if name == 'catalogue':
                ways = ('hz+', 'hz-') if p['way'] in ('hz+', 'hz-') else ('short', 'long')
            else:
                ways = (p['way'],)
            for w in ways:
                jobs.append((p['id'], p['mu'], p['r1'], p['r2'], p['dt'], w))
    t0 = time.time()
    with Pool(4) as pool:
        res = pool.map(one, jobs, chunksize=4)
    out = {}
    for pid, way, r in res:
        out.setdefault(pid, {})[way] = r
    json.dump(out, open(os.path.join(OUT, 'nmax.json'), 'w'))
    from collections import Counter
    c = Counter(r['N'] if r else 'none' for _, _, r in res)
    print(len(jobs), 'problem-ways in %.0f s; counts:' % (time.time() - t0), sorted(c.items(), key=lambda t: (isinstance(t[0], str), t[0])))
