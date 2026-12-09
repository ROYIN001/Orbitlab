import numpy as np
from ok import *
def end_state(y, forces, ptol, end): return np.array(pv6(propagator(cart(y), forces, ptol).propagate(end)))
def central(y0, forces, end, dr, dv, ptol=1e-9):
    M = np.zeros((6, 6))
    for j in range(6):
        d = dr if j < 3 else dv
        yp, ym = np.array(y0, float), np.array(y0, float); yp[j] += d; ym[j] -= d
        M[:, j] = (end_state(yp, forces, ptol, end) - end_state(ym, forces, ptol, end)) / (2 * d)
    return M
