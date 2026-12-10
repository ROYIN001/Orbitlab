"""Point 12: line length and number of states. OEMs of 1 day at 60 s (1,441 states) and of 30 days at 10 s (259,201
states), written and read by the Python mock, read by the reference, and their data lines read by a JavaScript version of
the per-line rules (big.mjs) in Node. States are a made-up precessing ellipse (no physics is tested here)."""
import math, os, resource, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mock_odm as M
HERE, OUT = Path(__file__).resolve().parent, Path(os.environ['P3_OUT'])


def content(days, step, acc):
    n = int(days * 86400 / step) + 1
    states = []
    for k in range(n):
        s = k * step
        th = 2 * math.pi * s / 5553.6; c, sn = math.cos(th), math.sin(th); w = 1.131e-3
        r = (6778137.0 * c, 6778137.0 * sn * 0.62, 6778137.0 * sn * 0.78)
        v = (-7668.5 * sn, 7668.5 * c * 0.62, 7668.5 * c * 0.78)
        st = {'t': (2460389.5 + s // 86400, (s % 86400) / 86400), 'r': r, 'v': v}
        if acc: st['a'] = tuple(-w * w * x for x in r)
        states.append(st)
    md = {'comments': [], 'objectName': 'BIG', 'objectId': '2024-997A', 'centerName': 'EARTH', 'refFrame': 'GCRF', 'timeSystem': 'UTC',
          'startTime': states[0]['t'], 'stopTime': states[-1]['t']}
    return {'header': {'version': '3.0', 'comments': [], 'creationDate': '2026-12-09T00:00:00', 'originator': 'PRECHECK'},
            'segments': [{'metadata': md, 'comments': [], 'states': states, 'covarianceText': []}]}


rows = []
for label, days, step, acc in (('1 day at 60 s', 1, 60, False), ('30 days at 10 s', 30, 10, False), ('30 days at 10 s with accelerations', 30, 10, True)):
    m = content(days, step, acc)
    M.WRONG.add('no-self-check'); t = time.perf_counter(); w = M.write_oem(m); t_write = time.perf_counter() - t; M.WRONG.discard('no-self-check')
    assert w['ok'], w
    text = w['value']
    path = OUT / f'big-{days}d-{step}s{"-acc" if acc else ""}.oem'; path.write_text(text)
    t = time.perf_counter(); r = M.parse_oem(text); t_read = time.perf_counter() - t
    assert r['ok'] and r['value'] == m
    lines = text.splitlines()
    node = subprocess.run(['node', str(HERE / 'big.mjs'), str(path)], capture_output=True, text=True)
    print(f'{label}: {len(lines)} lines ({len(m["segments"][0]["states"])} states), {len(text) / 1e6:.2f} MB, longest line {max(map(len, lines))} characters, mean data line {sum(map(len, lines[-1000:])) / 1000:.0f}; '
          f'Python mock: written in {t_write:.2f} s, read in {t_read:.2f} s (content equal to what was written: True); peak memory of this process so far {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024:.0f} MB')
    print('   ' + (node.stdout.strip() or node.stderr.strip()[:300]))
print('\nthe same files read by the reference: see raw/big_ref.txt (big_ref.py)')
