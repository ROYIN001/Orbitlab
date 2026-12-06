"""W-L pre-check B, bound 1: the nozzle law, Raptor 2's sea-level thrust from the FAA exit area, reference tools only.

The law is refs 4j's reference (tests/fixtures/astro/evidence/wl-refs/nozzle_4j.py: the isentropic area-Mach relation,
the ideal vacuum thrust coefficient, Schmucker's criterion p_sep/p_a = (1.88 M - 1)^-0.64 capped at M = 5, and the
wall factor by DECISIONS 2026-10-18 "7." = the least k >= 1 that keeps a ground-lit engine's (L = 1, p0) attached),
its functions copied here unchanged (nozzle_4j.py reads its input at import, so it cannot be imported), in mpmath at
30 digits. Input: engines_B.json (engines_B.ts.txt): every engine spec at c27b3754 with the ledger's nozzle model
(5d942b45) and a stand-in of it whose ground-lit exit area comes from a published exit diameter (Raptor 2: FAA 2022,
radius 25.718 in), as the plan's engineExitArea says.

1. Raptor 2 with the FAA area: thrust at sea level (L = 1 and L = 0.4) and in vacuum, to full precision; whether and
   how near the flow is to separating; the sensitivity to the inputs rounded in the data (gamma, eps, p_c, the exit
   diameter as copied).
2. Every engine, three points (sea level L = 1, sea level at the minimum throttle, vacuum L = 1): the ledger's code and
   the stand-in against the reference, worst relative difference (the general 1e-4 bound).

Run:  python3 nozzle_B.py <engines_B.json> > nozzle_B.txt
"""
import json, math, sys
import mpmath as mp

mp.mp.dps = 30
D = json.load(open(sys.argv[1]))
P0 = mp.mpf(D['P0'])

# ---- copied from nozzle_4j.py (unchanged)
def area_ratio(M, g):
    return (1 / M) * ((2 / (g + 1)) * (1 + (g - 1) / 2 * M * M)) ** ((g + 1) / (2 * (g - 1)))
def p_ratio(M, g):
    return (1 + (g - 1) / 2 * M * M) ** (-g / (g - 1))
def mach_of(eps, g):
    if eps <= 1: return mp.mpf(1)
    lo, hi = mp.mpf(1), mp.mpf(2)
    while area_ratio(hi, g) < eps: hi *= 2
    for _ in range(120):
        mid = (lo + hi) / 2
        if area_ratio(mid, g) < eps: lo = mid
        else: hi = mid
    return (lo + hi) / 2
def cf_vac(eps, g):
    pr = p_ratio(mach_of(eps, g), g)
    return mp.sqrt(2 * g * g / (g - 1) * (2 / (g + 1)) ** ((g + 1) / (g - 1)) * (1 - pr ** ((g - 1) / g))) + eps * pr
def schmucker(M, cap=True):
    M = max(mp.mpf(1), M)
    if cap: M = min(mp.mpf(5), M)
    return min(mp.mpf(1), (mp.mpf('1.88') * M - 1) ** mp.mpf('-0.64'))
class Nozzle:
    def __init__(self, fvac, ae, eps, g, ground_lit, rule):
        self.fvac, self.ae, self.eps, self.g = mp.mpf(fvac), mp.mpf(ae), mp.mpf(eps), mp.mpf(g)
        self.at = self.ae / self.eps
        self.pc = self.fvac / (self.at * cf_vac(self.eps, self.g))
        self.me = mach_of(self.eps, self.g)
        self.pe = self.pc * p_ratio(self.me, self.g)
        self.cap = rule != 'uncapped'
        self.k = mp.mpf(1)
        if rule in ('branch', 'uncapped') and ground_lit:
            self.k = max(mp.mpf(1), schmucker(self.me, self.cap) * P0 / self.pe * (1 + mp.mpf('1e-9')))
    def thrust(self, pa, L):
        pa, L = mp.mpf(pa), mp.mpf(L)
        if L <= 0: return mp.mpf(0), False, self.eps
        if pa <= 0 or self.ae <= 0: return L * self.fvac, False, self.eps
        f = lambda M: mp.log(L * self.k * self.pc * p_ratio(M, self.g)) - mp.log(pa * schmucker(M, self.cap))
        if f(self.me) >= 0:
            return max(mp.mpf(0), L * self.fvac - pa * self.ae), False, self.eps
        if f(mp.mpf('1.000001')) <= 0:
            Ms = mp.mpf(1)
        else:
            lo, hi = mp.mpf('1.000001'), self.me
            for _ in range(120):
                mid = (lo + hi) / 2
                if f(mid) > 0: lo = mid
                else: hi = mid
            Ms = (lo + hi) / 2
        es = area_ratio(Ms, self.g)
        return max(mp.mpf(0), L * self.pc * self.at * cf_vac(es, self.g) - pa * self.at * es), True, es
# ---- end of the copy

INCH = mp.mpf('0.0254')
R_FAA = mp.mpf('25.718') * INCH                     # FAA 2022, Appendix G, Table 1: nozzle exit radius 25.718 in
A_FAA = mp.pi * R_FAA ** 2
FV = mp.mpf(2500000)                                # parts.ts:545, Raptor 2 thrustVac 2500 kN
G, EPS, PC_REC, LMIN = mp.mpf('1.22'), mp.mpf('34.34'), mp.mpf('30e6'), mp.mpf('0.4')

def raptor(area=A_FAA, eps=EPS, g=G):
    n = Nozzle(FV, area, eps, g, True, 'branch')
    return n, n.thrust(P0, 1), n.thrust(P0, LMIN), n.thrust(0, 1)

n, sl1, slm, vac = raptor()
print('== 1. Raptor 2 with the FAA exit area (radius 25.718 in), eps 34.34, gamma 1.22 (methalox), F_vac 2,500 kN, rule-7 wall factor')
print('   exit area %s m^2 (%.10f)' % (mp.nstr(A_FAA, 15), float(A_FAA)))
print('   sea level, L = 1:    %s N  = F_vac - p0 A_e exactly? %s   separated: %s' % (mp.nstr(sl1[0], 15), mp.nstr(sl1[0] - (FV - P0 * A_FAA), 3), sl1[1]))
print('   sea level, L = 0.4:  %s N   separated: %s' % (mp.nstr(slm[0], 15), slm[1]))
print('   vacuum, L = 1:       %s N' % mp.nstr(vac[0], 15))
print('   flown chamber pressure %s MPa (the record\'s 30 MPa is shown, not flown); exit Mach %s; exit pressure %s kPa; wall factor k = %s'
      % (mp.nstr(n.pc / 1e6, 8), mp.nstr(n.me, 8), mp.nstr(n.pe / 1e3, 8), mp.nstr(n.k, 6)))
psep = lambda L: L * n.k * n.pe / schmucker(n.me)
print('   ambient pressure at which the exit would separate: %s kPa at L = 1 (%.3f p0), %s kPa at L = 0.4 (%.3f p0); the level at which p0 separates it: %s'
      % (mp.nstr(psep(1) / 1e3, 7), float(psep(1) / P0), mp.nstr(psep(LMIN) / 1e3, 7), float(psep(LMIN) / P0), mp.nstr(P0 / psep(1), 6)))
pair = (FV - mp.mpf(2300000)) / P0
print('   for comparison: the ledger\'s area from the catalogue pair %s m^2 gives %s N at L = 1 (the catalogue\'s 2,300 kN)' % (mp.nstr(pair, 8), mp.nstr(FV - P0 * pair, 10)))
print('   refs 4j printed 2,364.2 kN: |difference| %s N' % mp.nstr(abs(sl1[0] - mp.mpf('2364200')), 4))

print()
print('   sensitivity (the full law, re-evaluated; d = change against the line above, N and relative):')
base1, basem = sl1[0], slm[0]
def row(label, **kw):
    _, a, b, c = raptor(**kw)
    print('     %-58s L=1 %+12.3f N (%+.2e)%s;  L=0.4 %+12.3f N (%+.2e)%s;  vacuum %+.3f N'
          % (label, float(a[0] - base1), float((a[0] - base1) / base1), ' sep' if a[1] else '', float(b[0] - basem), float((b[0] - basem) / basem), ' sep' if b[1] else '', float(c[0] - FV)))
for g in ('1.215', '1.225', '1.20', '1.24'):
    row('gamma %s (1.22 %s)' % (g, 'rounded to 2 decimals' if g in ('1.215', '1.225') else 'range'), g=mp.mpf(g))
for e in ('34.335', '34.345', '34.48', '30', '25'):
    row('eps %s (%s)' % (e, {'34.335': 'last digit', '34.345': 'last digit', '34.48': 'FAA 2019 Raptor', '30': 'a lower Raptor 2 eps', '25': 'lower still'}[e]), eps=mp.mpf(e))
# p_c: not flown for an engine whose eps is given; if instead the eps were closed from the record's p_c (the rule for an
# engine with only p_c), eps would be:
def eps_for_pc(pc, area=A_FAA, g=G):
    f = lambda e: pc * (area / e) * cf_vac(e, g) - FV
    lo, hi = mp.mpf('1.5'), mp.mpf(2000)
    for _ in range(200):
        mid = mp.sqrt(lo * hi)
        if f(mid) > 0: lo = mid
        else: hi = mid
    return mp.sqrt(lo * hi)
for pc in ('30e6', '29.5e6', '30.5e6', '35e6'):
    e = eps_for_pc(mp.mpf(pc))
    row('p_c %s MPa, eps closed from it (%s) instead of 34.34' % (mp.nstr(mp.mpf(pc) / 1e6, 4), mp.nstr(e, 6)), eps=e)
d_dA = -P0
for label, area in (('radius 25.7175 in (FAA last digit -)', mp.pi * (mp.mpf('25.7175') * INCH) ** 2),
                    ('radius 25.7185 in (FAA last digit +)', mp.pi * (mp.mpf('25.7185') * INCH) ** 2),
                    ('area written 1.3406 m^2', mp.mpf('1.3406')),
                    ('diameter written 1.30647 m (6 s.f.)', mp.pi * mp.mpf('1.30647') ** 2 / 4),
                    ('diameter written 1.3065 m (5 s.f.)', mp.pi * mp.mpf('1.3065') ** 2 / 4),
                    ('diameter written 1.306 m', mp.pi * mp.mpf('1.306') ** 2 / 4),
                    ('diameter written 1.31 m (the ledger\'s note)', mp.pi * mp.mpf('1.31') ** 2 / 4),
                    ('the 2019 Raptor\'s exit, 51.226 in diameter', mp.pi * (mp.mpf('51.226') / 2 * INCH) ** 2)):
    row('%s: A %s m^2' % (label, mp.nstr(area, 8)), area=area)
print('     dF/dA_e at L = 1 = -p0 = %s N per m^2; dF/d(diameter) = -p0 pi d/2 = %s N per mm' % (mp.nstr(d_dA, 7), mp.nstr(-P0 * mp.pi * 2 * R_FAA / 2 / 1000, 5)))

# ---- 2. every engine
print()
print('== 2. every engine (%d specs at c27b3754, %d in the parts catalogue): the ledger\'s code and the FAA stand-in against the reference'
      % (len(D['rows']), sum(1 for r in D['rows'] if r['inParts'])))
worst = {}
detail = []
for r in D['rows']:
    for which in ('parked', 'faa'):
        p = r[which]
        if p['exitArea'] <= 0:
            continue
        ref = Nozzle(r['thrustVac'], p['exitArea'], p['expansionRatio'], p['gamma'], not r['vacuumOnly'], 'branch')
        lmin = r['minThrottle'] if r['minThrottle'] else 1.0
        pts = {'sl1': ref.thrust(P0, 1), 'slMin': ref.thrust(P0, lmin), 'vac1': ref.thrust(0, 1)}
        for key, (val, sep, _) in pts.items():
            rel = float(abs(p[key] - val) / max(val, 1))
            if rel > worst.get(which, (0, ''))[0]: worst[which] = (rel, '%s %s%s' % (r['name'], key, ' (separated)' if sep else ''))
            if r['name'] == 'Raptor 2': detail.append((which, key, float(val), p[key], rel, sep))
        if which == 'faa' and r['name'] == 'Raptor 2':
            print('   Raptor 2, reference on the stand-in\'s geometry: k %s (stand-in %s), exit area %.10f (stand-in %.10f), p_c %s (stand-in %.1f)'
                  % (mp.nstr(ref.k, 6), p['wallFactor'], float(ref.ae), p['exitArea'], mp.nstr(ref.pc, 10), p['chamberPressure']))
for which in ('parked', 'faa'):
    print('   %-7s worst relative difference over SL L=1, SL Lmin and vacuum: %.2e (%s)' % ({'parked': 'ledger', 'faa': 'stand-in'}[which], *worst[which]))
for which, key, val, mine, rel, sep in detail:
    print('   Raptor 2 %-8s %-6s reference %.6f N, code %.6f N, relative %.2e%s' % ({'parked': 'ledger', 'faa': 'stand-in'}[which], key, val, mine, rel, ' (separated)' if sep else ''))
# how close each engine's min-throttle sea-level point sits to the separation onset (where a table method errs most)
print('   the minimum-throttle sea-level points nearest the separation onset (ambient that separates / p0; the stand-in\'s geometry):')
near = []
for r in D['rows']:
    p = r['faa']
    if p['exitArea'] <= 0 or not r['minThrottle']: continue
    near.append((p['separationPressureMin'] / float(P0), r['name']))
for x, name in sorted(near, key=lambda t: abs(math.log(t[0])))[:6]:
    print('     %-26s %.4f' % (name, x))
