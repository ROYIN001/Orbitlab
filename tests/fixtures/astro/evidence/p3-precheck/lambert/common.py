from mpmath import mp, mpf
import mp_kepler as K
WORK = 150

def kepler_residual(mu, r1, v1, dt, r2, v2=None):
    """|r(dt) - r2| and |v(dt) - v2| for the orbit started at (r1, v1), in mpmath.
    Inputs may be floats or 50-digit strings.  Differences are formed with guard digits."""
    with mp.workdps(WORK):
        r, v = None, None
        mp_r1 = [mpf(x) for x in r1]; mp_v1 = [mpf(x) for x in v1]
    r, v = K.kepler_step(mu, mp_r1, mp_v1, dt, raw=True)
    with mp.workdps(WORK):
        dr = mp.sqrt(sum((r[i] - mpf(r2[i])) ** 2 for i in range(3)))
        dv = None
        if v2 is not None:
            dv = mp.sqrt(sum((v[i] - mpf(v2[i])) ** 2 for i in range(3)))
    return dr, dv

def vdiff(a, b):
    with mp.workdps(60):
        return mp.sqrt(sum((mpf(a[i]) - mpf(b[i])) ** 2 for i in range(3)))

def S(x, n=50):
    return mp.nstr(x, n) if x is not None else None
