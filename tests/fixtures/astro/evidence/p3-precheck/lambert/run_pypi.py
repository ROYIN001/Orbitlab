"""Candidate B: lamberthub 1.0.0 (all solvers; izzo2015 and gooding1990 are the ones of interest)
and pykep 3.1.0's compiled lambert_problem.  -> pypi_results.json
Run with the second environment's python (README.md)"""
import json, glob, importlib.util, inspect, math, sys, warnings
from importlib.metadata import version
import numpy as np
warnings.simplefilter('ignore')
import lamberthub
from lamberthub import ALL_SOLVERS

VERSIONS = {k: version(k) for k in ('lamberthub', 'numpy', 'scipy', 'numba', 'llvmlite')}
VERSIONS['python'] = sys.version.split()[0]

# pykep: `import pykep` fails here (see pykep-install-error.txt); the compiled core is loaded directly.
pk_core = None
try:
    import heyoka  # noqa: F401  (loads the shared libraries the extension links against)
    so = glob.glob(sys.prefix + '/lib/python3.13/site-packages/pykep/core*.so')[0]
    spec = importlib.util.spec_from_file_location('core', so)
    pk_core = importlib.util.module_from_spec(spec); spec.loader.exec_module(pk_core)
    VERSIONS['pykep'] = version('pykep') + ' (core extension loaded directly; package import fails)'
    VERSIONS['heyoka'] = version('heyoka') + ' (pykep pins 7.10.1, not on PyPI)'
except Exception as ex:
    VERSIONS['pykep_error'] = repr(ex)
try:
    import pykep  # noqa
    VERSIONS['pykep_package_import'] = 'ok'
except Exception as ex:
    VERSIONS['pykep_package_import'] = 'FAILED: ' + repr(ex)[:300]

def fl(a):
    return [float(x) for x in a]

def call(fn):
    try:
        return fn()
    except Exception as ex:
        return dict(exception=type(ex).__name__, message=str(ex)[:200])

def lh(solver, mu, r1, r2, dt, M, prograde, low_path, tight):
    kw = dict(M=M, prograde=prograde, low_path=low_path)
    if tight:
        kw.update(maxiter=200, atol=1e-13, rtol=1e-13)
    v1, v2 = solver(mu, np.array(r1), np.array(r2), dt, **kw)[:2]
    return dict(v1=fl(v1), v2=fl(v2))

problems = json.load(open('cases.json'))
res = {}
names = [s.__name__ for s in ALL_SOLVERS]
VERSIONS['lamberthub_solvers'] = names
VERSIONS['lamberthub_signatures'] = {s.__name__: str(inspect.signature(getattr(s, 'py_func', s))) for s in ALL_SOLVERS}
for p in problems:
    out = {}
    Ms = (0,) if p['group'] == 'audit' else (0, 1, 2, 3)
    for s in ALL_SOLVERS:
        nm = s.__name__
        for tight in (False, True):
            if tight and nm not in ('izzo2015', 'gooding1990'):
                continue
            for prograde in (True, False):
                for M in Ms:
                    for low in ((True,) if M == 0 else (True, False)):
                        key = 'lh.%s.%s|%s|%d|%s' % (nm, 'tight' if tight else 'default', 'T' if prograde else 'F', M, 'low' if low else 'high')
                        out[key] = call(lambda: lh(s, p['mu'], p['r1'], p['r2'], p['dt'], M, prograde, low, tight))
    if pk_core is not None:
        for cw in (False, True):
            def pk():
                l = pk_core.lambert_problem(r0=p['r1'], r1=p['r2'], tof=p['dt'], mu=p['mu'], cw=cw, multi_revs=3)
                return dict(Nmax=int(l.Nmax), x=fl(l.x), iters=[int(i) for i in l.iters],
                            v1=[fl(v) for v in l.v0], v2=[fl(v) for v in l.v1])
            out['pk|%s' % ('cw' if cw else 'ccw')] = call(pk)
    res[p['id']] = out

odd = {}
p = problems[60]
for name, a, b, dt in (('dt=0', p['r1'], p['r2'], 0.0), ('dt=-100', p['r1'], p['r2'], -100.0), ('r1==r2, dt=5000', p['r1'], p['r1'], 5000.0)):
    odd[name] = {}
    for s in ALL_SOLVERS:
        if s.__name__ in ('izzo2015', 'gooding1990'):
            odd[name][s.__name__] = call(lambda: lh(s, p['mu'], a, b, dt, 0, True, True, False))
    if pk_core is not None:
        odd[name]['pykep'] = call(lambda: dict(v1=fl(pk_core.lambert_problem(r0=a, r1=b, tof=dt, mu=p['mu'], cw=False, multi_revs=0).v0[0])))
json.dump(dict(versions=VERSIONS, results=res, odd_inputs=odd), open('pypi_results.json', 'w'), indent=1)
print(json.dumps(VERSIONS, indent=1)); print(json.dumps(odd, indent=1))
