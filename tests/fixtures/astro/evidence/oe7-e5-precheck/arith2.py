"""E-5 pre-check, part 6: the second-order figures of shift.py in doubles against 50 digits, on the carried covariances
of arith.py's cases (the reference's Phi), and the identity case.   python arith2.py gate-states-out.json e3-gate-orekit.json"""
import json, sys
import numpy as np
from mpmath import mp, mpf, matrix, sqrt
mp.dps = 50
GM = 3.986004415e14
mod = json.load(open(sys.argv[1])); ref = {(c['orbit'], c['level']): c for c in json.load(open(sys.argv[2]))['cases']}
def axes(r, v):
    r, v = np.array(r, float), np.array(v, float); R = r / np.sqrt(r @ r); h = np.cross(r, v); W = h / np.sqrt(h @ h); return np.array([R, np.cross(W, R), W])
def J(A): Z = np.zeros((3, 3)); return np.block([[A, Z], [Z, A]])
def curve(C, r, v, gm, M):
    """C 6x6 in the axes; r, v vectors. M = np for doubles, mp for 50 digits (C then holds mpf)."""
    if M is mp:
        f = lambda x: mpf(float(x)); r = [f(x) for x in r]; v = [f(x) for x in v]; rt = sqrt
        dot = lambda a, b: sum(x * y for x, y in zip(a, b)); cr = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
        R, V = rt(dot(r, r)), rt(dot(v, v)); h = cr(r, v); vh = [dot(r, v) / R / V, rt(dot(h, h)) / R / V, mpf(0)]; g = mpf(gm) / R ** 2
    else:
        r, v = np.array(r, float), np.array(v, float); rt = np.sqrt; R, V = rt(r @ r), rt(v @ v); h = np.cross(r, v); vh = [(r @ v) / R / V, rt(h @ h) / R / V, 0.0]; g = gm / R ** 2
    sV2 = sum(vh[i] * C[i, j] * vh[j] for i in range(3) for j in range(3)); s2 = sV2 / V ** 2
    c = [sum(C[3 + i, j] * vh[j] for j in range(3)) / V for i in range(3)]
    q = [C[3, 3] * s2 + c[0] ** 2 + 2 * g * c[0] * s2 + g * g * s2 * s2 / 2, C[4, 4] * s2 + c[1] ** 2, C[5, 5] * s2 + c[2] ** 2]
    return [rt(C[i, i] + q[i]) for i in range(3)] + [-(c[0] + g * s2 / 2), rt(sV2) / R]
worst = [0.0] * 5; wid = 0.0; n = 0
for scale in (1.0, 30.0, 1000.0):
    P0 = np.diag(np.array([50.0, 200.0, 30.0, 0.05, 0.02, 0.03]) ** 2) * scale ** 2
    for c in mod:
        rc = ref[(c['name'], c['level'])]; A0 = axes(c['r0'], c['v0'])
        Pid = J(A0) @ np.eye(6) @ J(A0).T; Cid = Pid @ P0 @ Pid.T
        wid = max(wid, max(np.abs(Cid[a:a + 3, b:b + 3] - P0[a:a + 3, b:b + 3]).max() / np.abs(P0[a:a + 3, b:b + 3]).max() for a in (0, 3) for b in (0, 3) if np.abs(P0[a:a + 3, b:b + 3]).max() > 0))
        for k, t in enumerate(c['times']):
            if t == 0: continue
            st = c['states'][k]; r = [st['r'][a] for a in 'xyz']; v = [st['v'][a] for a in 'xyz']
            Psi = J(axes(r, v)) @ np.array(rc['matrices'][k]).reshape(6, 6) @ J(A0).T; C = Psi @ P0 @ Psi.T; C = (C + C.T) / 2
            d = curve(C, r, v, GM, np); m = curve(matrix([[mpf(float(x)) for x in row] for row in C]), r, v, GM, mp)
            worst = [max(w, float(abs(mpf(float(a)) / b - 1))) for w, a, b in zip(worst, d, m)]; n += 1
            if scale == 1000.0 and k == len(c['times']) - 1 and c['level'] == 'A': print(f"  {c['name']} {c['kind']:9s} size {float(m[4]):.3f}: linear sigma R {np.sqrt(C[0, 0]):.4e}, corrected {float(m[0]):.4e}; W {np.sqrt(C[2, 2]):.4e}, {float(m[2]):.4e}; inward {float(m[3]):.4e} m")
print(f'{n} covariances: doubles against 50 digits, relative: corrected sigma R {worst[0]:.1e}, S {worst[1]:.1e}, W {worst[2]:.1e}, inward {worst[3]:.1e}, size {worst[4]:.1e}')
print(f'identity (Phi = I, both ends the same state): block measure against the first covariance {wid:.1e}')
