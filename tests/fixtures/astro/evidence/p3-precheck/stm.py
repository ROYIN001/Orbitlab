"""Phase 3 pre-check (S20-phase3 section 5, items 2 and 4): the reference propagator's state transition matrix on
PF-16's six orbits at every level, and the reference's own accuracy measured three ways that do not use this
matrix's own equations: (1) the same matrix at a finer tolerance; (2) central differences of Orekit's own
trajectories, Richardson-extrapolated from two sizes of step; (3) for the conservative levels A to D, the
symplectic condition  Phi^T J Phi = J, which the true matrix meets exactly.
Writes $P3_OUT/stm.json (the matrices at the end of each span and every 6 h) for the comparison in Node."""
import json, math, sys, time
import numpy as np
from ok import *
from stm_lib import central

J = np.block([[np.zeros((3, 3)), np.eye(3)], [-np.eye(3), np.zeros((3, 3))]])


def stm_run(o, forces, ptol, end, sample=None):
    p = propagator(o, forces, ptol)
    h = p.setupMatricesComputation('stm', None, None)
    out = []
    if sample:
        t = sample
        while t < end.durationFrom(t0) - 1e-6:
            s = p.propagate(t0.shiftedBy(float(t))); out.append((t, pv6(s), mat(h.getStateTransitionMatrix(s)))); t += sample
    s = p.propagate(end)
    return np.array(mat(h.getStateTransitionMatrix(s))), pv6(s), out


def scaled(D, ref):
    """The largest difference of two matrices, block by block, over the largest entry of the reference's block."""
    out = []
    for (a, b) in ((0, 0), (0, 3), (3, 0), (3, 3)):
        out.append(np.abs(D[a:a + 3, b:b + 3]).max() / np.abs(ref[a:a + 3, b:b + 3]).max())
    return max(out)


res = {}
print('orbit level | largest entries rr rv vr vv | fine vs coarse | vs differences (Richardson) | symplectic residual | det-1 | s')
for name, a, e, inc, raan, argp, nu, days in ORBITS:
    o = orbit(a, e, inc, raan, argp, nu); end = t0.shiftedBy(days * 86400.0)
    y0 = pv6(SpacecraftState(o))
    res[name] = dict(y0=y0, days=days, levels={})
    for lab, forces in levels(name):
        w = time.time()
        P, yend, samples = stm_run(o, forces, 1e-9, end, sample=21600.0)
        Pc, _, _ = stm_run(o, forces, 1e-7, end)
        # differences: steps of 10 m, 1e-2 m/s and of half that; Richardson removes the h^2 term
        D1 = central(y0, forces, end, 20.0, 2e-2); D2 = central(y0, forces, end, 10.0, 1e-2)
        DR = (4 * D2 - D1) / 3
        symp = np.abs(P.T @ J @ P - J)
        # scale the symplectic residual: entries of Phi^T J Phi are sums of products rr*vv - vr*rv
        sscale = np.abs(P[:3, :3]).max() * np.abs(P[3:, 3:]).max() + np.abs(P[:3, 3:]).max() * np.abs(P[3:, :3]).max()
        big = [np.abs(P[a_:a_ + 3, b_:b_ + 3]).max() for (a_, b_) in ((0, 0), (0, 3), (3, 0), (3, 3))]
        row = dict(end=yend, stm=P.tolist(), samples=[dict(t=t, y=y, stm=m) for t, y, m in samples],
                   fineVsCoarse=scaled(P - Pc, P), vsDifferences=scaled(P - DR, P), differencesTwoSteps=scaled(D2 - D1, P),
                   symplectic=float(symp.max() / sscale), det=float(np.linalg.det(P) - 1))
        res[name]['levels'][lab] = row
        print(f'{name:16s} {lab} | {big[0]:.2e} {big[1]:.2e} {big[2]:.2e} {big[3]:.2e} | {row["fineVsCoarse"]:.1e} | {row["vsDifferences"]:.1e} (two steps differ {row["differencesTwoSteps"]:.1e}) | '
              f'{row["symplectic"]:.1e} | {row["det"]:+.1e} | {time.time() - w:.0f}', flush=True)
(OUT / 'stm.json').write_text(json.dumps(res))
