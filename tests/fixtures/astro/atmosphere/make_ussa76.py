#!/usr/bin/env python3
"""Writes ussa76.json: the U.S. Standard Atmosphere 1976 from 0 to 86 km geometric height.

Python standard library only; no random numbers. Run from the repository root:

    python3 tests/fixtures/astro/atmosphere/make_ussa76.py

The values come from the standard's defining equations (NOAA-S/T 76-1562), not from any code of the app:
- geopotential height H = r0 z / (r0 + z) for geometric height z, r0 = 6,356,766 m, g0 = 9.80665 m/s^2;
- seven layers below 84.852 km geopotential, each with a base height Hb, base temperature Tb and gradient L;
  T_M = Tb + L (H - Hb), the molecular-scale temperature; the hydrostatic equation and the gas law below use it;
- the kinetic temperature T = T_M M / M0 (Table 8 of the standard: M / M0 is 1 up to 80 km geometric and falls to
  0.999579 at 86 km; the whole-kilometre entries are used), so that T equals T_M up to 80 km and is lower above;
- pressure from the hydrostatic equation and the gas law with R* = 8314.32 J/(kmol K), M0 = 28.9644 kg/kmol:
  L != 0: p = pb (Tb / T)^(g0 M0 / (R* L)); L = 0: p = pb exp(-g0 M0 (H - Hb) / (R* Tb));
- density rho = p M0 / (R* T).
Before anything is written the script checks itself against the base temperatures and pressures the standard prints.
The numbers are written with 17 significant digits.
"""
import math
import os

R0 = 6356766.0
G0 = 9.80665
RSTAR = 8314.32
M0 = 28.9644
P0 = 101325.0
# base geopotential height (m), base temperature (K), gradient (K/m)
LAYERS = [
    (0.0, 288.15, -0.0065),
    (11000.0, 216.65, 0.0),
    (20000.0, 216.65, 0.001),
    (32000.0, 228.65, 0.0028),
    (47000.0, 270.65, 0.0),
    (51000.0, 270.65, -0.0028),
    (71000.0, 214.65, -0.002),
]
K = G0 * M0 / RSTAR


def layer_state(pb, tb, lb, dh):
    t = tb + lb * dh
    if lb == 0.0:
        return t, pb * math.exp(-K * dh / tb)
    return t, pb * (tb / t) ** (K / lb)


# base pressures, chained from sea level
BASE_P = [P0]
for i in range(1, len(LAYERS)):
    hb, tb, lb = LAYERS[i - 1]
    BASE_P.append(layer_state(BASE_P[-1], tb, lb, LAYERS[i][0] - hb)[1])


def state_at_geopotential(h):
    i = max(j for j, layer in enumerate(LAYERS) if layer[0] <= h)
    hb, tb, lb = LAYERS[i]
    t, p = layer_state(BASE_P[i], tb, lb, h - hb)
    return t, p, p * M0 / (RSTAR * t)


def geopotential(z):
    return R0 * z / (R0 + z)


def geometric(h):
    return R0 * h / (R0 - h)


# ---- self-check against the standard's printed values, before anything is written
PRINTED_T = [288.15, 216.65, 216.65, 228.65, 270.65, 270.65, 214.65]
# printed value, half a unit of its last printed digit
PRINTED_P = [(101325.0, 0.5), (22632.1, 0.05), (5474.89, 0.005), (868.019, 0.0005), (110.906, 0.0005),
             (66.9389, 0.00005), (3.95642, 0.000005)]
for (hb, tb, _), want_t, (want_p, half), pb in zip(LAYERS, PRINTED_T, PRINTED_P, BASE_P):
    assert tb == want_t, (hb, tb, want_t)
    assert abs(pb - want_p) <= half, ("base pressure", hb, pb, want_p)
    t, p, _ = state_at_geopotential(hb)
    assert abs(t - want_t) < 1e-9 and abs(p - want_p) <= half, (hb, t, p)
assert abs(geopotential(86000.0) - 84852.0) < 0.5, geopotential(86000.0)  # 86 km geometric is 84.852 km geopotential
t_top = LAYERS[-1][1] + LAYERS[-1][2] * (84852.0 - LAYERS[-1][0])
assert abs(t_top - 186.946) < 5e-4, t_top  # 186.946 K at 84.852 km geopotential


# M / M0 of Table 8 at whole kilometres of geometric height, 80 to 86 km; 1 below 80 km
M_RATIO = {80: 1.000000, 81: 0.999989, 82: 0.999941, 83: 0.999870, 84: 0.999786, 85: 0.999694, 86: 0.999579}
assert M_RATIO[80] == 1.000000 and M_RATIO[86] == 0.999579
assert "%.2f" % (186.946 * M_RATIO[86]) == "186.87"  # the kinetic temperature at 86 km


def m_ratio(z):
    if z < 80000.0:
        return 1.0
    assert z % 1000.0 == 0.0 and int(z // 1000) in M_RATIO, z
    return M_RATIO[int(z // 1000)]


def row(z, label, h=None):
    h = geopotential(z) if h is None else h
    t, p, rho = state_at_geopotential(h)
    return [label, z, h, t, p, rho, t * m_ratio(z)]


# every kilometre of geometric height 0..86, then the seven layer bases (geometric height of each base)
rows = [row(1000.0 * k, "km") for k in range(0, 87)] + [row(geometric(hb), "base", hb) for hb, _, _ in LAYERS]


def num(x):
    return "%.17g" % x


out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ussa76.json")
with open(out, "w") as f:
    f.write("{\n")
    f.write('  "generator": "tests/fixtures/astro/atmosphere/make_ussa76.py",\n')
    f.write('  "source": "U.S. Standard Atmosphere, 1976 (NOAA-S/T 76-1562), from its defining equations",\n')
    f.write('  "constants": {"g0": %s, "r0": %s, "Rstar": %s, "M0": %s, "p0": %s},\n' % (num(G0), num(R0), num(RSTAR), num(M0), num(P0)))
    f.write('  "units": "z_m geometric height m, h_m geopotential height m, TM_K molecular-scale temperature K, Tkin_K kinetic temperature K (= TM_K M/M0, Table 8), p_Pa Pa, rho_kgm3 kg/m^3",\n')
    f.write('  "rows": [\n')
    f.write(",\n".join(
        '    {"label": "%s", "z_m": %s, "h_m": %s, "TM_K": %s, "p_Pa": %s, "rho_kgm3": %s, "Tkin_K": %s}'
        % (r[0], num(r[1]), num(r[2]), num(r[3]), num(r[4]), num(r[5]), num(r[6])) for r in rows))
    f.write("\n  ]\n}\n")
print("wrote", out, len(rows), "rows")
