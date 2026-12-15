"""Small DE421 position corrections for OE-5, 2019 through 2040 plus 48 h.

Run with a path to de421.bsp, the same file used by make_de421_fixture.py.
pyerfa 2.0.1.5, jplephem 2.24 and numpy. The kernel stays outside the repo.
The output stores differences from the existing geometric GCRF series in m.
It contains no SPK segments. Times are TT, with DE421 evaluated at TDB.

Each table has eight extra knots at each end for centred interpolation.
A linear predictor on the quantised integer samples saves space in the
offline build. Its coefficients were rounded from a least squares fit of all
three axes together to their preceding samples. This is a lossless integer
encoding after rounding to the stated unit, not a forecast of future states.
"""
import base64
import hashlib
import json
import sys
from pathlib import Path

import erfa
import numpy as np
from jplephem.spk import SPK

KERNEL_SHA = "a20a7139da04cbc462454634918e9a9ca69127044e2cc9d4f9c16e238d2deedc"
START = 2458484.5  # 2019-01-01 00:00 TT
DAYS = 8039        # to 2041-01-04 00:00 TT
AU = 149597870700.


def offsets(eph, t, body):
    tdb = t + erfa.dtdb(START, t, 0., 0., 0., 0.) / 86400.
    earth = eph[3, 399].compute(START, tdb)
    moon = erfa.moon98(START, t)['p'] * AU
    if body == 'moon':
        return (eph[3, 301].compute(START, tdb) - earth).T * 1000 - moon
    sun = eph[0, 10].compute(START, tdb) - eph[0, 3].compute(START, tdb) - earth
    bias = erfa.bp00(2451545., 0.)[0]
    emb = erfa.plan94(START, t, 3)['p'] @ bias * AU
    return sun.T * 1000 + emb - moon / 82.30056


def pack(eph, body, spacing, unit, weights):
    days = spacing * np.arange(-8, int(np.ceil(DAYS / spacing)) + 9)
    values = np.rint(offsets(eph, days, body) / unit).astype(np.int64)
    n = len(weights)
    predicted = sum(w * values[n-1-i:-1-i] for i, w in enumerate(weights))
    residual = values[n:] - (predicted + 128) // 256
    if residual.min() < -128 or residual.max() > 127:
        raise ValueError('prediction error exceeds a signed byte')
    return dict(spacing=spacing, unit=unit, weights=weights,
                first=values[:n].ravel().tolist(),
                encoded=base64.b64encode(residual.astype('i1').tobytes()).decode('ascii'))


if __name__ == '__main__':
    path = Path(sys.argv[1])
    if hashlib.sha256(path.read_bytes()).hexdigest() != KERNEL_SHA:
        raise ValueError('unexpected DE421 kernel')
    with SPK.open(str(path)) as ephemeris:
        data = dict(start=START, days=DAYS,
                    sun=pack(ephemeris, 'sun', 10, 140, [1215, -2440, 2649, -1636, 543, -75]),
                    moon=pack(ephemeris, 'moon', 1.25, 40, [823, -1521, 2046, -2116, 1699, -1026, 423, -92]))
    out = Path(__file__).resolve().parents[4] / 'src/orbit/oe5-offsets.json'
    out.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='ascii')
