"""Phase 3 pre-check: the reference propagator's constant-thrust maneuver, tried once.
(1) the mass after the burn against m0 - F/(Isp g0) dt; (2) in two-body motion, a burn along the velocity, made
shorter and stronger at the same delta-v, tends to the impulsive answer (ImpulseManeuver): how fast; (3) the same
burn at level D; (4) the reference's own noise: two tolerances."""
import numpy as np
from ok import *
from org.orekit.forces.maneuvers import ConstantThrustManeuver, ImpulseManeuver
from org.orekit.attitudes import LofOffset
from org.orekit.frames import LOFType
from org.orekit.propagation.events import DateDetector
from org.orekit.utils import Constants

G0 = float(Constants.G0_STANDARD_GRAVITY)
name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
law = LofOffset(gcrf, LOFType.TNW)        # the body's x axis along the velocity
ISP, M0 = 300.0, 1000.0
tb, tend = t0.shiftedBy(1800.0), t0.shiftedBy(3 * 3600.0)
print('standard gravity of the reference:', G0)


def fly(forces, thrust, duration, ptol=1e-9, centre=True):
    p = propagator(o, forces, ptol, mass=M0, maxstep=60.0)
    p.setAttitudeProvider(law)
    start = tb.shiftedBy(-duration / 2) if centre else tb
    p.addForceModel(ConstantThrustManeuver(start, duration, thrust, ISP, Vector3D.PLUS_I))
    s = p.propagate(tend)
    return np.array(pv6(s)), float(s.getMass())


def impulse(forces, dv):
    p = propagator(o, forces, 1e-9, mass=M0, maxstep=60.0)
    p.setAttitudeProvider(law)
    p.addEventDetector(ImpulseManeuver(DateDetector([tb]), Vector3D(dv, 0.0, 0.0), ISP))
    s = p.propagate(tend)
    return np.array(pv6(s)), float(s.getMass())


DV = 10.0
m1 = M0 * math.exp(-DV / (ISP * G0))
for lab in ('A', 'D'):
    forces = dict(levels(name))[lab]
    yi, mi = impulse(forces, DV)
    print(f'level {lab}: impulse of {DV} m/s: mass {mi:.9f} kg (rocket equation {m1:.9f})')
    for duration in (600.0, 60.0, 6.0, 0.6):
        thrust = (M0 - m1) * ISP * G0 / duration        # the thrust that uses the same propellant in this time
        y, m = fly(forces, thrust, duration)
        yc, mc = fly(forces, thrust, duration, ptol=1e-7)
        expect = M0 - thrust / (ISP * G0) * duration
        print(f'   burn of {duration:6.1f} s at {thrust:9.2f} N centred on the impulse: mass {m:.9f} kg (flow law {expect:.9f}, difference {m - expect:+.1e}); '
              f'from the impulsive answer at the end {np.linalg.norm(y[:3] - yi[:3]):.3e} m; two tolerances {np.linalg.norm(y[:3] - yc[:3]):.1e} m')
