"""Shared by the scripts of this folder: the reference tool set up by p3-precheck's ok.py (PF-16's data set, field,
frames, bodies, spacecraft, orbits and levels), and a few helpers. P3_DATA and P3_OUT as in p3-precheck's README."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'p3-precheck'))
from ok import *          # noqa: E402,F401  (starts the Java machine)
import numpy as np        # noqa: E402


def rtn_axes(y):
    """Rows: the radial, along-track and cross-track unit vectors of the state y = [r, v] (QSW of the reference tool)."""
    r, v = np.asarray(y[:3], float), np.asarray(y[3:], float)
    R = r / np.linalg.norm(r); N = np.cross(r, v); N /= np.linalg.norm(N); T = np.cross(N, R)
    return np.array([R, T, N])
