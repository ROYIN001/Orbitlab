"""Independent OE-4 witnesses. See README.md for inputs and pinned tools.
No application code, application output or numerical adjustment from a run.
"""
import json
from pathlib import Path
import sys
import numpy as np
from numpy.linalg import norm
from scipy.integrate import solve_ivp
from scipy.optimize import brentq, root
from scipy.spatial.transform import Rotation
from mpmath import mp

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'evidence/p3-precheck'))
import ok
from org.orekit.attitudes import FrameAlignedProvider
from org.orekit.forces.maneuvers import ConstantThrustManeuver
from org.orekit.utils import PVCoordinates
from org.orekit.orbits import CartesianOrbit
from org.hipparchus.geometry.euclidean.threed import Vector3D

G = 9.80665
R = 6378137.
MU = 398600441800000.    # planner
FIELD = ok.GM           # EGM2008
assert FIELD == 398600441500000.
mp.dps = 60


def step(t, y, mass, dt, j2, isp, force=None):
    """Orekit at absolute dates. Independent forward and backward coasts."""
    date = ok.t0.shiftedBy(float(t))
    orbit = CartesianOrbit(PVCoordinates(Vector3D(*map(float, y[:3])), Vector3D(*map(float, y[3:]))),
                           ok.gcrf, date, FIELD)
    p = ok.propagator(orbit, [ok.hf2] if j2 else [], 1.e-9, mass=mass, maxstep=30.)
    p.setAttitudeProvider(FrameAlignedProvider(ok.gcrf))
    if force is not None:
        p.addForceModel(ConstantThrustManeuver(date, float(dt), float(norm(force)), float(isp),
                                               Vector3D(*map(float, force / norm(force)))))
    s = p.propagate(date.shiftedBy(float(dt)))
    return np.array(ok.pv6(s)), float(s.getMass())


def orekit(name, initial, j2, mass, isp, arcs):
    result = dict(name=name, initial=initial.tolist(), j2=j2, mass=mass, isp=isp, arcs=[])
    t, y = 0., initial
    for seconds, force in arcs:
        dt = float(seconds)
        end, kg = step(t, y, mass, dt, j2, isp, force)
        row = dict(seconds=dt, end=end.tolist(), mass=kg)
        if force is not None:
            c = isp * G
            assert abs(kg - (mass - dt * norm(force) / c)) < 1.e-7
            a, _ = step(t, y, mass, dt/2, j2, isp)
            b, _ = step(t+dt, end, kg, -dt/2, j2, isp)
            dv = -c * np.log1p(-dt * norm(force) / (mass*c))
            row.update(force=force.tolist(), loss=dv-norm(b[3:]-a[3:]))
        result['arcs'].append(row)
        t, y, mass = t+dt, end, kg
    return result


def short(dt, dv=10., mass=1000., isp=320.):
    r, n = R+400000, np.sqrt(MU/(R+400000)**3)
    angle = -n*dt/2
    sn, cs = np.sin(angle), np.cos(angle)
    y = np.array([r*cs, r*sn, 0., -r*n*sn, r*n*cs, 0.])
    c = isp*G
    thrust = -mass*c*np.expm1(-dv/c)/dt
    case = orekit('transverse', y, False, mass, isp, [(dt, np.array([0., thrust, 0.]))])
    z = mp.mpf(dv)/(2*mp.mpf(c))
    f = 3/z*(mp.coth(z)-1/z)
    case.update(dv=dv, robbins=float(mp.mpf(FIELD)/r**3*dv*dt**2*f/24))
    return case


def secular(initial, seconds):
    """Advance the orbital triad with two rotations. Avoid node singularities."""
    r, v = initial[:3], initial[3:]
    h = np.cross(r, v)
    z = h/norm(h)
    a = 1/(2/norm(r)-v@v/MU)
    ev = np.cross(v, h)/MU - r/norm(r)
    e = norm(ev)
    c = z[2]
    p, n = (h@h)/MU, np.sqrt(MU/a**3)
    k = 0.75*1.08262668e-3*(R/p)**2*n*seconds
    x = ev/e if e > 1e-12 else r/norm(r)
    y = np.cross(z, x)
    b = np.sqrt(1-e**2)
    E = np.arctan2(r@y/b, r@x+a*e)
    m = E-e*np.sin(E)+n*seconds+k*b*(3*c*c-1)
    E = brentq(lambda u: u-e*np.sin(u)-m, m-2, m+2, xtol=1.e-14)
    sn, cs = np.sin(E), np.cos(E)
    turn = Rotation.from_rotvec([0., 0., -2*k*c])*Rotation.from_rotvec(z*k*(5*c*c-1))
    return np.r_[a*turn.apply((cs-e)*x+b*sn*y), n*a/(1-e*cs)*turn.apply(-sn*x+b*cs*y)]


def meet(inc, di=0., node=0.):
    def circle(alt, i, raan, phase):
        a = R+alt
        rot = Rotation.from_euler('ZXZ', [raan, i, phase], degrees=True)
        return np.r_[a*rot.apply([1., 0., 0.]), np.sqrt(MU/a)*rot.apply([0., 1., 0.])]
    chaser = secular(circle(400000, inc, 0, 0), 600.)
    target = secular(circle(800000, inc+di, node, -6), 3400.)
    def miss(v):
        return secular(np.r_[chaser[:3], v], 2800.)[:3]-target[:3]
    fit = root(miss, chaser[3:], tol=1e-12)
    assert norm(miss(fit.x)) < 1.e-5
    end = secular(np.r_[chaser[:3], fit.x], 2800.)
    return dict(inc=inc, di=di, node=node, first=(fit.x-chaser[3:]).tolist(),
                last=(target[3:]-end[3:]).tolist())


def fly(y, seconds, mass, c, thrust, gm=FIELD, steer=False, method='DOP853'):
    def rhs(t, s):
        v = s[3:]
        f = norm(thrust)*v/norm(v) if steer else thrust
        return np.r_[v, -gm*s[:3]/norm(s[:3])**3+f/(mass-t*norm(thrust)/c)]
    run = solve_ivp(rhs, (0., seconds), y, method=method, rtol=2.e-13, atol=1.e-11)
    assert run.success
    return run.y[:, -1]


def curtis():
    mass, c, F, dt = 2000., 9.807*300, 10000., 261.1127
    y = np.array([6858000., 0., 0., 0., 7710.2, 0.])
    z = fly(y, dt, mass, c, np.array([0., F, 0.]), 398600e9, True, 'RK45')
    return dict(start=y.tolist(), duration=dt, mass=mass, thrust=F, c=c,
                dv=-c*np.log1p(-F*dt/(c*mass)), end=z.tolist())


def comsat(n):
    rp, ra, inc = R+250000, R+35786000, np.deg2rad(28.5)
    F, mass, c = 490., 5500., 321*G
    v0 = -np.sqrt(2*MU*rp/(ra*(ra+rp)))*np.array([0, np.cos(inc), np.sin(inc)])
    start = np.r_[[-ra, 0., 0.], v0]
    vc = np.sqrt(MU/ra)
    d = (np.array([0., -vc, 0.])-v0)/n
    centres = [0.]
    for j in range(1, n):
        a = 1/(2/ra - norm(v0+j*d)**2/MU)
        centres.append(centres[-1]+2*np.pi*np.sqrt(a**3/MU))

    def shoot(x, method='DOP853'):
        commands = [x[:3]] + [d]*(n-2) + [x[3:]] if n > 1 else [d]
        m, t, y = mass, 0., start
        for j, (u, tc) in enumerate(zip(commands, centres)):
            after = m*np.exp(-norm(u)/c)
            dt = (m-after)*c/F
            y = fly(y, tc-dt/2-t, m, c, np.zeros(3), FIELD if j else MU, method=method)
            y = fly(y, dt, m, c, F*u/norm(u), method=method)
            t, m = tc+dt/2, after
        return y, m, commands

    def residual(x):
        y, _, _ = shoot(x)
        r, v = y[:3], y[3:]
        return np.array([norm(r)-ra, r[2], 1000*(r@v)/ra, 1000*(norm(v)-vc),
                         1000*v[2], 1000*(norm(x[:3])-norm(x[3:]))])
    x = np.r_[d, d]
    if n > 1:
        x = root(residual, x, tol=1.e-11, options={'eps': 1.e-12}).x
        assert norm(residual(x)) < 1.e-3
    y, m, u = shoot(x)
    check, _, _ = shoot(x, 'RK45')
    assert norm(y[:3]-check[:3]) < .02 and norm(y[3:]-check[3:]) < .00002
    return dict(count=n, commands=[b.tolist() for b in u], end=y.tolist(), mass=m,
                dv=c*np.log(mass/m))


if __name__ == '__main__':
    initial = np.array([7078137., 0., 0., 0., 4650., 5880.])
    burns = [(72., np.array([-12., 260., 20.])), (1300., None),
             (44., np.array([250., 47., -63.]))]
    cases = [short(t) for t in (6., 60., 120.)]
    cases += [orekit('weak', initial, False, 1000., 300., [(60., np.array([0., 1., 0.]))])]
    cases += [orekit('two arcs', initial, flag, 800., 410., burns) for flag in (False, True)]
    data = dict(epoch=2460390., orekit=cases, gto=[comsat(n) for n in (1, 2, 3)],
                curtis=curtis(), secular=[meet(i) for i in [0., 51.6, 98.]] + [meet(51.6, 1., 2.)])
    print(json.dumps(data, indent=2, allow_nan=False))
