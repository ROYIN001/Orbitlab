"""Independent OE-6 reference. Python 3 and the pinned mpmath, outside CI.

Use Lagrange coefficients in eccentric anomaly for both ellipses and
differentiate the *whole relative flight* in the input direction. Neither
matrix from the application is used. Work in a basis aligned with the
initial radius, even for an eccentric target far from its apsides.
"""
import json
from pathlib import Path
import mpmath as mp

# Perigee altitude in km, eccentricity, true anomaly in degrees,
# initial R/S/W in m and their rotating-frame rates in m/s.
CASES = [
    (400, 0, 0, [100, 50, 55, .028, -.2263, .049]),
    (400, 0, 0, [10, 0, 0, 0, 0, 0]),
    (400, 0, 0, [1000, 0, 0, 0, 0, 0]),
    (400, .1, 0, [10, 0, 0, 0, 0, 0]),
    (400, .1, 0, [1000, 0, 0, 0, 0, 0]),
    (1200, .35, 135, [-90, 150, 300, -.25, .038, .09]),
    (200, 1e-9, 280, [1, -3, 5, 0, 0, 0]),
    (35786, 0, 360, [0, 0, -10000, 0, 0, 10]),
    (200, .7, 180, [200, 300, -400, .05, -.13, .8]),
    (35786, .7, 0, [10000, -10000, 10000, -10, 10, -10]),
    (35786, .7, 291, [-940, -2000, 900, 2, -.09, -.61]),
    (730, .02, 71, [0, 0, 0, -.01, .01234, -.005]),
]
MU = 398600441800000
TICKS = (1, 67, 180, 469, 720, 1289, 3600)


def dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def length(r):
    return mp.sqrt(dot(r, r))


def advance(r, v, t):
    r0 = length(r)
    a = 1 / (2/r0 - dot(v, v)/MU)
    n = mp.sqrt(MU/a**3)
    u, w = dot(r, v)/mp.sqrt(a*MU), 1-r0/a
    d = mp.findroot(lambda x: x + u*(1-mp.cos(x)) - w*mp.sin(x) - n*t, n*t)
    f = 1 - a/r0*(1-mp.cos(d))
    g = t - (d-mp.sin(d))/n
    pos = [f*x + g*y for x, y in zip(r, v)]
    fd = -mp.sqrt(MU*a)*mp.sin(d)/(r0*length(pos))
    gd = 1 - a/length(pos)*(1-mp.cos(d))
    return pos, [fd*x + gd*y for x, y in zip(r, v)]


def sample(case, tick, step):
    height, ecc, angle, rel = case
    e, theta = mp.mpf(ecc), mp.radians(angle)
    rp = 6378137 + 1000*height
    a, p = rp/(1-e), rp*(1+e)
    radius = p/(1+e*mp.cos(theta))
    speed = mp.sqrt(MU/p)
    rt = [radius, 0, 0]
    vt = [speed*e*mp.sin(theta), speed*(1+e*mp.cos(theta)), 0]
    period = 2*mp.pi*mp.sqrt(a**3/MU)
    time = period*tick/720
    r, v = advance(rt, vt, time)
    c, s = r[0]/length(r), r[1]/length(r)
    om0 = vt[1]/radius
    om = (r[0]*v[1]-r[1]*v[0])/dot(r, r)

    def flight(k):
        x, y, z, dx, dy, dz = (k*j for j in rel)
        rc, vc = advance([radius+x, y, z], [vt[0]+dx-om0*y, vt[1]+dy+om0*x, dz], time)

        def project(q, ref):
            a, b = q[0]-ref[0], q[1]-ref[1]
            return c*a+s*b, c*b-s*a, q[2]-ref[2]

        X, Y, Z = project(rc, r)
        U, V, W = project(vc, v)
        return [X, Y, Z, U+om*Y, V-om*X, W]

    def derivative(fn):
        plus, minus = fn(step), fn(-step)
        return [(x-y)/(2*step) for x, y in zip(plus, minus)]

    linear = derivative(flight)
    # A hypothetical circle with the same period. Do not feed the target's
    # instantaneous angular velocity into the circular comparison.
    if ecc:
        circ = sample((a/1000-mp.mpf('6378.137'), 0, 0, rel), tick, step)
        cw = circ[2]
    else:
        cw = linear
    return period, flight(mp.mpf(1)), cw, linear


def generate():
    data = []
    worst = mp.mpf(0)
    for case in CASES:
        rows = []
        for tick in TICKS:
            with mp.workdps(80):
                low = sample(case, tick, mp.mpf('1e-22'))
            with mp.workdps(110):
                period, exact, cw, ya = sample(case, tick, mp.mpf('1e-30'))
                for pair in zip(low[1:], [exact, cw, ya]):
                    worst = max(worst, *(abs(x-y) for x, y in zip(*pair)))
                rows.append(dict(tick=tick, exact=list(map(float, exact)),
                                 cw=list(map(float, cw)), ya=list(map(float, ya))))
        data.append(dict(perigee=case[0], e=case[1], anomaly=case[2], initial=case[3],
                         period=float(period), rows=rows))
    print(len(data)*len(TICKS), 'samples. Largest change with precision and step:', mp.nstr(worst, 8))
    assert worst < mp.mpf('1e-32')
    return dict(generator=Path(__file__).name, mpmath=mp.__version__, cases=data)


if __name__ == '__main__':
    Path(__file__).with_name('oe6.json').write_text(
        json.dumps(generate(), allow_nan=False, separators=(',', ':')) + '\n', encoding='utf-8')
