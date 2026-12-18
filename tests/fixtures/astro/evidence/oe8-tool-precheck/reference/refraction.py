"""OE-8 Task 4 reference ask: Orekit 13.1.9 refraction models on a grid, and one pass through AngularRadioRefractionModifier."""
import sys, math, json
sys.path.insert(0, '/home/user/wt-oe8t3c/tests/fixtures/astro/evidence/p3-precheck')
from ok import *
from org.orekit.models.earth import EarthStandardAtmosphereRefraction, ITURP834AtmosphericRefraction
from org.orekit.estimation.measurements import AngularAzEl, ObservableSatellite, GroundStation
from org.orekit.estimation.measurements.modifiers import AngularRadioRefractionModifier
from org.orekit.bodies import GeodeticPoint
from org.orekit.frames import TopocentricFrame
GRID = [-3, -2.5, -2, -1, 0, 0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 45, 60, 89.8, 89.9]
ARC = 180 * 60 / math.pi   # arcmin per rad
def app(h):
    """The app's model as the request writes it: h true elevation, deg, held at -2; P 1010 hPa, T 10 C."""
    h = max(h, -2.0)
    return 1.02 / math.tan(math.radians(h + 10.3 / (h + 5.11))) * (1010 / 1010) * (283 / (273 + 10))
std_default = EarthStandardAtmosphereRefraction()
std_1010 = EarthStandardAtmosphereRefraction(101000.0, 283.15)
itu0, itu2850 = ITURP834AtmosphericRefraction(0.0), ITURP834AtmosphericRefraction(2850.0)
rows = []
for e in GRID:
    r = math.radians(e)
    rows.append({'elevation': e,
                 'standardDefault': float(std_default.getRefraction(r)) * ARC,
                 'standard101000Pa283.15K': float(std_1010.getRefraction(r)) * ARC,
                 'itu834at0m': float(itu0.getRefraction(r)) * ARC,
                 'itu834at2850m': float(itu2850.getRefraction(r)) * ARC,
                 'appAsDescribed': app(e)})
limits = {'standard': {'defaultPressurePa': float(std_default.getPressure()), 'defaultTemperatureK': float(std_default.getTemperature()),
                       'zeroAtOrBelowDeg': -2.0, 'zeroAtOrAboveDeg': 89.89},
          'itu834': {'at0m': {'thetaMinDeg': math.degrees(float(itu0.getThetaMin())), 'theta0Deg': math.degrees(float(itu0.getTheta0()))},
                     'at2850m': {'thetaMinDeg': math.degrees(float(itu2850.getThetaMin())), 'theta0Deg': math.degrees(float(itu2850.getTheta0()))}}}
# below elev_star the ITU model returns a constant: find where it stops changing
for name, m in (('at0m', itu0), ('at2850m', itu2850)):
    lo = [float(m.getRefraction(math.radians(x / 10))) for x in range(-60, 1)]
    k = max(i for i in range(len(lo)) if lo[i] == lo[0])
    limits['itu834'][name]['heldBelowDeg'] = (-60 + k) / 10
    limits['itu834'][name]['heldValueArcmin'] = lo[0] * ARC
# one pass from Bangkok
t = json.load(open('/home/user/wt-oe8t3c/tests/fixtures/astro/trajectories/orekit-station.json'))
p = propagator(cart(t['levels']['D']['states'][0]), dict(levels('station'))['D'], 1e-9)
topo = TopocentricFrame(earth, GeodeticPoint(math.radians(13.736), math.radians(100.523), 10.0), 'Bangkok')
st = GroundStation(topo)
for g in ('PrimeMeridianOffset', 'PrimeMeridianDrift', 'PolarOffsetX', 'PolarDriftX', 'PolarOffsetY', 'PolarDriftY'):
    getattr(st, f'get{g}Driver')().setReferenceDate(t0)
sat = ObservableSatellite(0)
radio = AngularRadioRefractionModifier(ITURP834AtmosphericRefraction(10.0))
optical = AngularRadioRefractionModifier(EarthStandardAtmosphereRefraction())
pas, k, started = [], 0, False
while k * 30 <= 86400:
    d = t0.shiftedBy(k * 30.0); s = p.propagate(d)
    el = float(topo.getElevation(s.getPVCoordinates(gcrf).getPosition(), gcrf, d))
    if el > 0:
        started = True
        vals = {}
        for name, mod in (('none', None), ('radio', radio), ('optical', optical)):
            m = AngularAzEl(st, d, [math.pi, 0.0], [1e-4, 1e-4], [1.0, 1.0], sat)
            if mod is not None: m.addModifier(mod)
            vals[name] = [float(x) for x in m.estimate(0, 0, [s]).getEstimatedValue()]
        g = math.degrees(vals['none'][1])
        pas.append({'seconds': k * 30.0, 'elevationDeg': g,
                    'radioAddsArcmin': (vals['radio'][1] - vals['none'][1]) * ARC,
                    'standardAddsArcmin': (vals['optical'][1] - vals['none'][1]) * ARC,
                    'appAsDescribedArcmin': app(g),
                    'azimuthChanged': vals['radio'][0] != vals['none'][0]})
    elif started:
        break
    k += 1
out = {'what': 'Orekit 13.1.9 atmospheric refraction (EarthStandardAtmosphereRefraction, ITURP834AtmosphericRefraction) for OE-8 Task 4; arcmin; elevations in deg',
       'grid': rows, 'limits': limits,
       'pass': {'orbit': 'PF-16 station, level D, from 2024-03-20T12:00 UTC', 'site': '13.736 N 100.523 E 10 m (WGS 84)', 'step': 30,
                'modifiers': 'AngularRadioRefractionModifier(ITURP834AtmosphericRefraction(10 m)) and AngularRadioRefractionModifier(EarthStandardAtmosphereRefraction())', 'instants': pas}}
json.dump(out, open('/home/user/ref/t10/refraction.json', 'w'), indent=1)
print(json.dumps(rows, indent=0)[:200])
