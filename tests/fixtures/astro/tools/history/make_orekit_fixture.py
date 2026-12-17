"""OE-7 Task 3 (S20-3B-OE7 section 8): histories of element sets carried to the newest epoch by the reference
tool's SGP4.

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype) and tests/fixtures/astro/requirements.txt (the sgp4 package, numpy, mpmath),
Java 21 and the orekit-data archive at the commit PF-16 pins; the set-up is the Phase 3 pre-check's ok.py. Nothing
here runs the application or its modules.

A history is 14 earlier element sets of one object over two weeks and a newest one, as two-line text, made so that
each set's SGP4 state at the newest epoch is one truth's state plus a seeded draw of a known scatter. They are made
by the reference pre-check's own code (tests/fixtures/astro/evidence/3b-reference/tle_history.py, `make_history`,
seed 20261216), and the first three (`station`, `sun-synchronous`, `navigation`, which takes SDP4) are asserted
equal, line for line, to what that pre-check printed (raw/tle-make.txt). A fourth, `molniya`, is made the same way
from MOLNIYA 2-14 of tests/fixtures/sgp4/SGP4-VER.TLE (a 12-hour orbit of eccentricity 0.69); it is left out, with a
line in meta, if the Newton iteration does not find its sets or if a self-check fails on it.

Each set is carried to the newest set's date by the reference tool's `TLEPropagator` and its state taken in TEME.
The figures (`all`: the 14 earlier sets; `week`: those no older than 7 days) are make_exact_fixture.py's 50-digit
arithmetic on the reference tool's states. Ages are the reference tool's time between the two dates, in days.

    P3_DATA=<orekit-data archive> P3_OUT=<a scratch folder outside the repository> python make_orekit_fixture.py

writes orekit-history.json beside this file. Self-checks, stored in meta; the file is not written when one fails
on one of the first three histories:
    the sgp4 package (WGS 72) on the same text against the reference tool: every state within 1e-4 m and
        1e-7 m/s as a distance, and the figures of `all` and of `week` within a quarter of each bound of row H8
        (1.25e-8 in a sigma, 2.5e-8 in the block measure and in the mean)
    each history's sigmas about the mean within 10 % of the sigmas of its own draws
    the two parts of each newest epoch, added in one double, are 10 microseconds or more from the epoch
"""
import json
import os
import platform
import sys
from importlib import metadata
from pathlib import Path

HERE = Path(__file__).resolve().parent
EVIDENCE = HERE.parents[1] / 'evidence'
sys.path.insert(0, str(EVIDENCE / 'p3-precheck'))
from ok import *          # noqa: E402,F401  (starts the Java machine; needs P3_DATA and P3_OUT)
import numpy as np        # noqa: E402
import mpmath as mp       # noqa: E402
from sgp4.api import Satrec     # noqa: E402
from org.orekit.propagation.analytical.tle import TLE, TLEPropagator      # noqa: E402

sys.path.insert(0, str(EVIDENCE / '3b-reference'))
import tle_history as made      # noqa: E402  (the reference pre-check's maker of histories)
sys.path.insert(0, str(HERE))
import make_exact_fixture as digits       # noqa: E402  (the task's arithmetic in many digits)

NAME = 'make_orekit_fixture.py'
VERSION = 1
PRINTED = EVIDENCE / '3b-reference' / 'raw' / 'tle-make.txt'
VERIFICATION = HERE.parents[2] / 'sgp4' / 'SGP4-VER.TLE'
FOURTH = ('molniya', 'MOLNIYA 2-14')
EARLIER = 14
WEEK_DAYS = 7.0
STATE_BOUNDS = (1e-4, 1e-7)                                   # m, m/s
H8 = {'sigma': 5e-8, 'block': 1e-7, 'mean': 1e-7}             # row H8, on either matrix
ROOM = 0.25
DRAWS_BOUND = 0.10
EPOCH_LEAST = 10e-6                                           # s

teme = FramesFactory.getTEME()


def printed_histories():
    """What raw/tle-make.txt holds: for each name, the truth's two lines and the 15 sets' two lines each."""
    out, name, rows = {}, None, []
    for line in PRINTED.read_text().splitlines():
        if ': the truth\'s set' in line:
            name, rows = line.split(':')[0], []
            out[name] = rows
        elif name and (line.startswith('1 ') or line.startswith('2 ')):
            rows.append(line)
    return {k: ((v[0], v[1]), [(v[i], v[i + 1]) for i in range(2, len(v), 2)]) for k, v in out.items()}


def verification_set(tag):
    ver = VERIFICATION.read_text().splitlines()
    k = next(i for i, l in enumerate(ver) if l.startswith('#') and tag in l)
    while not ver[k].startswith('1 '):
        k += 1
    return ver[k][:69], ver[k + 1][:69]


def by_tool(lines):
    """Each set's state at the newest set's date (m, m/s, TEME) and each earlier set's age in days."""
    tles = [TLE(l1, l2) for l1, l2 in lines]
    date = tles[-1].getDate()
    states = []
    for t in tles:
        pv = TLEPropagator.selectExtrapolator(t).getPVCoordinates(date, teme)
        p, v = pv.getPosition(), pv.getVelocity()
        states.append([float(p.getX()), float(p.getY()), float(p.getZ()), float(v.getX()), float(v.getY()), float(v.getZ())])
    ages = [float(date.durationFrom(t.getDate())) / 86400.0 for t in tles[:-1]]
    return states, ages


def by_package(lines):
    """The same by the sgp4 package, the time from the two parts of both epochs."""
    sats = [Satrec.twoline2rv(l1, l2) for l1, l2 in lines]
    new = sats[-1]
    states, ages = [], []
    for s in sats:
        days = (new.jdsatepoch - s.jdsatepoch) + (new.jdsatepochF - s.jdsatepochF)
        err, r, v = s.sgp4_tsince(days * 1440.0)
        assert err == 0, err
        states.append([x * 1000.0 for x in r + v])
        ages.append(days)
    one_double = new.jdsatepoch + new.jdsatepochF
    off = abs(mp.mpf(one_double) - (mp.mpf(new.jdsatepoch) + mp.mpf(new.jdsatepochF))) * 86400
    return states, ages[:-1], float(off)


def figures(states, indices):
    return digits.scatter(digits.exact([states[i] for i in indices]), digits.exact(states[-1]))


def against(got, ref):
    """Row H8's measures of the scatter, on either matrix."""
    return {'sigma': float(max(digits.sigma_measure(got['sigmas'], ref['sigmas']), digits.sigma_measure(got['zeroSigmas'], ref['zeroSigmas']))),
            'block': float(max(digits.block_measure(got['covariance'], ref['covariance']), digits.block_measure(got['aboutZero'], ref['aboutZero']))),
            'mean': float(digits.mean_measure(got['mean'], ref['mean'], ref['sigmas']))}


def stored(ref):
    out = digits.stored(ref, False)
    return {k: out[k] for k in ('mean', 'covariance', 'sigmas', 'aboutZero', 'zeroSigmas', 'size')}


def history_of(name, lines, draws):
    """The stored history and its self-checks."""
    states, ages = by_tool(lines)
    pstates, pages, epoch_off = by_package(lines)
    everything = list(range(EARLIER))
    week = [i for i in everything if ages[i] <= WEEK_DAYS]
    all_ref, week_ref = figures(states, everything), figures(states, week)
    put = np.asarray(draws)[:-1] - np.asarray(draws)[-1]
    put_sigmas = np.sqrt(np.diag(np.cov(put.T, ddof=1)))
    checks = {
        'states': {'position': max(float(np.linalg.norm(np.subtract(a[:3], b[:3]))) for a, b in zip(states, pstates)),
                   'velocity': max(float(np.linalg.norm(np.subtract(a[3:], b[3:]))) for a, b in zip(states, pstates)),
                   'newestPosition': float(np.linalg.norm(np.subtract(states[-1][:3], pstates[-1][:3]))),
                   'newestVelocity': float(np.linalg.norm(np.subtract(states[-1][3:], pstates[-1][3:])))},
        'ages': max(abs(a - b) for a, b in zip(ages, pages)),
        'all': against(figures(pstates, everything), all_ref),
        'week': against(figures(pstates, week), week_ref),
        'draws': float(np.abs(np.array([float(x) for x in all_ref['sigmas']]) / put_sigmas - 1).max()),
        'epochOff': epoch_off,
    }
    ok = (checks['states']['position'] <= STATE_BOUNDS[0] and checks['states']['velocity'] <= STATE_BOUNDS[1]
          and all(checks[part][k] <= ROOM * H8[k] for part in ('all', 'week') for k in H8)
          and checks['draws'] <= DRAWS_BOUND and checks['epochOff'] >= EPOCH_LEAST)
    history = {'name': name, 'lines': [list(l) for l in lines], 'states': states, 'ages': ages,
               'all': stored(all_ref), 'week': {'indices': week, **stored(week_ref)}}
    return history, checks, ok


def main():
    printed = printed_histories()
    assert list(printed) == ['station', 'sun-synchronous', 'navigation'], list(printed)
    bases = made.base_sets()
    histories, checks, truths, left_out = [], {}, {}, None
    for name in printed:
        truth, lines_printed = printed[name]
        assert tuple(bases[name]) == tuple(truth), f'{name}: the truth\'s set is not the one printed'
        lines, draws, _ = made.make_history(bases[name], EARLIER, np.random.default_rng(made.SEED))
        assert [tuple(l) for l in lines] == lines_printed, f'{name}: the sets made again are not the ones printed'
        h, c, ok = history_of(name, lines, draws)
        print(f'{name}: {json.dumps(c)}', file=sys.stderr, flush=True)
        assert ok, f'{name}: a self-check fails: row H8 is sent back'
        histories.append(h)
        checks[name] = c
        truths[name] = list(truth)
    name, tag = FOURTH
    try:
        truth = verification_set(tag)
        lines, draws, _ = made.make_history(truth, EARLIER, np.random.default_rng(made.SEED))
        h, c, ok = history_of(name, lines, draws)
        print(f'{name}: {json.dumps(c)}', file=sys.stderr, flush=True)
        checks[name] = c
        if ok:
            histories.append(h)
            truths[name] = list(truth)
        else:
            left_out = f'{name} ({tag}): made, but a self-check fails on it (its figures are under selfChecks)'
    except (RuntimeError, AssertionError, ArithmeticError, np.linalg.LinAlgError) as e:
        left_out = f'{name} ({tag}): its sets were not found ({type(e).__name__}: {e})'
    if left_out:
        print('left out: ' + left_out, file=sys.stderr)

    counts = {'histories': len(histories), 'sets': sum(len(h['lines']) for h in histories), 'week': [len(h['week']['indices']) for h in histories]}
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'synthetic histories of element sets with a known scatter, each set carried to the newest set\'s date by the reference tool\'s TLEPropagator (TEME), and the 50-digit figures of the scatter on those states',
        'tools': {'python': platform.python_version(), 'orekit_jpype': metadata.version('orekit_jpype'), 'jpype1': metadata.version('jpype1'),
                  'sgp4': metadata.version('sgp4'), 'numpy': metadata.version('numpy'), 'mpmath': metadata.version('mpmath'),
                  'java': str(jpype.java.lang.System.getProperty('java.version'))},
        'data': {'repository': 'https://gitlab.orekit.org/orekit/orekit-data', 'commit': COMMIT},
        'made': {'by': 'tests/fixtures/astro/evidence/3b-reference/tle_history.py, make_history', 'seed': made.SEED,
                 'assertedEqualTo': 'tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt (station, sun-synchronous, navigation), line for line',
                 'scatterPutIn': {'sigmas': [float(x) for x in made.SIG], 'what': 'radial, along-track, cross-track, m, and their rates, m/s; correlations as tle_history.py has them'},
                 'truths': truths, 'fourth': {'name': name, 'from': f'tests/fixtures/sgp4/SGP4-VER.TLE, {tag}', 'leftOut': left_out}},
        'layout': {'lines': 'the sets\' two lines, the oldest first and the newest last', 'states': 'the reference tool\'s state of each set at the newest set\'s date, in that order: x y z vx vy vz, TEME, m and m/s',
                   'ages': 'for each earlier set, the reference tool\'s time from its date to the newest\'s, over 86,400 s: days',
                   'all': 'the figures of the 14 earlier sets about the newest state; a matrix is the 21 numbers of its upper triangle, row-major, rows and columns position r, s, w then velocity r, s, w',
                   'week': 'indices: the earlier sets no older than 7 days, in the file\'s order; then the same figures of those'},
        'selfChecks': {'what': 'the sgp4 package (WGS 72) on the same text against the reference tool: states as a distance (m) and a speed (m/s) over the 15 sets, ages in days, and the scatter\'s figures in row H8\'s measures on either matrix; '
                               'draws: the largest |sigma about the mean / the sigma of the history\'s own draws - 1|; epochOff: how far the two parts of the newest epoch added in one double are from the epoch, s',
                       'bounds': {'position': STATE_BOUNDS[0], 'velocity': STATE_BOUNDS[1], 'figures': {k: ROOM * v for k, v in H8.items()}, 'draws': DRAWS_BOUND, 'epochOffAtLeast': EPOCH_LEAST},
                       'histories': checks},
        'counts': counts,
    }
    assert counts['histories'] in (3, 4) and counts['sets'] == 15 * counts['histories'], counts
    text = digits.write({'meta': meta, 'histories': histories}) + '\n'
    assert len(text) <= 400000, len(text)
    (HERE / 'orekit-history.json').write_text(text)
    print(f'wrote {counts}, {len(text)} bytes', file=sys.stderr)


if __name__ == '__main__':
    main()
