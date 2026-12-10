"""Claim 4: relativeState and absoluteState in doubles against many digits, and the two round trips; then the wrong
variants (a round trip cannot see a convention that is wrong in both directions)."""
import json, os, math
from collections import defaultdict
from mpmath import mp, mpf
import relmp as R
import reld
mp.dps = 60
OUT = os.environ['P3_OUT']
cases = json.load(open(os.path.join(OUT, 'c4_cases.json'))); node = json.load(open(os.path.join(OUT, 'c4_node.json')))
def d3(a, b, k=0): return float(mp.sqrt(sum((mpf(a[k+i])-mpf(b[k+i]))**2 for i in range(3))))
def ulp(x): return math.ulp(x)
rat = defaultdict(float)
agg = defaultdict(lambda: defaultdict(float)); var = defaultdict(lambda: defaultdict(float))
for c, nd in zip(cases, node):
    t = c['t']; rt = [mpf(x) for x in t[:3]]; vt = [mpf(x) for x in t[3:]]
    ch = c['chaser']
    rel_ref = R.relative_state(rt, vt, [mpf(x) for x in ch[:3]], [mpf(x) for x in ch[3:]])
    ra, va = R.absolute_state(rt, vt, [mpf(x) for x in c['rel']]); abs_ref = ra+va
    key = (c['target'], c['sep'])
    Rt = math.hypot(*t[:3]); Vt = math.hypot(*t[3:])
    a = agg[key]; a['ulp_r'] = max(a['ulp_r'], ulp(Rt)); a['ulp_v'] = max(a['ulp_v'], ulp(Vt))
    om = float(R.norm(R.cross(rt, vt))/R.dot(rt, rt))
    sep = float(mp.sqrt(sum(x*x for x in rel_ref[:3])))
    vscale = om*sep + d3(ch, t, 3)
    py_rel = reld.relative_state(t[:3], t[3:], ch[:3], ch[3:]); pa = reld.absolute_state(t[:3], t[3:], c['rel']); py_abs = pa[0]+pa[1]
    py_rar = reld.relative_state(t[:3], t[3:], pa[0], pa[1]); pb = reld.absolute_state(t[:3], t[3:], py_rel); py_ara = pb[0]+pb[1]
    for impl, rel, ab, rar, ara in (('js', nd['rel'], nd['abs'], nd['relAbsRel'], nd['absRelAbs']), ('py', py_rel, py_abs, py_rar, py_ara)):
        for nm, v in (('rel dpos', d3(rel, rel_ref)), ('rel dvel', d3(rel, rel_ref, 3)), ('abs dr', d3(ab, abs_ref)), ('abs dv', d3(ab, abs_ref, 3)),
                      ('rar dpos', d3(rar, c['rel'])), ('rar dvel', d3(rar, c['rel'], 3)), ('ara dr', d3(ara, ch)), ('ara dv', d3(ara, ch, 3))):
            a[impl+' '+nm] = max(a[impl+' '+nm], v)
            steps = v/(ulp(Rt) if nm.split()[1] in ('dpos', 'dr') else ulp(Vt))
            rat[nm+' steps'] = max(rat[nm+' steps'], steps)
            rat[nm] = max(rat[nm], v)
            if nm == 'rel dpos': rat['rel dpos / separation'] = max(rat['rel dpos / separation'], v/sep)
            if nm == 'rel dvel': rat['rel dvel / (omega |rho| + |v_c - v_t|)'] = max(rat['rel dvel / (omega |rho| + |v_c - v_t|)'], v/vscale)
    # wrong variants (Python floats): direct value against many digits, and the round trip of the same wrong pair
    for vn in ('inertial-velocity', 'axes-swapped', 'mean-omega'):
        if vn == 'mean-omega' and 'e 0.3' not in c['target']: continue
        w_rel = reld.relative_state(t[:3], t[3:], ch[:3], ch[3:], vn, c['mu'])
        wa = reld.absolute_state(t[:3], t[3:], c['rel'], vn, c['mu'])
        w_rar = reld.relative_state(t[:3], t[3:], wa[0], wa[1], vn, c['mu'])
        v = var[(vn, c['sep'])]
        for nm, val in (('direct rel dpos', d3(w_rel, rel_ref)), ('direct rel dvel', d3(w_rel, rel_ref, 3)), ('direct abs dr', d3(wa[0]+wa[1], abs_ref)),
                        ('direct abs dv', d3(wa[0]+wa[1], abs_ref, 3)), ('round trip dpos', d3(w_rar, c['rel'])), ('round trip dvel', d3(w_rar, c['rel'], 3))):
            v[nm] = max(v[nm], val)
            v['min '+nm] = min(v.get('min '+nm, float('inf')), val)
cols = ['rel dpos', 'rel dvel', 'abs dr', 'abs dv', 'rar dpos', 'rar dvel', 'ara dr', 'ara dv']
print('worst of 40 random relative states per row; m and m/s; JavaScript on the base (js) and Python floats (py)')
print('rel: relativeState against many digits.  abs: absoluteState against many digits.  rar: rel -> absoluteState -> relativeState against rel.')
print('ara: chaser -> relativeState -> absoluteState against chaser.')
print('target | separation m | one step of a double at |r_t| (m) | at |v_t| (m/s) | ' + ' | '.join('js '+c for c in cols) + ' | py worst pos | py worst vel')
for key in agg:
    a = agg[key]
    print(f'{key[0]} | {key[1]:g} | {a["ulp_r"]:.2e} | {a["ulp_v"]:.2e} | ' + ' | '.join(f'{a["js "+c]:.2e}' for c in cols)
          + f' | {max(a["py "+c] for c in cols[0::2]):.2e} | {max(a["py "+c] for c in cols[1::2]):.2e}')
print()
print('worst over everything (both implementations): absolute, and in steps of a double at that case\'s |r_t| or |v_t|')
for c in cols: print(f'  {c}: {rat[c]:.2e}   = {rat[c+" steps"]:.2f} steps')
print('relativeState alone is accurate RELATIVE to the separation (the subtraction of two close doubles is exact):')
for k in ('rel dpos / separation', 'rel dvel / (omega |rho| + |v_c - v_t|)'): print(f'  worst {k}: {rat[k]:.2e}')
print()
print('WRONG VARIANTS (Python floats), per separation: largest [smallest] over the cases of that separation (mean-omega: the two e = 0.3 targets only; it is omega = n w^ in place of h / r^2)')
print('variant | separation m | relativeState against many digits: dpos m | dvel m/s | absoluteState against many digits: dr m | dv m/s | round trip rel->abs->rel of the same wrong pair: dpos m | dvel m/s')
for key in var:
    v = var[key]
    f = lambda nm: f'{v[nm]:.1e} [{v["min "+nm]:.1e}]'
    print(f'{key[0]} | {key[1]:g} | {f("direct rel dpos")} | {f("direct rel dvel")} | {f("direct abs dr")} | {f("direct abs dv")} | {f("round trip dpos")} | {f("round trip dvel")}')
