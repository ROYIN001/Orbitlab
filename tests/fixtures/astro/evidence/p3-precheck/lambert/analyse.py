"""Measures every candidate answer against the mpmath catalogue and with the
mpmath Kepler step.  -> analysis_rows.json  (one row per candidate call)"""
import json, math, time
from multiprocessing import Pool
from mpmath import mp, mpf
from common import kepler_residual, vdiff

P = {p['id']: p for p in json.load(open('cases.json'))}
C = json.load(open('mp_catalogue.json'))
OK = json.load(open('orekit_results.json'))
PY = json.load(open('pypi_results.json'))

def finite(v):
    return v is not None and all(isinstance(x, float) and math.isfinite(x) for x in v)

def measure(job):
    cand, pid, req, ans = job
    p = P[pid]; cat = C[pid]
    row = dict(cand=cand, pid=pid, req=req)
    if ans == 'null':
        row['kind'] = 'null'; return row
    if 'exception' in ans:
        row['kind'] = 'exception'; row['exception'] = ans['exception']; row['message'] = ans['message']; return row
    v1 = ans['v1']; v2 = ans.get('v2')
    if not finite(v1):
        row['kind'] = 'nan'; return row
    row['kind'] = 'answer'
    if 'x' in ans: row['x'] = ans['x']
    row['v1'] = v1
    # distance to every mp solution of this problem
    best = None; dists = {}
    for key, e in cat.items():
        if e['status'] != 'ok': continue
        d = vdiff(v1, e['v1'])
        dists[key] = float(d)
        if best is None or d < best[1]: best = (key, d)
    row['dists'] = dists
    if best:
        row['nearest'] = best[0]; row['nearest_dv1'] = float(best[1])
        if v2 is not None and finite(v2):
            row['nearest_dv2'] = float(vdiff(v2, cat[best[0]]['v2']))
    try:
        if max(abs(x) for x in v1) > 1e12:
            raise ValueError('absurd velocity, not propagated')
        dr, dv = kepler_residual(p['mu'], p['r1'], v1, p['dt'], p['r2'], v2 if (v2 is not None and finite(v2)) else None)
        row['kepler_dr'] = float(dr); row['kepler_dv'] = float(dv) if dv is not None else None
    except Exception as ex:
        row['kepler_error'] = repr(ex)[:200]
    return row

jobs = []
for pid, r in OK['results'].items():
    for key, ans in r.items():
        if '|' not in key: continue
        cls, flag, n = key.split('|')
        jobs.append(('orekit.' + ('IodLambert' if cls == 'iod' else 'LambertSolver'), pid, dict(flag=flag, N=int(n)), ans))
for pid, r in PY['results'].items():
    for key, ans in r.items():
        if key.startswith('lh.'):
            name, flag, M, low = key.split('|')
            jobs.append((name, pid, dict(flag=flag, N=int(M), path=low), ans))
        else:
            cw = key.split('|')[1]
            flag = 'F' if cw == 'cw' else 'T'
            if 'exception' in ans:
                jobs.append(('pykep', pid, dict(flag=flag, N=None), ans)); continue
            for i in range(len(ans['v1'])):
                N = (i + 1) // 2
                jobs.append(('pykep', pid, dict(flag=flag, N=N, index=i, path=None if i == 0 else ('left' if i % 2 else 'right'), Nmax=ans['Nmax']),
                             dict(v1=ans['v1'][i], v2=ans['v2'][i], x=ans['x'][i])))
            # slots beyond Nmax: pykep says so through Nmax
            for N in range(ans['Nmax'] + 1, 4):
                for path in ('left', 'right'):
                    jobs.append(('pykep', pid, dict(flag=flag, N=N, path=path, Nmax=ans['Nmax']), 'null'))

if __name__ == '__main__':
    t0 = time.time()
    with Pool(4) as pool:
        rows = pool.map(measure, jobs, chunksize=50)
    json.dump(rows, open('analysis_rows.json', 'w'))
    print(len(rows), 'rows in %.0f s' % (time.time() - t0))
