"""OE-7: the covariance of an object's newest element set from the differences of its own earlier sets, as the draft
brief's section 2 words the method: each earlier set is carried to the newest set's epoch by SGP4, its difference from
the newest set's state is taken in the newest set's radial, along-track and cross-track axes, and the covariance of
those differences is formed. This is a reference for the arithmetic and a synthetic check; it follows neither of the
two papers the brief names beyond that sentence, and neither paper was read here.

    python tle_history.py make     writes synthetic histories with a known scatter to $P3_OUT/history/ and prints them
    python tle_history.py check    the method on those files by two SGP4s that share no code: the reference tool's
                                   TLEPropagator (Java) and the sgp4 package 2.27 (Vallado's C++), against what was put in
    python tle_history.py least    how well a sigma comes back from 3 to 30 sets (200 seeded trials each, full precision)
    python tle_history.py bias     an error common to every set, which the differences cannot show

How a history is made (`make`). The truth is one committed element set. For each of N epochs up to two weeks before
it, a set is found, by Newton's method on SGP4 itself, whose SGP4 state at the newest epoch is the truth's state there
plus a draw from a known 6 x 6 covariance; the newest set is found the same way at its own epoch with its own draw.
The sets are written as two-line text, which rounds them (1e-4 deg in the angles, 1e-7 in the eccentricity, 1e-8
revolutions a day in the mean motion). Seed 20261216."""
import json
import sys
from pathlib import Path
import numpy as np
from sgp4.api import Satrec, WGS72
from sgp4 import exporter

HERE = Path(__file__).resolve()
REPO = HERE.parents[5]
import os
OUT = Path(os.environ['P3_OUT']).resolve() / 'history'
SEED = 20261216
TAU = 2 * np.pi


def base_sets():
    """Three committed element sets: the station (near Earth, much drag), a sun-synchronous satellite with an
    eccentricity under 1e-4, and a navigation satellite (SDP4)."""
    iss = (REPO / 'tests/fixtures/gp/iss.tle').read_text().splitlines()
    ver = (REPO / 'tests/fixtures/sgp4/SGP4-VER.TLE').read_text().splitlines()
    def after(tag):
        k = next(i for i, l in enumerate(ver) if l.startswith('#') and tag in l)
        while not ver[k].startswith('1 '): k += 1
        return ver[k][:69], ver[k + 1][:69]
    return {'station': (iss[1][:69], iss[2][:69]), 'sun-synchronous': after('CBERS 2'), 'navigation': after('NAVSTAR 53')}


# the scatter put in: sigmas of position (m) and velocity (m/s) in radial, along-track, cross-track axes, with the
# two correlations an orbit's own motion makes (along-track position with radial velocity, radial position with
# along-track velocity)
SIG = np.array([80.0, 900.0, 60.0, 0.9, 0.08, 0.07])
CORR = np.eye(6); CORR[1, 3] = CORR[3, 1] = -0.9; CORR[0, 4] = CORR[4, 0] = -0.9; CORR[0, 1] = CORR[1, 0] = 0.3; CORR[3, 4] = CORR[4, 3] = 0.3; CORR[0, 3] = CORR[3, 0] = -0.3; CORR[1, 4] = CORR[4, 1] = -0.3
SIGMA_TRUE = np.outer(SIG, SIG) * CORR
assert np.linalg.eigvalsh(SIGMA_TRUE).min() > 0


def axes(x):
    r, v = x[:3], x[3:]
    R = r / np.linalg.norm(r); N = np.cross(r, v); N /= np.linalg.norm(N); T = np.cross(N, R)
    return np.array([R, T, N])


def to_rtn6(d, x):
    """A difference of states in the axes of the state x, the axes held still (position and velocity turned alike)."""
    A = axes(x); return np.concatenate([A @ d[:3], A @ d[3:]])


def from_rtn6(d, x):
    A = axes(x); return np.concatenate([A.T @ d[:3], A.T @ d[3:]])


# ---- SGP4 from numbers (the sgp4 package), in elements that stay regular at a small eccentricity
def sat_of(q, epoch_days, bstar, satnum=99999):
    """q = [mean motion rad/min, e cos w, e sin w, inclination, node, w + M] (Kozai mean motion, radians)."""
    n, ex, ey, inc, node, lam = q
    e = np.hypot(ex, ey); w = np.arctan2(ey, ex) % TAU; m = (lam - w) % TAU
    s = Satrec()
    s.sgp4init(WGS72, 'i', satnum, epoch_days, bstar, 0.0, 0.0, float(e), float(w), float(inc), float(m), float(n), float(node % TAU))
    return s


def state(s, minutes):
    err, r, v = s.sgp4_tsince(float(minutes))
    assert err == 0, err
    return np.array(r + v) * 1000.0        # m, m/s, TEME


def q_of(s): return np.array([s.no_kozai, s.ecco * np.cos(s.argpo), s.ecco * np.sin(s.argpo), s.inclo, s.nodeo, s.argpo + s.mo])


def solve(q, epoch_days, bstar, minutes, target):
    """Newton on q until SGP4's state `minutes` after the epoch is `target` (m, m/s)."""
    h = np.array([q[0] * 1e-8, 1e-7, 1e-7, 1e-7, 1e-7, 1e-7])
    nscale = 1.0 / (q[0] / 60.0)            # seconds: makes the velocity rows the size of the position rows
    for _ in range(30):
        f = state(sat_of(q, epoch_days, bstar), minutes) - target
        if np.linalg.norm(f[:3]) < 1e-6 and np.linalg.norm(f[3:]) < 1e-9: return q
        J = np.zeros((6, 6))
        for j in range(6):
            qp, qm = q.copy(), q.copy(); qp[j] += h[j]; qm[j] -= h[j]
            J[:, j] = (state(sat_of(qp, epoch_days, bstar), minutes) - state(sat_of(qm, epoch_days, bstar), minutes)) / (2 * h[j])
        W = np.array([1, 1, 1, nscale, nscale, nscale])
        q = q - np.linalg.solve(J * W[:, None], f * W)
    raise RuntimeError('no convergence')


def osc_guess(x, mu=3.986008e14):
    """Osculating elements of a state, as the first guess of the mean ones."""
    r, v = x[:3], x[3:]; rn = np.linalg.norm(r); hv = np.cross(r, v); h = np.linalg.norm(hv)
    a = 1 / (2 / rn - v @ v / mu); ev = np.cross(v, hv) / mu - r / rn; e = np.linalg.norm(ev)
    inc = np.arccos(hv[2] / h); nv = np.array([-hv[1], hv[0], 0.0]); node = np.arctan2(nv[1], nv[0]) % TAU
    nh = nv / np.linalg.norm(nv); p = np.cross(hv / h, nh)
    u = np.arctan2(r @ p, r @ nh); w = np.arctan2(ev @ p, ev @ nh); nu = u - w
    E = 2 * np.arctan2(np.sqrt(1 - e) * np.sin(nu / 2), np.sqrt(1 + e) * np.cos(nu / 2)); M = E - e * np.sin(E)
    return np.array([np.sqrt(mu / a ** 3) * 60.0, e * np.cos(w), e * np.sin(w), inc, node, w + M])


def make_history(base, n_sets, rng, sigma=SIGMA_TRUE, common=None, span_days=14.0, text=True):
    """N earlier sets and a newest one, each hitting the truth's state at the newest epoch plus its own draw (and
    plus `common`, the same for every set, if given). Returns the sets (Satrec), the draws in the truth's axes, and
    the truth's state."""
    truth = Satrec.twoline2rv(*base)
    ep = truth.jdsatepoch + truth.jdsatepochF - 2433281.5
    x_true = state(truth, 0.0)
    gaps = np.sort(rng.uniform(0.3, span_days, size=n_sets))[::-1]          # days before the newest epoch, oldest first
    draws = rng.multivariate_normal(np.zeros(6), sigma, size=n_sets + 1)    # the last is the newest set's
    sats = []
    for k in range(n_sets + 1):
        back = gaps[k] if k < n_sets else 0.0
        target = x_true + from_rtn6(draws[k] + (common if common is not None else 0), x_true)
        # a set at the earlier epoch that follows the truth: first its state there, then mean elements that give it
        x_then = state(truth, -back * 1440.0)
        q = solve(osc_guess(x_then), ep - back, truth.bstar, 0.0, x_then)
        q = solve(q, ep - back, truth.bstar, back * 1440.0, target)
        s = sat_of(q, ep - back, truth.bstar, satnum=truth.satnum)
        if text:
            s.classification = 'U'; s.intldesg = '00000A'; s.ephtype = 0; s.elnum = k + 1; s.revnum = 0
            l1, l2 = exporter.export_tle(s)
            sats.append((l1, l2))
        else:
            sats.append(s)
    return sats, draws, x_true


# ---- the method
def history_covariance(states, newest):
    """states: each earlier set's state at the newest epoch; newest: the newest set's own. Returns the differences in
    the newest set's axes (held), their mean, their covariance about the mean (n - 1 in the divisor) and their second
    moment about zero."""
    D = np.array([to_rtn6(x - newest, newest) for x in states])
    return D, D.mean(axis=0), np.cov(D.T, ddof=1), D.T @ D / len(D)


def by_vallado(lines):
    sats = [Satrec.twoline2rv(*l) for l in lines]
    new = sats[-1]; jd = new.jdsatepoch + new.jdsatepochF
    out = []
    for s in sats:
        minutes = ((new.jdsatepoch - s.jdsatepoch) + (new.jdsatepochF - s.jdsatepochF)) * 1440.0
        out.append(state(s, minutes))
    return out[:-1], out[-1]


def by_reference(lines):
    from ref import FramesFactory     # starts the Java machine
    from org.orekit.propagation.analytical.tle import TLE, TLEPropagator
    teme = FramesFactory.getTEME()
    tles = [TLE(l1, l2) for l1, l2 in lines]; date = tles[-1].getDate(); out = []
    for t in tles:
        pv = TLEPropagator.selectExtrapolator(t).getPVCoordinates(date, teme); p, v = pv.getPosition(), pv.getVelocity()
        out.append(np.array([float(p.getX()), float(p.getY()), float(p.getZ()), float(v.getX()), float(v.getY()), float(v.getZ())]))
    return out[:-1], out[-1]


def fmt(v, f='{:.3f}'): return ' '.join(f.format(x) for x in v)


def mode_make():
    OUT.mkdir(parents=True, exist_ok=True)
    print('the scatter put in, sigmas R T N (m) and their rates (m/s):', fmt(SIG, '{:g}'))
    print('correlations put in: T with vR -0.9, R with vT -0.9, R with T 0.3, vR with vT 0.3, R with vR -0.3, T with vT -0.3')
    for name, base in base_sets().items():
        rng = np.random.default_rng(SEED)
        lines, draws, x_true = make_history(base, 14, rng)
        (OUT / f'{name}.json').write_text(json.dumps(dict(base=base, lines=lines, draws=draws.tolist(), truth=x_true.tolist())))
        print(f'\n{name}: the truth\'s set, then 14 earlier sets and the newest, oldest first')
        print(base[0]); print(base[1])
        for l1, l2 in lines: print(l1); print(l2)


def mode_check():
    for name in base_sets():
        h = json.loads((OUT / f'{name}.json').read_text()); lines = [tuple(l) for l in h['lines']]
        draws = np.array(h['draws']); x_true = np.array(h['truth'])
        sv, nv = by_vallado(lines); so, no = by_reference(lines)
        # what was put in, as the method sees it: each earlier draw less the newest set's, in the truth's axes
        put = draws[:-1] - draws[-1]
        S_put = np.cov(put.T, ddof=1)
        Dv, mv, Cv, Zv = history_covariance(sv, nv); Do, mo, Co, Zo = history_covariance(so, no)
        sg = lambda C: np.sqrt(np.diag(C))
        print(f'{name}: 14 earlier sets over two weeks')
        print(f'  the two SGP4s on the same text: states at the newest epoch differ by at most {max(np.linalg.norm(a[:3] - b[:3]) for a, b in zip(sv + [nv], so + [no])):.2e} m, {max(np.linalg.norm(a[3:] - b[3:]) for a, b in zip(sv + [nv], so + [no])):.2e} m/s')
        print(f'  sigma put in (the population):          {fmt(SIG)}')
        print(f'  sigma of the 14 draws (what must return): {fmt(sg(S_put))}')
        print(f'  the method, sgp4 package:               {fmt(sg(Cv))}')
        print(f'  the method, reference tool:             {fmt(sg(Co))}')
        print(f'  the method against the draws, largest difference of a sigma over that sigma: sgp4 package {np.abs(sg(Cv) / sg(S_put) - 1).max():.1e}, reference tool {np.abs(sg(Co) / sg(S_put) - 1).max():.1e}')
        print(f'  the two SGP4s against each other, the same measure: {np.abs(sg(Co) / sg(Cv) - 1).max():.1e}; largest difference of a correlation {np.abs(Co / np.outer(sg(Co), sg(Co)) - Cv / np.outer(sg(Cv), sg(Cv))).max():.1e}')
        print(f'  a set\'s difference from its own draw (the text\'s rounding and the axes), worst over the sets: {np.abs(Dv - put)[:, :3].max():.2f} m, {np.abs(Dv - put)[:, 3:].max():.5f} m/s')
        print(f'  correlations returned (reference tool): T with vR {Co[1, 3] / np.sqrt(Co[1, 1] * Co[3, 3]):.3f}, R with vT {Co[0, 4] / np.sqrt(Co[0, 0] * Co[4, 4]):.3f}, R with T {Co[0, 1] / np.sqrt(Co[0, 0] * Co[1, 1]):.3f}; of the draws {S_put[1, 3] / np.sqrt(S_put[1, 1] * S_put[3, 3]):.3f} {S_put[0, 4] / np.sqrt(S_put[0, 0] * S_put[4, 4]):.3f} {S_put[0, 1] / np.sqrt(S_put[0, 0] * S_put[1, 1]):.3f}')
        print(f'  about zero in place of about the mean (reference tool), sigmas: {fmt(sg(Zo))}; the mean itself {fmt(mo)}; the newest set\'s own draw {fmt(draws[-1])}')
        print(f'  the covariance about the mean, reference tool, m and m/s, rows R T N vR vT vN:')
        for row in Co: print('    ' + ' '.join(f'{x: .6e}' for x in row))


def trial(base, n_sets, rng, common=None):
    sats, draws, x_true = make_history(base, n_sets, rng, common=common, text=False)
    new = sats[-1]
    states = [state(s, ((new.jdsatepoch - s.jdsatepoch) + (new.jdsatepochF - s.jdsatepochF)) * 1440.0) for s in sats]
    return history_covariance(states[:-1], states[-1]), draws


def mode_least(trials=200):
    base = base_sets()['station']
    print(f'station; {trials} seeded histories for each number of earlier sets, at full precision (no text); every set, the newest included, has the same scatter')
    print('earlier sets | sigma returned over sigma put in: median and the 5th to 95th percentile, along-track | the same, radial | '
          'spread expected from the count alone, 1/sqrt(2(n-1)) | about zero in place of about the mean, median ratio along-track')
    rng = np.random.default_rng(SEED)
    for n in (3, 5, 8, 14, 30):
        rt, rr, rz = [], [], []
        for _ in range(trials):
            (D, m, C, Z), draws = trial(base, n, rng)
            rt.append(np.sqrt(C[1, 1]) / SIG[1]); rr.append(np.sqrt(C[0, 0]) / SIG[0]); rz.append(np.sqrt(Z[1, 1]) / SIG[1])
        q = lambda v: f'{np.median(v):.2f} ({np.percentile(v, 5):.2f} to {np.percentile(v, 95):.2f})'
        print(f'{n:3d} | {q(rt)} | {q(rr)} | {1 / np.sqrt(2 * (n - 1)):.2f} | {np.median(rz):.2f}', flush=True)


def mode_bias():
    base = base_sets()['station']
    for label, common in (('no common error', None), ('every set 500 m ahead along the track and 50 m high', np.array([50.0, 500.0, 0, 0, 0, 0]))):
        (D, m, C, Z), draws = trial(base, 14, np.random.default_rng(SEED), common=common)
        print(f'{label}: sigmas returned {fmt(np.sqrt(np.diag(C)))}; mean of the differences {fmt(m)}')


if __name__ == '__main__':
    {'make': mode_make, 'check': mode_check, 'least': mode_least, 'bias': mode_bias}[sys.argv[1]]()
