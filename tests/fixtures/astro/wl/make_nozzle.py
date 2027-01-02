"""The thrust law's reference (plan S20-WL, Task 1, `astro-wl: the nozzle law`), written again by the reference author from
the published formulas, without the branch's code. Writes nozzle.json beside itself.

For every engine part of src/data/parts.ts (engines.json, record_engines.test.ts.txt at the base commit), per engine:
the thrust at sea level (101,325 Pa) at level 1 and at the minimum throttle (`minThrottle`, 1 where the part has none),
and in vacuum at level 1, in mpmath at 30 digits:
  - isentropic flow: area ratio A/A* = (1/M) [(2/(g+1)) (1 + (g-1)/2 M^2)]^((g+1)/(2(g-1))) and pressure ratio
    p/p_c = (1 + (g-1)/2 M^2)^(-g/(g-1)) (Sutton and Biblarz, Rocket Propulsion Elements, eqs. 3-14, 3-25), the exit Mach
    number M_e the supersonic root of A/A* = eps;
  - the ideal vacuum thrust coefficient C_F,vac(eps) = sqrt(2 g^2/(g-1) (2/(g+1))^((g+1)/(g-1)) (1 - (p_e/p_c)^((g-1)/g)))
    + eps p_e/p_c (Sutton eq. 3-30 with p_a = 0), and F_vac = p_c A_t C_F,vac(eps), A_t = A_e / eps;
  - attached flow at level L: F = L F_vac - p_a A_e;
  - Schmucker's separation criterion p_sep / p_a = (1.88 M - 1)^-0.64 (NASA TM-77396, 1984, eq. 11), at most 1, its M
    held to [1, 5] (its data reach M = 5), on the wall pressure L k p_c (p/p_c)(M): the flow separates inside the bell
    where the wall pressure falls to it; separated, the nozzle flies as if cut there, at eps_s = A/A*(M_s):
    F = L p_c A_t C_F,vac(eps_s) - p_a A_t eps_s;
  - k, the factor on the wall pressure, by the rule the owner decided (DECISIONS 2026-10-18, "7."): for an engine with a
    sea-level pair (not vacuum-only), the least k >= 1 that keeps its full-thrust sea-level point attached,
    k = max(1, (p0 / p_e) (1.88 M_e - 1)^-0.64); 1 for a vacuum-only engine.
The geometry, per engine, from its record (below) and its catalogue pair:
  - g by the record's propellant family (hydrolox 1.26, kerolox 1.22, methalox 1.22, hypergolic 1.24, solid 1.18);
  - A_e from the record's exit diameter where it gives one (n nozzles of diameter d: n pi d^2 / 4), else, for an engine
    with a sea-level pair, implied by it, (F_vac - F_SL) / p0, else (a vacuum-only engine without a diameter) from its
    area ratio and chamber pressure, eps F_vac / (p_c C_F,vac(eps));
  - eps the record's, else the root of p_c (A_e / eps) C_F,vac(eps) = F_vac for the record's p_c;
  - p_c closed from F_vac and the geometry where eps and A_e are both known (the record's p_c is then not flown).
The records (eps, p_c, the exit diameters, the family) are the ledger's src/data/nozzles.ts at 5d942b45 (11b0cbbc), as
tests/fixtures/astro/evidence/wl-precheck/b/engines_B.json records them, copied here as data, with Raptor 2's exit
diameter from the FAA's exit radius, 25.718 in (FAA, Appendix G, Exhaust Plume Calculations, report 2022-001P, Table 1),
by the plan's answer 11.ก, and the two Rutherfords' as src/data/nozzles.ts has them since 2027-01-02 (#377).

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_nozzle.py
"""
import json, pathlib, sys
import mpmath as mp

mp.mp.dps = 30
HERE = pathlib.Path(__file__).resolve().parent
INCH = 0.0254
P0 = mp.mpf(101325)
GAMMA = {'hydrolox': '1.26', 'kerolox': '1.22', 'methalox': '1.22', 'hypergolic': '1.24', 'solid': '1.18'}
RECORDS = {
    'RD-108A': {'family': 'kerolox', 'chamberPressure': 5440000},
    'RD-107A': {'family': 'kerolox', 'chamberPressure': 6000000},
    'RD-0110': {'family': 'kerolox', 'expansionRatio': 30, 'chamberPressure': 6800000},
    'RD-0124': {'family': 'kerolox', 'expansionRatio': 250, 'chamberPressure': 15690000},
    'S5.92': {'family': 'hypergolic', 'expansionRatio': 64, 'chamberPressure': 9610000},
    'RD-276': {'family': 'hypergolic', 'expansionRatio': 26.2, 'chamberPressure': 16500000},
    'RD-0210/0211': {'family': 'hypergolic', 'chamberPressure': 14700000},
    'RD-0213 + RD-0214': {'family': 'hypergolic', 'chamberPressure': 14700000},
    'S5.98M': {'family': 'hypergolic', 'expansionRatio': 74, 'chamberPressure': 9800000},
    'RD-191': {'family': 'kerolox', 'expansionRatio': 37, 'chamberPressure': 25800000},
    'RD-0124A': {'family': 'kerolox', 'expansionRatio': 250, 'chamberPressure': 15690000},
    'Merlin 1D': {'family': 'kerolox', 'expansionRatio': 16, 'chamberPressure': 9700000},
    'Merlin Vacuum': {'family': 'kerolox', 'expansionRatio': 165, 'chamberPressure': 9700000},
    'RD-180': {'family': 'kerolox', 'expansionRatio': 36.87, 'chamberPressure': 26700000},
    'GEM-63': {'family': 'solid', 'expansionRatio': 14},
    'RL10C-1': {'family': 'hydrolox', 'expansionRatio': 130, 'exitDiameter': {'value': 1.4478, 'nozzles': 1}},
    'BE-4': {'family': 'methalox', 'chamberPressure': 14000000},
    'GEM-63XL': {'family': 'solid', 'expansionRatio': 14},
    'RL10C-1-1': {'family': 'hydrolox', 'expansionRatio': 155, 'exitDiameter': {'value': 1.5748, 'nozzles': 1}},
    'Vulcain 2.1': {'family': 'hydrolox', 'chamberPressure': 12080000},
    'P120C': {'family': 'solid', 'expansionRatio': 16},
    'Vinci': {'family': 'hydrolox', 'expansionRatio': 174, 'chamberPressure': 6000000, 'exitDiameter': {'value': 1.82, 'nozzles': 1}},
    'Zefiro 40': {'family': 'solid', 'expansionRatio': 25},
    'Zefiro 9': {'family': 'solid', 'expansionRatio': 58},
    'AVUM+ (RD-869)': {'family': 'hypergolic', 'expansionRatio': 60, 'chamberPressure': 2040000},
    'YF-21C (4× YF-20C)': {'family': 'hypergolic', 'expansionRatio': 12.69, 'chamberPressure': 7100000},
    'YF-24C (YF-22C + 4× YF-23C)': {'family': 'hypergolic', 'chamberPressure': 7100000},
    'YF-25': {'family': 'hypergolic', 'expansionRatio': 12.69, 'chamberPressure': 7100000},
    'YF-75': {'family': 'hydrolox', 'expansionRatio': 80, 'chamberPressure': 3760000},
    'LE-7A': {'family': 'hydrolox', 'expansionRatio': 51.9, 'chamberPressure': 12000000},
    'SRB-A3': {'family': 'solid', 'expansionRatio': 12},
    'LE-5B': {'family': 'hydrolox', 'expansionRatio': 110, 'chamberPressure': 3580000},
    'YF-77': {'family': 'hydrolox', 'expansionRatio': 49, 'chamberPressure': 10100000},
    'YF-100': {'family': 'kerolox', 'expansionRatio': 35, 'chamberPressure': 18000000},
    'YF-75D': {'family': 'hydrolox', 'expansionRatio': 80, 'chamberPressure': 4099999.9999999995},
    'LE-9': {'family': 'hydrolox', 'expansionRatio': 37, 'chamberPressure': 10000000},
    'SRB-3': {'family': 'solid', 'expansionRatio': 12},
    'LE-5B-3': {'family': 'hydrolox', 'expansionRatio': 110, 'chamberPressure': 3610000},
    'S139': {'family': 'solid', 'expansionRatio': 8},
    'PSOM-XL': {'family': 'solid', 'expansionRatio': 10},
    'Vikas': {'family': 'hypergolic', 'chamberPressure': 5850000},
    'HPS3': {'family': 'solid', 'expansionRatio': 50},
    'L-2-5': {'family': 'hypergolic', 'expansionRatio': 60, 'chamberPressure': 900000},
    'Rutherford': {'family': 'kerolox', 'expansionRatio': 14},
    'Rutherford Vacuum': {'family': 'kerolox', 'expansionRatio': 100, 'chamberPressure': 5300000},
    'Curie': {'family': 'hypergolic', 'expansionRatio': 60, 'chamberPressure': 1000000},
    'Raptor 2': {'family': 'methalox', 'expansionRatio': 34.34, 'chamberPressure': 30000000, 'exitDiameter': {'value': 2 * 25.718 * INCH, 'nozzles': 1}},
    'Raptor 2 / RVac': {'family': 'methalox', 'chamberPressure': 30000000},
    'RD-108 (8D75PS)': {'family': 'kerolox', 'chamberPressure': 5100000},
    'RD-107 (8D74PS)': {'family': 'kerolox', 'chamberPressure': 5880000},
    'RD-108 (8D75K)': {'family': 'kerolox', 'chamberPressure': 5100000},
    'RD-107 (8D74K)': {'family': 'kerolox', 'chamberPressure': 5880000},
    'RD-0109': {'family': 'kerolox', 'expansionRatio': 25.1, 'chamberPressure': 5000000},
    'F-1': {'family': 'kerolox', 'expansionRatio': 16, 'chamberPressure': 7000000},
    'J-2': {'family': 'hydrolox', 'expansionRatio': 27.5, 'chamberPressure': 5260000, 'exitDiameter': {'value': 1.9619589574852854, 'nozzles': 1}},
}

def area_ratio(M, g):
    return (1 / M) * ((2 / (g + 1)) * (1 + (g - 1) / 2 * M * M)) ** ((g + 1) / (2 * (g - 1)))

def p_ratio(M, g):
    return (1 + (g - 1) / 2 * M * M) ** (-g / (g - 1))

def mach_of(eps, g):
    """The supersonic Mach number of the area ratio eps, by bisection."""
    lo, hi = mp.mpf(1), mp.mpf(2)
    while area_ratio(hi, g) < eps:
        hi *= 2
    for _ in range(200):
        mid = (lo + hi) / 2
        if area_ratio(mid, g) < eps: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def cf_vac(eps, g):
    pr = p_ratio(mach_of(eps, g), g)
    return mp.sqrt(2 * g * g / (g - 1) * (2 / (g + 1)) ** ((g + 1) / (g - 1)) * (1 - pr ** ((g - 1) / g))) + eps * pr

def schmucker(M):
    M = min(mp.mpf(5), max(mp.mpf(1), M))
    return min(mp.mpf(1), (mp.mpf('1.88') * M - 1) ** mp.mpf('-0.64'))

def eps_from_pc(pc, ae, fvac, g):
    """The root of pc (ae / eps) C_F,vac(eps) = fvac: the left side falls as eps grows."""
    f = lambda e: pc * ae / e * cf_vac(e, g) - fvac
    lo, hi = mp.mpf('1.0001'), mp.mpf(2)
    while f(hi) > 0:
        hi *= 2
    assert f(lo) > 0
    for _ in range(200):
        mid = (lo + hi) / 2
        if f(mid) > 0: lo = mid
        else: hi = mid
    return (lo + hi) / 2

class Engine:
    def __init__(self, part, rec):
        self.g = mp.mpf(GAMMA[rec['family']])
        self.fvac, fsl = mp.mpf(part['thrustVac']), mp.mpf(part['thrustSL'])
        ground = not part['vacuumOnly']
        eps = rec.get('expansionRatio'); pc = rec.get('chamberPressure'); dia = rec.get('exitDiameter')
        if dia is not None:
            self.ae, self.basis = dia['nozzles'] * mp.pi * (mp.mpf(dia['value']) / 2) ** 2, 'diameter'
        elif ground:
            self.ae, self.basis = (self.fvac - fsl) / P0, 'pair'
        else:
            e = mp.mpf(eps)
            self.ae, self.basis = e * self.fvac / (mp.mpf(pc) * cf_vac(e, self.g)), 'area ratio and chamber pressure'
        if eps is not None:
            self.eps = mp.mpf(eps)
            self.pc = self.fvac / (self.ae / self.eps * cf_vac(self.eps, self.g))
        else:
            self.pc = mp.mpf(pc)
            self.eps = eps_from_pc(self.pc, self.ae, self.fvac, self.g)
        self.at = self.ae / self.eps
        self.me = mach_of(self.eps, self.g)
        self.pe = self.pc * p_ratio(self.me, self.g)
        self.k = max(mp.mpf(1), schmucker(self.me) * P0 / self.pe) if ground else mp.mpf(1)
        # the inputs this geometry used, which the test holds to the catalogue
        self.uses = ['thrustVac'] + (['thrustSL'] if self.basis == 'pair' else [])

    def thrust(self, pa, L):
        pa, L = mp.mpf(pa), mp.mpf(L)
        if pa == 0:
            return L * self.fvac, False
        wall = lambda M: L * self.k * self.pc * p_ratio(M, self.g) - pa * schmucker(M)
        if wall(self.me) >= 0:
            return L * self.fvac - pa * self.ae, False
        lo, hi = mp.mpf(1), self.me
        if wall(lo) <= 0:
            ms = lo
        else:
            for _ in range(200):
                mid = (lo + hi) / 2
                if wall(mid) > 0: lo = mid
                else: hi = mid
            ms = (lo + hi) / 2
        es = area_ratio(ms, self.g)
        return L * self.pc * self.at * cf_vac(es, self.g) - pa * self.at * es, True

cat = json.loads((HERE / 'engines.json').read_text())
rows = []
for part in cat['engines']:
    rec = RECORDS[part['name']]
    assert rec['family'] == part['family'], part['name']
    e = Engine(part, rec)
    lmin = part['minThrottle'] if part['minThrottle'] is not None else 1.0
    sl1, sep1 = e.thrust(P0, 1)
    slm, sepm = e.thrust(P0, lmin)
    vac, _ = e.thrust(0, 1)
    rows.append({
        'name': part['name'], 'id': part['id'], 'family': rec['family'], 'vacuumOnly': part['vacuumOnly'],
        'inputs': {k: part[k] for k in e.uses}, 'minThrottle': lmin, 'record': rec,
        'geometry': {'basis': e.basis, 'exitArea': float(e.ae), 'expansionRatio': float(e.eps), 'chamberPressure': float(e.pc),
                     'gamma': float(e.g), 'exitMach': float(e.me), 'exitPressure': float(e.pe), 'wallFactor': float(e.k)},
        'seaLevel': float(sl1), 'seaLevelSeparated': sep1, 'seaLevelMinThrottle': float(slm), 'seaLevelMinThrottleSeparated': sepm,
        'vacuum': float(vac),
    })

raptor = next(r for r in rows if r['name'] == 'Raptor 2')
faa_area = mp.pi * (mp.mpf('25.718') * mp.mpf('0.0254')) ** 2
out = {
    'generator': 'tests/fixtures/astro/wl/make_nozzle.py',
    'libraries': 'mpmath %s at %d digits; Python %s' % (mp.__version__, mp.mp.dps, '.'.join(map(str, sys.version_info[:3]))),
    'engines': 'engines.json (record_engines.test.ts.txt at %s)' % cat['commit'],
    'p0': 101325,
    'raptor2': {'faaExitRadiusInches': 25.718, 'exitArea': float(faa_area), 'seaLevel': raptor['seaLevel'],
                'closedForm': float(mp.mpf(raptor['inputs']['thrustVac']) - P0 * faa_area),
                'note': 'F_vac - p0 A_e: rule 7 keeps the full-thrust sea-level point attached, so gamma, eps and p_c cannot move it'},
    'note': 'per engine part: thrusts in N per engine at sea level (101,325 Pa) at level 1 and at the minimum throttle, and in vacuum at level 1; inputs: the catalogue values the geometry used',
    'rows': rows,
}

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

(HERE / 'nozzle.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('nozzle.json: %d engines; Raptor 2 exit area %.10f m^2, sea level %.6f N (closed form %.6f N)' % (
    len(rows), float(faa_area), raptor['seaLevel'], out['raptor2']['closedForm']))
