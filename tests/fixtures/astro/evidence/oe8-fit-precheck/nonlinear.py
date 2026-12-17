"""Closed-form problems (More, Garbow and Hillstrom 1981, and one of this pre-check's own) through the engine in
doubles, against Gauss-Newton in 50 digits started at the engine's answer. Unit weights unless said."""
import math, sys, numpy as np, mpmath as mp
import engine as fit
mp.mp.dps = 50
class F:
    exp = staticmethod(math.exp); sqrt = staticmethod(math.sqrt); cos = staticmethod(math.cos); sin = staticmethod(math.sin); atan = staticmethod(math.atan); num = staticmethod(float); pi = math.pi
class M:
    exp = staticmethod(mp.exp); sqrt = staticmethod(mp.sqrt); cos = staticmethod(mp.cos); sin = staticmethod(mp.sin); atan = staticmethod(mp.atan); num = staticmethod(mp.mpf); pi = mp.pi

# Each problem: residuals(K, x) -> list of (observed - computed) / sigma, and partials(K, x) -> rows of d(computed)/dx / sigma.
def rosenbrock(K, x):
    r = [-(10 * (x[1] - x[0] * x[0])), -(1 - x[0])]            # computed = 10 (x2 - x1^2), 1 - x1; observed 0
    J = [[-20 * x[0], K.num(10)], [K.num(-1), K.num(0)]]
    return r, J
def powell_singular(K, x):
    s5 = K.sqrt(K.num(5)); s10 = K.sqrt(K.num(10))
    c = [x[0] + 10 * x[1], s5 * (x[2] - x[3]), (x[1] - 2 * x[2]) ** 2, s10 * (x[0] - x[3]) ** 2]
    J = [[K.num(1), K.num(10), K.num(0), K.num(0)], [K.num(0), K.num(0), s5, -s5],
         [K.num(0), 2 * (x[1] - 2 * x[2]), -4 * (x[1] - 2 * x[2]), K.num(0)], [2 * s10 * (x[0] - x[3]), K.num(0), K.num(0), -2 * s10 * (x[0] - x[3])]]
    return [-v for v in c], J
BARD_Y = [0.14, 0.18, 0.22, 0.25, 0.29, 0.32, 0.35, 0.39, 0.37, 0.58, 0.73, 0.96, 1.34, 2.10, 4.39]
def bard(K, x):
    r = []; J = []
    for i in range(1, 16):
        u, v = i, 16 - i; w = min(u, v); d = v * x[1] + w * x[2]
        r.append(K.num(BARD_Y[i - 1]) - (x[0] + u / d)); J.append([K.num(1), -u * v / (d * d), -u * w / (d * d)])
    return r, J
KO_Y = [0.1957, 0.1947, 0.1735, 0.1600, 0.0844, 0.0627, 0.0456, 0.0342, 0.0323, 0.0235, 0.0246]
KO_U = [4.0, 2.0, 1.0, 0.5, 0.25, 0.167, 0.125, 0.1, 0.0833, 0.0714, 0.0625]
def kowalik(K, x):
    r = []; J = []
    for y, u in zip(KO_Y, KO_U):
        u = K.num(u); a = u * u + u * x[1]; b = u * u + u * x[2] + x[3]
        r.append(K.num(y) - x[0] * a / b); J.append([a / b, x[0] * u / b, -x[0] * a * u / (b * b), -x[0] * a / (b * b)])
    return r, J
def helical(K, x):
    th = K.atan(x[1] / x[0]) / (2 * K.pi) + (K.num(0) if x[0] > 0 else K.num(1) / 2)
    q = K.sqrt(x[0] * x[0] + x[1] * x[1]); s = x[0] * x[0] + x[1] * x[1]
    c = [10 * (x[2] - 10 * th), 10 * (q - 1), x[2]]
    J = [[100 * x[1] / (2 * K.pi * s), -100 * x[0] / (2 * K.pi * s), K.num(10)], [10 * x[0] / q, 10 * x[1] / q, K.num(0)], [K.num(0), K.num(0), K.num(1)]]
    return [-v for v in c], J
OS_Y = [0.844, 0.908, 0.932, 0.936, 0.925, 0.908, 0.881, 0.850, 0.818, 0.784, 0.751, 0.718, 0.685, 0.658, 0.628, 0.603, 0.580, 0.558, 0.538, 0.522,
        0.506, 0.490, 0.478, 0.467, 0.457, 0.448, 0.438, 0.431, 0.424, 0.420, 0.414, 0.411, 0.406]
def osborne1(K, x):
    r = []; J = []
    for i, y in enumerate(OS_Y):
        t = 10 * i; e4 = K.exp(-t * x[3]); e5 = K.exp(-t * x[4])
        r.append(K.num(y) - (x[0] + x[1] * e4 + x[2] * e5)); J.append([K.num(1), e4, e5, -t * x[1] * e4, -t * x[2] * e5])
    return r, J
MEYER_Y = [34780, 28610, 23650, 19630, 16370, 13720, 11540, 9744, 8261, 7030, 6005, 5147, 4427, 3820, 3307, 2872]
def meyer(K, x):
    r = []; J = []
    for i, y in enumerate(MEYER_Y):
        t = 45 + 5 * (i + 1); e = K.exp(x[1] / (t + x[2]))
        r.append(K.num(y) - x[0] * e); J.append([e, x[0] * e / (t + x[2]), -x[0] * e * x[1] / ((t + x[2]) ** 2)])
    return r, J
def brown(K, x):
    c = [x[0] - K.num(10) ** 6, x[1] - 2 * K.num(10) ** -6, x[0] * x[1] - 2]
    return [-v for v in c], [[K.num(1), K.num(0)], [K.num(0), K.num(1)], [x[1], x[0]]]

GM = 3.986004418e14; WE = 7.292115e-5; RE = 6378137.0
def circle_values(noise, seed, sigma=10.0, a=7.0e6, phi=0.3, bias=25.0):
    rng = np.random.default_rng(seed); out = []
    for k in range(91):
        t = 60.0 * k; ang = phi + (math.sqrt(GM / a ** 3) - WE) * t
        out.append(math.sqrt(a * a + RE * RE - 2 * a * RE * math.cos(ang)) + bias + noise * sigma * rng.normal())
    return out
def circle(values, sigma=10.0):
    def f(K, x):
        r = []; J = []; gm = K.num(GM); R = K.num(RE)
        for k, y in enumerate(values):
            t = 60 * k; n = K.sqrt(gm / x[0] ** 3); ang = x[1] + (n - K.num(WE)) * t
            rho = K.sqrt(x[0] * x[0] + R * R - 2 * x[0] * R * K.cos(ang))
            dn = -K.num(3) / 2 * n / x[0]
            r.append((K.num(y) - (rho + x[2])) / sigma)
            J.append([((x[0] - R * K.cos(ang)) + x[0] * R * K.sin(ang) * dn * t) / rho / sigma, x[0] * R * K.sin(ang) / rho / sigma, K.num(1) / sigma])
        return r, J
    return f

PROBLEMS = [
    ('Rosenbrock', rosenbrock, [-1.2, 1.0]),
    ('Powell singular', powell_singular, [3.0, -1.0, 0.0, 1.0]),
    ('Bard', bard, [1.0, 1.0, 1.0]),
    ('Bard, 10 x the start', bard, [10.0, 10.0, 10.0]),
    ('Kowalik and Osborne', kowalik, [0.25, 0.39, 0.415, 0.39]),
    ('Helical valley', helical, [-1.0, 0.0, 0.0]),
    ('Osborne 1', osborne1, [0.5, 1.5, -1.0, 0.01, 0.02]),
    ('Meyer', meyer, [0.02, 4000.0, 250.0]),
    ('Brown, badly scaled', brown, [1.0, 1.0]),
    ('Circle range, noise 1 sigma, start 1 km and 1e-4 rad off', circle(circle_values(1, 7)), [7.001e6, 0.3001, 0.0]),
    ('Circle range, no noise, the same start', circle(circle_values(0, 7)), [7.001e6, 0.3001, 0.0]),
    ('Circle range, noise 1 sigma, start 50 km and 0.01 rad off', circle(circle_values(1, 7)), [7.05e6, 0.31, 0.0]),
    ('Circle range, sigma 1 mm, noise 1 sigma', circle(circle_values(1, 7, sigma=1e-3), sigma=1e-3), [7.001e6, 0.3001, 0.0]),
    ('Circle range, sigma 1 micrometre, noise 1 sigma', circle(circle_values(1, 7, sigma=1e-6), sigma=1e-6), [7.001e6, 0.3001, 0.0]),
]

def as_model(f):
    def model(x, partials):
        try:
            r, J = f(F, [float(v) for v in x])
        except (ValueError, ZeroDivisionError, OverflowError):
            return None
        r = np.array(r, dtype=float)
        if not np.all(np.isfinite(r)): return None
        J = np.array(J, dtype=float)
        if not np.all(np.isfinite(J)): return None
        return r, (J if partials else None)
    return model

def exact(f, x0, steps=400):
    x = [mp.mpf(float(v)) for v in x0]; n = len(x); sizes = []
    r, _ = f(M, x); cost = mp.fsum(v * v for v in r)
    for _ in range(steps):
        r, J = f(M, x); m = len(r)
        N = mp.matrix(n, n); g = mp.matrix(n, 1)
        for a in range(n):
            g[a] = mp.fsum(J[i][a] * r[i] for i in range(m))
            for b in range(n): N[a, b] = mp.fsum(J[i][a] * J[i][b] for i in range(m))
        try:
            C = N ** -1
        except ZeroDivisionError:
            return x, None, cost, sizes, None
        d = C * g
        size = max(abs(d[a]) / mp.sqrt(C[a, a]) for a in range(n)); sizes.append(float(size))
        if size <= mp.mpf(10) ** -30: break
        alpha = mp.mpf(1)
        while True:
            trial = [x[a] + alpha * d[a] for a in range(n)]
            rt, _ = f(M, trial); ct = mp.fsum(v * v for v in rt)
            if ct < cost or alpha < mp.mpf(2) ** -80: break
            alpha /= 2
        if not ct < cost: break
        x, cost = trial, ct
    dd = [mp.sqrt(N[j, j]) for j in range(n)]
    Ns = mp.matrix(n, n)
    for a in range(n):
        for b in range(n): Ns[a, b] = N[a, b] / (dd[a] * dd[b])
    ev = mp.eigsy(Ns, eigvals_only=True)
    return x, C, cost, sizes, mp.sqrt(max(ev) / min(ev))

if __name__ == '__main__':
    kw = dict(tol=float(sys.argv[1])) if len(sys.argv) > 1 else {}
    for label, f, x0 in PROBLEMS:
        trace = []
        o = fit.fit(as_model(f), x0, points=200, trace=trace, **kw)
        n = len(x0)
        print(f"## {label}\n   engine: {o['why']}, points {o['iterations']}, evaluations {o['evaluations']}, partials {o['jacobians']}, last size {o['step']:.1e}, cost {o['cost']:.10g}, condition {o['condition']:.3e}")
        print('   x', ' '.join(f'{v:.12g}' for v in o['x']))
        print('   sizes', ' '.join(f'{t[2]:.0e}' + ('' if t[1] == 0 else f'(λ{t[1]:.0e})') for t in trace[:40]))
        xs, C, cost, sizes, cond = exact(f, o['x'])
        if C is None: print('   50 digits: the normal matrix is singular at the answer'); continue
        sg = [mp.sqrt(C[i, i]) for i in range(n)]
        ex = float(max(abs(mp.mpf(float(o['x'][i])) - xs[i]) / sg[i] for i in range(n)))
        es = float(max(abs(mp.mpf(float(o['sigmas'][i])) / sg[i] - 1) for i in range(n)))
        ec = float(max(abs(mp.mpf(float(o['covariance'][i, j])) - C[i, j]) / (sg[i] * sg[j]) for i in range(n) for j in range(n)))
        print(f"   50 digits from there: cost {float(cost):.10g}, condition {float(cond):.3e}, sizes {' '.join(f'{s:.0e}' for s in sizes[:6])} ({len(sizes)})")
        print(f"   x {ex:.1e} sigma, sigmas {es:.1e}, covariance {ec:.1e}, condition {float(abs(mp.mpf(o['condition']) / cond - 1)):.1e}, x/sigma largest {float(max(abs(xs[i]) / sg[i] for i in range(n))):.1e}")
