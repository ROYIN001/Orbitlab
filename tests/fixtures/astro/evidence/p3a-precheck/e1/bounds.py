"""The bounds E-1 proposes, in one place (claim*.py and variants.py use these, so the wrong variants are tried
against exactly what is proposed).  ref = a record of ref.json (the per-slot reference data), p = the problem."""
import json, math, os
from e1common import OUT, problems_by_id

U = 2.0 ** -52
K_ARRIVAL = 64.0      # |keplerUniversal(r1, v1, dt).r - r2|
K_VEL = 32.0          # |v - many-digit v|
K_TMIN = 64.0         # |minimumTime / many-digit - 1| <= K_TMIN * U
EDGE = 128.0 * U      # band around a minimum time inside which either status is accepted


def q_hyp(mu, R1, R2, V1):
    """0 for an ellipse; max(|r1|, |r2|) / |a| for a hyperbola: the digits keplerUniversal loses there."""
    return max(0.0, max(R1, R2) * (V1 * V1 / mu - 2.0 / R1))


def unit_c(ref, p):
    """Scale of the arrival miss under an exact Kepler step: (|d r2/d v1| |v1| + |v2| dt) 2^-52, metres."""
    return U * (ref['sens'] * ref['V1'] + ref['V2'] * p['dt'])


def unit_d(ref, p):
    """The same under keplerUniversal in doubles: + |r2|, times (1 + q)."""
    return (1.0 + q_hyp(p['mu'], ref['R1'], ref['R2'], ref['V1'])) * U * (ref['sens'] * ref['V1'] + ref['V2'] * p['dt'] + ref['R2'])


def arrival_bound(ref, p):
    return K_ARRIVAL * unit_d(ref, p)


def cond1(ref, p):
    """m/s: |d v1/d r1| |r1| + |d v1/d r2| |r2| + |d v1/d dt| dt."""
    return ref['k1_r1'] * ref['R1'] + ref['k1_r2'] * ref['R2'] + ref['k1_t'] * p['dt']


def cond2(ref, p):
    return ref['k2_r1'] * ref['R1'] + ref['k2_r2'] * ref['R2'] + ref['k2_t'] * p['dt']


def unit_v1(ref, p):
    return U * (ref['V1'] + cond1(ref, p))


def unit_v2(ref, p):
    return U * (ref['V2'] + cond2(ref, p))


def v1_bound(ref, p):
    return K_VEL * unit_v1(ref, p)


def v2_bound(ref, p):
    return K_VEL * unit_v2(ref, p)


def load_all():
    M = json.load(open(os.path.join(OUT, 'meas.json')))
    REF = json.load(open(os.path.join(OUT, 'ref.json')))
    PP, CC = problems_by_id()
    return M, REF, PP, CC


def x_closed_double(p, way, v1):
    """Exactly as the interface text writes it, in doubles."""
    r1, r2 = p['r1'], p['r2']
    R1 = math.hypot(*r1); R2 = math.hypot(*r2)
    c = math.dist(r1, r2); s = (R1 + R2 + c) / 2.0
    lam = math.sqrt(max(0.0, 1.0 - c / s))
    if way == 'long':
        lam = -lam
    gamma = math.sqrt(p['mu'] * s / 2.0); rho = (R1 - R2) / c; sigma = math.sqrt(max(0.0, 1.0 - rho * rho))
    vr = (v1[0] * r1[0] + v1[1] * r1[1] + v1[2] * r1[2]) / R1
    vt = math.hypot(*[v1[i] - vr * r1[i] / R1 for i in range(3)])
    if sigma == 0.0:
        return math.nan
    A = vt * R1 / (gamma * sigma); B = vr * R1 / gamma
    return (lam * (1.0 - rho) * A - B) / (lam * lam * (1.0 - rho) + (1.0 + rho))


CORRECT = ['hh-plain', 'bis-plain', 'hh-exact', 'bis-exact']
ORDER = ['audit', 'general', 'inclined', 'near180', 'near0-360', 'tmin-edge', 'n0-special', 'helio', 'tmin-ulp',
         'sample-gen', 'sample-180', 'sample-0', 'sample-tmin']
CAT = ORDER[:7]
