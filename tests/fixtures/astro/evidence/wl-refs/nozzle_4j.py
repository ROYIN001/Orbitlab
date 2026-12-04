"""W-L measurement 4j: the thrust law (docs/development/plan/S20-WL.md section 4; docs/development/reports/
W-L-measure-refs.md). Evidence only: no test reads it.

Reads engines.json as record.mjs wrote it: every engine the built-in vehicles and the parts catalogue fly, with
today's engineThrust (src/physics/vehicle.ts: F_vac - (F_vac - F_SL) min(1, p/p0), times the level) and the parked
branch's engineThrustAt (src/physics/nozzle.ts of 5d942b45) at sea level and in vacuum, at full and at the minimum
throttle, and the branch's nozzle geometry (exit area A_e, area ratio eps, gamma by propellant family). Evaluates the
law again here, independently of the branch's code, from the published formulas only, in mpmath at 30 digits:
  - isentropic area-Mach relation and pressure ratio (Sutton and Biblarz, Rocket Propulsion Elements, eqs. 3-14, 3-25);
  - ideal vacuum thrust coefficient C_F,vac = sqrt(2 g^2/(g-1) (2/(g+1))^((g+1)/(g-1)) (1 - (pe/pc)^((g-1)/g)))
    + eps pe/pc (Sutton eq. 3-30 with p_a = 0);
  - p_c from F_vac = p_c A_t C_F,vac(eps), A_t = A_e/eps;
  - attached flow at level L: F = L F_vac - p_a A_e;
  - Schmucker's separation criterion p_sep/p_a = (1.88 M_sep - 1)^-0.64 (NASA TM-77396, 1984, eq. 11; its data reach
    M = 5), with the wall pressure L k p_c (p/p0)(M); separated, the nozzle flies as if cut at the separation area
    ratio eps_s: F = L p_c A_t C_F,vac(eps_s) - p_a A_t eps_s. k is the factor on the wall pressure: 1 (the plain
    one-dimensional wall), or the branch's rule, the least k >= 1 that keeps (L = 1, p0) attached for an engine with
    a sea-level pair (worked out here from the same formulas, not read from the branch).
The geometry (A_e, eps, gamma) is the branch's model output, so this checks the law and its numerics, not the data.

Run:  python -I nozzle_4j.py <out-folder>
"""
import json, math, os, sys
import mpmath as mp

mp.mp.dps = 30
D = json.load(open(os.path.join(sys.argv[1], 'engines.json')))
P0 = mp.mpf(D['P0'])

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

rows = []
worst_parked = 0.0
worst_parked_name = ''
print('== 4j: thrust per engine, kN (SL = 101,325 Pa; Lmin = the catalogue minThrottle, - where the engine has none)')
print('   today = engineThrust x level; parked = the branch\'s engineThrustAt; ref = this script, branch rule for k;')
print('   ref k=1 = the plain one-dimensional wall; "sep" marks a separated nozzle in the ref; dev = today / ref - 1')
hdr = '%-26s %4s %6s %8s %8s | %8s %8s | %8s %8s | %8s %8s | %8s %8s | %7s %7s'
print(hdr % ('engine', 'vac?', 'Lmin', 'F_vac', 'F_SL', 'today', 'today', 'parked', 'parked', 'ref', 'ref', 'ref k=1', 'ref k=1', 'dev', 'dev'))
print(hdr % ('', '', '', 'catalog', 'catalog', 'SL L=1', 'SL Lmin', 'SL L=1', 'SL Lmin', 'SL L=1', 'SL Lmin', 'SL L=1', 'SL Lmin', 'L=1', 'Lmin'))
for r in D['rows']:
    p = r['parked']
    if p['exitArea'] <= 0:
        continue
    ground = not r['vacuumOnly']
    nb = Nozzle(r['thrustVac'], p['exitArea'], p['expansionRatio'], p['gamma'], ground, 'branch')
    n1 = Nozzle(r['thrustVac'], p['exitArea'], p['expansionRatio'], p['gamma'], ground, 'plain')
    nu = Nozzle(r['thrustVac'], p['exitArea'], p['expansionRatio'], p['gamma'], ground, 'uncapped')
    lmin = r['minThrottle'] if r['minThrottle'] else 1.0
    out = {}
    for lab, n in (('b', nb), ('1', n1), ('u', nu)):
        for L, tag in ((1.0, '1'), (lmin, 'min')):
            out[lab + tag] = n.thrust(P0, L)
        out[lab + 'vac'] = n.thrust(0, 1.0)
    # checks of the reference against itself: vacuum thrust and (ground-lit) the catalogue's sea-level thrust
    vac_err = float(abs(out['bvac'][0] - r['thrustVac']) / r['thrustVac'])
    sl_err = float(abs(out['b1'][0] - r['thrustSL']) / r['thrustSL']) if ground else None
    for key, mine in (('sl1', out['b1'][0]), ('slMin', out['bmin'][0]), ('vac1', out['bvac'][0])):
        rel = float(abs(p[key] - mine) / max(mine, 1))
        if rel > worst_parked: worst_parked, worst_parked_name = rel, '%s %s' % (r['name'], key)
    dev1 = r['today']['sl1'] / float(out['b1'][0]) - 1 if out['b1'][0] > 0 else float('nan')
    devm = r['today']['slMin'] / float(out['bmin'][0]) - 1 if out['bmin'][0] > 0 else float('nan')
    s = lambda t: '%7.1f%s' % (float(t[0]) / 1e3, '*' if t[1] else ' ')
    print('%-26s %4s %6s %8.1f %8.1f | %8.1f %8.1f | %8.1f %8.1f | %8s %8s | %8s %8s | %+6.1f%% %+6.1f%%' % (
        r['name'][:26], 'vac' if r['vacuumOnly'] else '', '%.2f' % r['minThrottle'] if r['minThrottle'] else '-', r['thrustVac'] / 1e3,
        r['thrustSL'] / 1e3, r['today']['sl1'] / 1e3, r['today']['slMin'] / 1e3, p['sl1'] / 1e3, p['slMin'] / 1e3,
        s(out['b1']), s(out['bmin']), s(out['11']), s(out['1min']), 100 * dev1, 100 * devm))
    rows.append(dict(name=r['name'], vac=r['vacuumOnly'], lmin=r['minThrottle'], dev1=dev1, devm=devm, vac_err=vac_err, sl_err=sl_err,
                     k=float(nb.k), me=float(nb.me), pe=float(nb.pe), pc=float(nb.pc), sep1_plain=out['11'][1], sepmin=out['bmin'][1],
                     sep1u=out['u1'][1], diff_uncapped=float(abs(out['umin'][0] - out['bmin'][0]) / max(out['bmin'][0], 1)),
                     today_sl1=r['today']['sl1'], ref_sl1=float(out['b1'][0]), es_min=float(out['bmin'][2]), eps=float(nb.eps),
                     dev_att=r['today']['slMin'] / float(lmin * nb.fvac - P0 * nb.ae) - 1 if lmin * nb.fvac > P0 * nb.ae else float('nan')))
print('   (* = separated in the reference)')
print()
print('largest |parked - ref| / ref over SL L=1, SL Lmin and vacuum: %.2e (%s)' % (worst_parked, worst_parked_name))
print('reference self-checks: vacuum thrust against the catalogue at most %.1e relative; ground-lit sea-level thrust at L=1 against the catalogue at most %.1e'
      % (max(x['vac_err'] for x in rows), max(x['sl_err'] for x in rows if x['sl_err'] is not None)))
thr = [x for x in rows if not x['vac'] and x['lmin']]
print('ground-lit engines with a minimum throttle (%d): today at Lmin at sea level is %+.1f%% to %+.1f%% against the reference' % (
    len(thr), 100 * min(x['devm'] for x in thr), 100 * max(x['devm'] for x in thr)))
for x in sorted(thr, key=lambda x: -x['devm']):
    print('   %-26s Lmin %.2f  today %+5.1f%%  (against the attached law alone, L F_vac - p0 A_e: %+5.1f%%; ref separated at Lmin: %s; eps_s %.1f of %.1f)'
          % (x['name'], x['lmin'], 100 * x['devm'], 100 * x['dev_att'], 'yes' if x['sepmin'] else 'no', x['es_min'], x['eps']))
vac = [x for x in rows if x['vac']]
print('vacuum engines at sea level, L = 1 (today flies F_vac there; the reference separates):')
for x in vac:
    print('   %-26s today / ref %.2f   (exit Mach %.2f%s)' % (x['name'], x['dev1'] + 1, x['me'], ', beyond Schmucker\'s M <= 5: capped' if x['me'] > 5 else ''))
print('ground-lit engines whose plain one-dimensional wall (k = 1) separates at full thrust at sea level (k needed by the branch rule):')
for x in rows:
    if not x['vac'] and x['sep1_plain']:
        print('   %-26s k = %.2f, exit Mach %.2f, p_e %.0f Pa' % (x['name'], x['k'], x['me'], x['pe']))
print('effect of capping Schmucker\'s criterion at M = 5 (the branch caps): largest change at SL Lmin %.2e relative' % max(x['diff_uncapped'] for x in rows))

# ------------------------------------------------------------------ published exit areas (M-PHYSICS-083)
# What could be read from this machine on 2026-12-01 (curl through the session's proxy; the report lists every
# address tried). Only the two FAA appendices give a Raptor exit dimension; the F-1's 16:1 area ratio is in the
# Saturn V flight manual SA-503 (NTRS 19750063889, section 2, "increases the thrust chamber expansion ratio to
# 16:1") with no throat or exit size found in its text; no primary Vulcain 2.1 exit size was found.
INCH = 0.0254
print()
print('== M-PHYSICS-083: exit areas implied by the catalogue pair, A_e = (F_vac - F_SL)/p0, against what was read')
cat = {r['name']: r for r in D['rows']}
src = {
    'Raptor 2': ('FAA, Appendix G, Exhaust Plume Calculations, report 2022-001P (31 May 2022), Table 1: "Nozzle exit radius Rj (in) 25.718" (Raptor2 booster engine)',
                 math.pi * (25.718 * INCH) ** 2),
    'Raptor (2019)': ('FAA, Appendix G, report 2019-001b (18 June 2019), Table 1: "Nozzle exit diameter (in) 51.226", "Throat Radius (in) 4.362" (Raptor, Pc 3669.5 psia)',
                      math.pi * (51.226 / 2 * INCH) ** 2),
}
for name, (where, area) in src.items():
    r = cat.get('Raptor 2')
    implied = (r['thrustVac'] - r['thrustSL']) / float(P0)
    fsl = r['thrustVac'] - float(P0) * area
    print('   %-14s published %.4f m^2 (%s)' % (name, area, where))
    print('   %-14s implied by the catalogue pair %.4f m^2: %+.1f%% in area; sea-level thrust from the law with the published area %.1f kN against the catalogue %.1f kN (%+.2f%%)'
          % ('', implied, 100 * (implied / area - 1), fsl / 1e3, r['thrustSL'] / 1e3, 100 * (fsl / r['thrustSL'] - 1)))
print('   Raptor (2019) area ratio from the same table: (51.226/2 / 4.362)^2 = %.2f' % ((51.226 / 2 / 4.362) ** 2))
for name in ('Vulcain 2.1', 'F-1', 'Merlin 1D'):
    r = cat[name]
    print('   %-14s implied by the catalogue pair %.4f m^2; no primary exit size read here' % (name, (r['thrustVac'] - r['thrustSL']) / float(P0)))
