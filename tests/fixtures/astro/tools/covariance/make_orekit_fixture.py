"""OE-7 Task 2 (S20-3B-OE7 section 7): the reference tool's own covariance, carried along PF-16's orbits.

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype) and tests/fixtures/astro/requirements.txt (mpmath, for the self-check), Java 21
and the orekit-data archive at the commit PF-16 pins. The set-up is
the Phase 3 pre-check's ok.py (tests/fixtures/astro/evidence/p3-precheck/), which sets the reference tool up as
PF-16's generator does. Nothing here runs the application or its module.

The route is the reference tool's from end to end. A Cartesian `StateCovariance` is given at the start, either in
`LOFType.QSW_INERTIAL` of the start state (radial, along-track, cross-track, the axes held: position and velocity
turned by the same matrix) or in GCRF; a `StateCovarianceMatrixProvider` on the harvester of the numerical
propagator (orbit type Cartesian, position tolerance 1e-9 m, as Task 1's fixture) carries it; and it is read in
`LOFType.QSW_INERTIAL` of the state at each instant. Before anything else the generator asserts that the installed
tool gives a conjunction message's RTN that same type (`OrbitRelativeFrame.RTN.getLofType()`).

Three first covariances, on every instant:
    typed, in the axes   diagonal: 50, 200, 30 m and 0.05, 0.02, 0.03 m/s
    full, in the axes    100, 1,000, 50 m and 1, 0.1, 0.05 m/s with a seeded correlation matrix
    full, in the frame   120, 80, 40 m and 0.09, 0.05, 0.13 m/s on x, y, z of GCRF, a second seeded correlation
A seeded correlation matrix is the first draw of its seed that is positive definite (smallest eigenvalue 0.02 or
more) with no entry under 0.05 in magnitude off the diagonal.

The arcs: PF-16's six orbits at levels A and D and `station` and `transfer` at level G, each from PF-16's stored
start state of its level (tests/fixtures/astro/trajectories/orekit-<name>.json, levels.<level>.states[0], GCRF),
read every 6 h to the end of the span: 14 arcs, 108 instants, 324 covariances. Each instant also stores the
reference's transition matrix and state, which are what the test passes to the module.

    P3_DATA=<orekit-data archive> P3_OUT=<a scratch folder outside the repository> python make_orekit_fixture.py

writes orekit-covariance.json beside this file. The self-check, stored in meta: the reference tool's covariance
against the 50-digit product of its own matrix and states (make_exact_fixture.py's functions), no more than
2.5e-9 in a sigma and 2.5e-13 in the block measure; the file is not written when it fails.
"""
import json
import platform
import sys
from importlib import metadata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'evidence' / 'p3-precheck'))
from ok import *          # noqa: E402,F401  (starts the Java machine; needs P3_DATA and P3_OUT)
import numpy as np        # noqa: E402
import mpmath as mp       # noqa: E402
from org.orekit.propagation import StateCovariance, StateCovarianceMatrixProvider      # noqa: E402
from org.orekit.frames import LOFType                                                  # noqa: E402
from org.orekit.files.ccsds.definitions import OrbitRelativeFrame                      # noqa: E402
from org.hipparchus.linear import MatrixUtils                                          # noqa: E402

sys.path.insert(0, str(HERE))
import make_exact_fixture as digits       # noqa: E402  (the 50-digit arithmetic, for the self-check)

NAME = 'make_orekit_fixture.py'
VERSION = 1
TRAJECTORIES = HERE.parents[1] / 'trajectories'
LEVELS = ('A', 'D', 'G')
SIX_HOURS = 21600.0
TOLERANCE = 1e-9          # m, the position tolerance the integrator's tolerances are made from
SIGMA_BOUND, BLOCK_BOUND = 2.5e-9, 2.5e-13
SEED_AXES, SEED_FRAME = 2026121701, 2026121702
LEAST_ENTRY, LEAST_EIGENVALUE = 0.05, 0.02


def correlation(seed):
    """The first draw of the seed that is positive definite with no small entry off the diagonal."""
    rng = np.random.default_rng(seed)
    for draw in range(1, 10001):
        A = rng.standard_normal((6, 6))
        S = A @ A.T
        d = np.sqrt(np.diag(S))
        C = S / np.outer(d, d)
        off = np.abs(C[np.triu_indices(6, 1)])
        if off.min() >= LEAST_ENTRY and np.linalg.eigvalsh(C).min() >= LEAST_EIGENVALUE:
            return C, draw
    raise ArithmeticError('no correlation matrix found')


def covariance_of(sigmas, corr):
    """Symmetric by construction: the upper triangle is computed and copied."""
    P = np.zeros((6, 6))
    for i in range(6):
        for j in range(i, 6):
            P[i, j] = P[j, i] = sigmas[i] * sigmas[j] * (1.0 if i == j else corr[i, j])
    return P


def jmat(M):
    return MatrixUtils.createRealMatrix(jpype.JArray(jpype.JDouble, 2)(np.asarray(M).tolist()))


def upper(M):
    return [float(M[i][j]) for i in range(6) for j in range(i, 6)]


def write(obj):
    return digits.write(obj)


def main():
    rtn = OrbitRelativeFrame.RTN.getLofType()
    assert rtn == LOFType.QSW_INERTIAL, f'OrbitRelativeFrame.RTN is {rtn} in the installed tool, not QSW_INERTIAL: the convention is sent back'

    corr_axes, draw_axes = correlation(SEED_AXES)
    corr_frame, draw_frame = correlation(SEED_FRAME)
    firsts = [
        {'name': 'typed, in the axes', 'given': 'axes', 'P': np.diag(np.array([50.0, 200.0, 30.0, 0.05, 0.02, 0.03]) ** 2)},
        {'name': 'full, in the axes', 'given': 'axes', 'P': covariance_of([100.0, 1000.0, 50.0, 1.0, 0.1, 0.05], corr_axes)},
        {'name': 'full, in the frame', 'given': 'frame', 'P': covariance_of([120.0, 80.0, 40.0, 0.09, 0.05, 0.13], corr_frame)},
    ]
    for f in firsts:
        assert (f['P'] == f['P'].T).all() and np.linalg.eigvalsh(f['P']).min() > 0

    arcs, worst = [], {'sigma': 0.0, 'sigmaWhere': '', 'block': 0.0, 'blockWhere': ''}
    per_arc = {}
    for name, *_elements, days in ORBITS:
        t = json.loads((TRAJECTORIES / f'orekit-{name}.json').read_text())
        assert t['name'] == name and t['frame'].startswith('GCRF') and t['spanDays'] == days, f'{name}: not the trajectory expected'
        assert t['epoch']['utc'] == '2024-03-20T12:00:00Z' and t['gm'] == GM_FIELD, f'{name}: not the epoch or GM of ok.py'
        assert t['data']['commit'] == COMMIT, f'{name}: another data set'
        span = days * 86400.0
        assert span % SIX_HOURS == 0
        times = [SIX_HOURS * k for k in range(1, int(span // SIX_HOURS) + 1)]
        forces_of = dict(levels(name))
        for level in LEVELS:
            if level not in t['levels'] or level not in forces_of:
                continue
            y0 = [float(x) for x in t['levels'][level]['states'][0]]
            o0 = cart(y0)
            assert pv6(SpacecraftState(o0)) == y0
            p = propagator(o0, forces_of[level], TOLERANCE)
            h = p.setupMatricesComputation('stm', None, None)
            providers = []
            for k, f in enumerate(firsts):
                if f['given'] == 'axes':
                    c0 = StateCovariance(jmat(f['P']), t0, LOFType.QSW_INERTIAL)
                else:
                    c0 = StateCovariance(jmat(f['P']), t0, gcrf, OrbitType.CARTESIAN, PositionAngleType.TRUE)
                prov_c = StateCovarianceMatrixProvider(f'cov{k}', 'stm', h, c0)
                p.addAdditionalDataProvider(prov_c)
                providers.append(prov_c)
            instants, arc_sigma, arc_block = [], 0.0, 0.0
            for time in times:
                s = p.propagate(t0.shiftedBy(float(time)))
                to = pv6(s)
                phi = np.array(mat(h.getStateTransitionMatrix(s)))
                covs = []
                for f, prov_c in zip(firsts, providers):
                    cov = prov_c.getStateCovariance(s)
                    if f['given'] == 'axes':
                        assert cov.getLOF() == LOFType.QSW_INERTIAL
                    else:
                        assert cov.getLOF() is None and cov.getFrame() == gcrf
                        cov = cov.changeCovarianceFrame(s.getOrbit(), LOFType.QSW_INERTIAL)
                    assert cov.getOrbitType() == OrbitType.CARTESIAN
                    C = mat(cov.getMatrix())
                    tri = upper(C)
                    covs.append(tri)
                    # the self-check: against the 50-digit product of the tool's own matrix and states
                    ref = digits.carry(digits.mirrored(digits.exact(upper(f['P']))), digits.square(digits.exact([float(x) for x in phi.reshape(36)])),
                                       digits.exact(to), digits.exact(y0) if f['given'] == 'axes' else None)
                    stored = digits.mirrored(tri)
                    assert all(stored[i][i] > 0 for i in range(6))
                    sg = float(digits.sigma_measure([mp.sqrt(mp.mpf(stored[i][i])) for i in range(6)], digits.sigmas_of(ref)))
                    bl = float(digits.block_measure(stored, ref))
                    where = f"{name} {level} {time:g} s, {f['name']}"
                    arc_sigma, arc_block = max(arc_sigma, sg), max(arc_block, bl)
                    if sg > worst['sigma']:
                        worst['sigma'], worst['sigmaWhere'] = sg, where
                    if bl > worst['block']:
                        worst['block'], worst['blockWhere'] = bl, where
                instants.append({'time': time, 'to': to, 'phi': [float(x) for x in phi.reshape(36)], 'covariance': covs})
            per_arc[f'{name} {level}'] = {'sigma': arc_sigma, 'block': arc_block}
            arcs.append({'orbit': name, 'level': level, 'from': y0, 'instants': instants})
            print(f'{name:16s} {level}: {len(times)} instants; against 50 digits, sigma {arc_sigma:.1e}, block {arc_block:.1e}', file=sys.stderr, flush=True)

    counts = {'arcs': len(arcs), 'instants': sum(len(a['instants']) for a in arcs),
              'covariances': sum(len(i['covariance']) for a in arcs for i in a['instants'])}
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'a Cartesian covariance carried by the reference tool\'s StateCovarianceMatrixProvider on its numerical propagator, read in LOFType.QSW_INERTIAL of the state at each instant',
        'tools': {'python': platform.python_version(), 'orekit_jpype': metadata.version('orekit_jpype'), 'jpype1': metadata.version('jpype1'),
                  'numpy': metadata.version('numpy'), 'mpmath': metadata.version('mpmath'), 'java': str(jpype.java.lang.System.getProperty('java.version'))},
        'data': {'repository': 'https://gitlab.orekit.org/orekit/orekit-data', 'commit': COMMIT},
        'convention': {'orbitRelativeFrameRtnLofType': str(rtn.name()), 'given': 'axes: LOFType.QSW_INERTIAL of the start state; frame: GCRF',
                       'read': 'LOFType.QSW_INERTIAL of the state at the instant'},
        'constants': {'gm': GM_FIELD, 'field': 'EGM2008 to degree and order 20 (tests/fixtures/astro/gravity/EGM2008-to-20.gfc)',
                      'mass': MASS, 'dragArea': DRAG_AREA, 'cd': CD,
                      'integrator': 'Dormand-Prince 8(5,3), steps 1e-3 to 300 s', 'positionTolerance': TOLERANCE},
        'seeds': {'fullInTheAxes': {'seed': SEED_AXES, 'draw': draw_axes}, 'fullInTheFrame': {'seed': SEED_FRAME, 'draw': draw_frame},
                  'rule': 'numpy default_rng(seed): A of 6 x 6 standard normals, the correlation matrix of A A^T; the first draw with no entry under 0.05 in magnitude off the diagonal and no eigenvalue under 0.02',
                  'correlationRange': {'fullInTheAxes': [float(corr_axes[np.triu_indices(6, 1)].min()), float(corr_axes[np.triu_indices(6, 1)].max())],
                                       'fullInTheFrame': [float(corr_frame[np.triu_indices(6, 1)].min()), float(corr_frame[np.triu_indices(6, 1)].max())]}},
        'startStates': 'tests/fixtures/astro/trajectories/orekit-<orbit>.json, levels.<level>.states[0], GCRF, m and m/s',
        'layout': {'covariance': 'the 21 numbers of the upper triangle, row-major; rows and columns position r, s, w then velocity r, s, w (x, y, z for a p0 given in the frame); m^2, m^2/s, m^2/s^2',
                   'firstCovariances': 'p0 an upper triangle; given "axes": in the axes of the arc\'s `from`, axes held; given "frame": in GCRF',
                   'arcs': 'from and to: x y z vx vy vz in GCRF; time in s after the start; phi: 36 numbers row-major, d(state at the time) / d(state at 0); covariance: one upper triangle per first covariance, in their order'},
        'selfChecks': {'what': 'the reference tool\'s covariance against the 50-digit product of its own phi, states and p0 (make_exact_fixture.py): the largest |sigma / reference - 1| and the block measure, over all the covariances',
                       'bounds': {'sigma': SIGMA_BOUND, 'block': BLOCK_BOUND}, 'worst': worst, 'arcs': per_arc},
        'counts': counts,
    }
    print(f"against 50 digits: sigma {worst['sigma']:.2e} ({worst['sigmaWhere']}); block {worst['block']:.2e} ({worst['blockWhere']})", file=sys.stderr)
    assert counts == {'arcs': 14, 'instants': 108, 'covariances': 324}, counts
    assert worst['sigma'] <= SIGMA_BOUND and worst['block'] <= BLOCK_BOUND, 'the reference tool is further from 50 digits than a quarter of U2\'s bounds: U2 is sent back'
    text = write({'meta': meta, 'firstCovariances': [{'name': f['name'], 'given': f['given'], 'p0': upper(f['P'])} for f in firsts], 'arcs': arcs}) + '\n'
    assert len(text) <= 400000, len(text)
    (HERE / 'orekit-covariance.json').write_text(text)
    print(f'wrote {counts}, {len(text)} bytes', file=sys.stderr)


if __name__ == '__main__':
    main()
