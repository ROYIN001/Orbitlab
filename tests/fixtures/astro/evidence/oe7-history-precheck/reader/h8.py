"""H8 and H9: the throwaway historyOf (app's reader and SGP4, from h8-js.json) against the same method on the sgp4 package's states, 50 digits."""
import json, sys
sys.path.insert(0, '/home/claude/p3/e6-reader')
from mpmath import mp, mpf
from sgp4.api import Satrec, WGS72
import sgp4
import h1 as H

mp.dps = 50
js = json.load(open('/home/claude/p3/e6-reader/h8-js.json'))

def num(x):
    return float(x) if isinstance(x, str) else x

def flat(st):
    return [st['r']['x'], st['r']['y'], st['r']['z'], st['v']['x'], st['v']['y'], st['v']['z']]

def fig(d):
    return dict(differences=d['differences'], mean=d['mean'], covariance=d['covariance'], sigmas=d['sigmas'],
                aboutZero=d['aboutZero'], zeroSigmas=d['zeroSigmas'], size=d['size'])

print('sgp4 package', sgp4.__version__)
rows = {}
for h in js:
    sats = [Satrec.twoline2rv(a, b, WGS72) for a, b in h['lines']]
    new = sats[-1]
    jd, fr = new.jdsatepoch, new.jdsatepochF
    states = []
    for s in sats:
        e, r, v = s.sgp4(jd, fr)
        assert e == 0
        states.append([x * 1e3 for x in r] + [x * 1e3 for x in v])
    # ages from the package's epochs, at 50 digits
    ages = [float((mpf(jd) - mpf(s.jdsatepoch)) + (mpf(fr) - mpf(s.jdsatepochF))) for s in sats[:-1]]
    eps = [(s.jdsatepoch, s.jdsatepochF) for s in sats]
    app = h['epochs']
    dfrac = max(abs((mpf(a[0]) + mpf(a[1])) - (mpf(p[0]) + mpf(p[1]))) for a, p in zip(app, eps))
    one = float(mpf(app[-1][0] + app[-1][1]) - (mpf(app[-1][0]) + mpf(app[-1][1])))
    print(f"{h['name']}: method {sats[0].method!r}; app epoch less package epoch, largest {float(dfrac):.1e} d = {float(dfrac) * 86400:.1e} s; "
          f"the newest epoch as one double is off by {one:.2e} d = {one * 86400e6:.2f} microseconds")
    for label in ('all', 'week'):
        idx = [i for i in range(len(sats) - 1) if label == 'all' or ages[i] <= 7]
        ref = H.exact([states[i] for i in idx], states[-1])
        for time in ('parts', 'double', 'mixed'):
            run = h['runs'][f'{time}:{label}']
            assert run['used'] == idx, (run['used'], idx)
            got = fig(run['scatter'])
            m = H.measures(got, ref, len(idx))
            st = flat(run['state'])
            m['dist'] = float(mp.sqrt(sum((mpf(st[i]) - mpf(states[-1][i])) ** 2 for i in range(3))))
            m['speed'] = float(mp.sqrt(sum((mpf(st[i]) - mpf(states[-1][i])) ** 2 for i in range(3, 6))))
            m['ages'] = max(abs(a - ages[i]) for a, i in zip(run['ages'], idx))
            # the carried states themselves, as a distance, for information
            m['carried'] = max(float(mp.sqrt(sum((mpf(flat(s)[k]) - mpf(states[i][k])) ** 2 for k in range(3)))) for s, i in zip(run['states'], idx))
            rows[(h['name'], label, time)] = m
            if time == 'parts':
                print(f"  {label}: n={len(idx)} ref sigmas about the mean {[f'{float(x):.4g}' for x in ref['sigmas']]} size {float(ref['size']):.2e}")

cols = ['ages', 'dist', 'speed', 'sigma', 'zeroSigma', 'block', 'zeroBlock', 'mean', 'size', 'carried']
bounds = dict(ages=1e-10, dist=1e-4, speed=1e-7, sigma=2e-8, zeroSigma=2e-8, block=4e-8, zeroBlock=4e-8, mean=4e-8)
print()
print('history label time'.ljust(34), ' '.join(f'{c:>9}' for c in cols))
print('bound (H8, and H9 the same)'.ljust(34), ' '.join(f'{bounds[c]:9.1e}' if c in bounds else '         ' for c in cols))
for k, m in rows.items():
    out = [c for c in bounds if m[c] > bounds[c]]
    print(' '.join(k).ljust(34), ' '.join(f'{m[c]:9.1e}' for c in cols), ' OUTSIDE ' + ','.join(out) if out else '')
print()
for label in ('all', 'week'):
    for time in ('parts', 'double', 'mixed'):
        w = {c: max(m[c] for k, m in rows.items() if k[1] == label and k[2] == time) for c in cols}
        out = [c for c in bounds if w[c] > bounds[c]]
        print(f'worst of three, {label} {time}'.ljust(34), ' '.join(f'{w[c]:9.1e}' for c in cols), ' OUTSIDE ' + ','.join(out) if out else ' inside')
json.dump({' '.join(k): m for k, m in rows.items()}, open('/home/claude/p3/e6-reader/h8-out.json', 'w'), indent=1)
