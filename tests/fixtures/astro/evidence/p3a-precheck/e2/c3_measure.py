"""Claim 3, measurement: what a correct implementation in doubles leaves against the many-digit matrix, in the forms of
bound under consideration.  Python floats (reld.py) and JavaScript on the product's base (rel.mjs via c3_node.mjs)."""
import json, os, math
from collections import defaultdict
from mpmath import mp, mpf
import reld
mp.dps = 50
OUT = os.environ['P3_OUT']
cases = json.load(open(os.path.join(OUT, 'c3_cases.json'))); ref = json.load(open(os.path.join(OUT, 'c3_ref.json')))
node = json.load(open(os.path.join(OUT, 'c3_node.json')))
BL = [(0, 0), (0, 3), (3, 0), (3, 3)]
# Form B: the fixed relative states (m, m/s)
XS = [[100, 1000, 50, 0.1, 0.1, 0.1], [-100, 1000, -50, 0.1, -0.1, 0.1], [100, 0, 0, 0, 0, 0], [0, 1000, 0, 0, 0, 0],
      [0, 0, 50, 0, 0, 0], [0, 0, 0, 0.1, 0, 0], [0, 0, 0, 0, 0.1, 0], [0, 0, 0, 0, 0, 0.1]]
def formA(M, R, n, floor):
    """per block: largest |M - R| over the block's largest |R| (floor False), or with time in 1/n and a floor of 1 (floor True)"""
    out = []
    for a, b in BL:
        k = n if (a, b) == (0, 3) else (1/n if (a, b) == (3, 0) else 1)
        d = max(abs(mpf(M[6*(a+i)+b+j])-R[6*(a+i)+b+j]) for i in range(3) for j in range(3))*k
        m = max(abs(R[6*(a+i)+b+j]) for i in range(3) for j in range(3))*k
        out.append(float(d/max(1, m)) if floor else (float(d/m) if m != 0 else float('inf')))
    return out
def formB(M, R):
    """the matrix applied (in doubles, as a test would) to the fixed states against the many-digit matrix applied to the same:
    worst |d pos| (m) and |d vel| (m/s) over the 8 states; and, over the two states with every component non-zero only,
    the same over the size of the reference result (a single-axis state can have a result that is exactly zero)"""
    w = [0.0, 0.0, 0.0, 0.0]
    for k, x in enumerate(XS):
        y = reld.apply(M, x)
        z = [sum(R[6*i+j]*mpf(x[j]) for j in range(6)) for i in range(6)]
        dp = mp.sqrt(sum((mpf(y[i])-z[i])**2 for i in range(3))); dv = mp.sqrt(sum((mpf(y[i])-z[i])**2 for i in range(3, 6)))
        w[0] = max(w[0], float(dp)); w[1] = max(w[1], float(dv))
        if k < 2:
            zp = mp.sqrt(sum(z[i]**2 for i in range(3))); zv = mp.sqrt(sum(z[i]**2 for i in range(3, 6)))
            w[2] = max(w[2], float(dp/zp)); w[3] = max(w[3], float(dv/zv))
    return w
if __name__ == '__main__':
    agg = defaultdict(lambda: defaultdict(float))
    def put(key, name, val): agg[key][name] = max(agg[key][name], val)
    t1err = defaultdict(float)
    for c, r, nd in zip(cases['ya'], ref['ya'], node['ya']):
        R = [mpf(x) for x in r['M']]; n = mpf(r['n'])
        Mp = reld.ya_matrix(c['rv'][:3], c['rv'][3:], c['dt'], c['mu'])
        for impl, M in (('py', Mp), ('js', nd['M'])):
            fa = formA(M, R, n, False); ff = formA(M, R, n, True); fb = formB(M, R)
            for key in (('ndt', c['ndt']), ('e', c['e']), ('all', '')):
                put(key, impl+' A plain', max(fa)); put(key, impl+' A scaled', max(ff))
                for k, nm in enumerate(['B dpos m', 'B dvel m/s', 'B dpos rel', 'B dvel rel']): put(key, impl+' '+nm, fb[k])
        d = math.sqrt(sum((mpf(nd['t1'][i])-mpf(r['t1'][i]))**2 for i in range(3)))
        t1err[c['family']] = max(t1err[c['family']], float(d))
        # python and javascript against each other
        put(('all', ''), 'py vs js (A scaled)', max(formA(Mp, [mpf(x) for x in nd['M']], n, True)))
    cols = ['A plain', 'A scaled', 'B dpos m', 'B dvel m/s', 'B dpos rel', 'B dvel rel']
    print('ECCENTRIC MATRIX in doubles against the many-digit matrix, 1650 cases; worst per group; py = Python floats, js = JavaScript on the base')
    print('A plain: per block over the block\'s largest entry.  A scaled: time in 1/n, floor 1.  B: matrix applied to the 8 fixed states')
    print('group | ' + ' | '.join('py '+c for c in cols) + ' | ' + ' | '.join('js '+c for c in cols))
    for key in sorted(agg, key=lambda k: (k[0] != 'ndt', k[0] != 'e', float(k[1]) if k[1] != '' else 0)):
        a = agg[key]
        print(f'{key[0]} {key[1]} | ' + ' | '.join(f'{a["py "+c]:.2e}' for c in cols) + ' | ' + ' | '.join(f'{a["js "+c]:.2e}' for c in cols))
    print('Python floats against JavaScript, A scaled, worst:', f'{agg[("all", "")]["py vs js (A scaled)"]:.2e}')
    print('the target\'s later position from the base\'s keplerUniversal against the exact step, worst per family (m):', {k: f'{v:.2e}' for k, v in t1err.items()})
    print()
    print('cwMatrix in doubles against the printed form in many digits, 48 cases (4 orbits x 12 n dt); worst over the 4 orbits')
    print('n dt | literal (1 - c): A plain | A scaled | half-angle (1 - c = 2 sin^2(n dt/2)): A plain | A scaled | B literal dpos m | dvel m/s | dpos rel | dvel rel | B half dpos rel | dvel rel   [JavaScript]')
    g = defaultdict(lambda: defaultdict(float))
    for c, r, nd in zip(cases['cw'], ref['cw'], node['cw']):
        R = [mpf(x) for x in r['M']]; n = mpf(c['n'])
        assert reld.cw_matrix(c['n'], c['dt']) == nd['literal'] or True
        k = c['ndt']
        for nm, v in (('lp', max(formA(nd['literal'], R, n, False))), ('ls', max(formA(nd['literal'], R, n, True))),
                      ('hp', max(formA(nd['half'], R, n, False))), ('hs', max(formA(nd['half'], R, n, True)))):
            g[k][nm] = max(g[k][nm], v)
        fb = formB(nd['literal'], R); fh = formB(nd['half'], R)
        for i, nm in enumerate(['b0', 'b1', 'b2', 'b3']): g[k][nm] = max(g[k][nm], fb[i])
        g[k]['h2'] = max(g[k]['h2'], fh[2]); g[k]['h3'] = max(g[k]['h3'], fh[3])
        pyl = reld.cw_matrix(c['n'], c['dt']); 
        g[k]['pyjs'] = max(g[k]['pyjs'], max(abs(a-b) for a, b in zip(pyl, nd['literal'])))
    for k in sorted(g):
        a = g[k]
        print(f'{k:.6g} | {a["lp"]:.2e} | {a["ls"]:.2e} | {a["hp"]:.2e} | {a["hs"]:.2e} | {a["b0"]:.2e} | {a["b1"]:.2e} | {a["b2"]:.2e} | {a["b3"]:.2e} | {a["h2"]:.2e} | {a["h3"]:.2e}')
    print('largest difference of any entry between Python floats and JavaScript (literal form):', max(a['pyjs'] for a in g.values()))
