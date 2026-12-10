"""Point 3, first half: the number-text rule (mock_odm.num_text / num_of) on 1,000,000 seeded doubles and on edge forms.
(a) write-then-read is the identity (k = 3, metres written as km, and k = 0); (b) the naive way; (c) 15 and 16
significant digits; (d) how long the texts are and how many break the standard's 16-digit limit; (e) the same rule
written in JavaScript and run by Node gives the same text and the same doubles."""
import os, struct, subprocess, sys, math, collections
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mock_odm as M
from sample import doubles, EDGES, SEED
HERE, OUT = Path(__file__).resolve().parent, Path(os.environ['P3_OUT'])
bits = lambda x: struct.pack('<d', x)


def ulps(a, b):
    ia, ib = (struct.unpack('<q', bits(v))[0] for v in (a, b))
    f = lambda i: i if i >= 0 else -(i & (2 ** 63 - 1))
    return abs(f(ia) - f(ib))


xs = doubles()
print(f'sample: {len(xs)} doubles, random.Random({SEED}) (Mersenne Twister), composition in sample.py; {sum(1 for x in xs if abs(x) < 2.2250738585072014e-308)} subnormal')
for k in (3, 0):
    bad = sum(1 for x in xs if bits(M.num_of(M.num_text(x, k), k)) != bits(x))
    print(f'(a) proposed rule, k = {k}: write-then-read differs from the double written in {bad} of {len(xs)}')
print('    edge forms (double -> text written as km -> read back, same bits?):')
for x in EDGES:
    t = M.num_text(x, 3)
    print(f'      {x!r:>24} -> {t:<28} {"same" if bits(M.num_of(t, 3)) == bits(x) else "DIFFERENT"}   float(text)*1000 {"same" if bits(float(t) * 1000) == bits(x) else "differs by " + str(ulps(float(t) * 1000, x)) + " ulp"}')
bad_edges = sum(1 for x in EDGES if bits(M.num_of(M.num_text(x, 3), 3)) != bits(x))
print(f'    edge forms that do not come back: {bad_edges} of {len(EDGES)}')

# (b) the naive way: repr(x / 1000) written, float(text) * 1000 on reading
d = collections.Counter(ulps(float(repr(x / 1000)) * 1000, x) for x in xs[:800000])   # the orbital-size part (no raw bit patterns: they overflow or underflow)
n = 800000
print(f'(b) naive way (x / 1000 written with the shortest text, text * 1000 on reading), the {n} non-raw values: not the same double in {n - d[0]} ({100 * (n - d[0]) / n:.2f} %); '
      f'by 1 ulp {d[1]}, by 2 ulp {d[2]}, more {n - d[0] - d[1] - d[2]}; worst {max(d)} ulp')
worst = max(xs[:300000], key=lambda x: abs(float(repr(x / 1000)) * 1000 - x))
print(f'    largest position error of the naive way among the 300,000 positions: {abs(float(repr(worst / 1000)) * 1000 - worst):.3e} m at {worst!r} (one step of a double there: {math.ulp(worst):.3e} m)')
d2 = collections.Counter(ulps(M.num_of(repr(x / 1000), 3), x) for x in xs[:800000])
print(f'    half-naive (x / 1000 written, read by the proposed decimal shift): not the same double in {n - d2[0]} ({100 * (n - d2[0]) / n:.2f} %), worst {max(d2)} ulp')
d3 = collections.Counter(ulps(float(M.num_text(x, 3)) * 1000, x) for x in xs[:800000])
print(f'    half-naive the other way (written by the proposed rule, read as float(text) * 1000): not the same double in {n - d3[0]} ({100 * (n - d3[0]) / n:.2f} %), worst {max(d3)} ulp')

# (c) fewer digits
for digits in (15, 16, 17):
    bad, worst = 0, 0
    for x in xs:
        y = float('%.*e' % (digits - 1, x))
        if bits(y) != bits(x): bad += 1; worst = max(worst, ulps(x, y))
    print(f'(c) written with {digits} significant digits (no decimal shift involved): {bad} of {len(xs)} do not come back ({100 * bad / len(xs):.2f} %), worst {worst} ulp')
lens = collections.Counter(len(M.canon(x)[0]) for x in xs if x != 0)
print('    digits in the shortest text:', ', '.join(f'{k}: {lens[k]}' for k in sorted(lens)), f'; 17 digits needed by {100 * lens[17] / len(xs):.1f} %')

# (d) text length and the standard's limits (7.5.6: 16 digits or fewer; 7.3.2: 254 characters a line)
texts = [M.num_text(x, 3) for x in xs]
longest = max(texts, key=len)
print(f'(d) longest km text: {len(longest)} characters ({longest}); texts with more than 16 digits before any E (the standard\'s 7.5.6 / 7.5.7 b): '
      f'{sum(1 for t in texts if sum(c.isdigit() for c in t.split("E")[0]) > 16)} of {len(xs)}')
print(f'    an OEM line of a 9-decimal epoch (29 characters) and nine numbers of the longest length: {29 + 9 * (1 + len(longest))} characters (limit 254)')
forms = collections.Counter('exponent' if 'E' in t else 'fixed' for t in texts[:800000])
print(f'    forms among the 800,000 non-raw values: {dict(forms)}')

# (e) the JavaScript version of the rule, run by Node
f64, txt = OUT / 'numtext-sample.f64', OUT / 'numtext-node.txt'
f64.write_bytes(b''.join(bits(x) for x in xs + EDGES))
r = subprocess.run(['node', str(HERE / 'numtext.mjs'), str(f64), str(txt)], capture_output=True, text=True)
if r.returncode != 0:
    print('(e) Node did not run:', r.stderr.strip()[:300])
else:
    lines = txt.read_text().splitlines()
    routes = lines.pop()
    diff_text = sum(1 for x, l in zip(xs + EDGES, lines) if l.split()[0] != M.num_text(x, 3))
    diff_back = sum(1 for x, l in zip(xs + EDGES, lines) if l.split()[1] != bits(x)[::-1].hex())
    print(f'(e) Node {subprocess.run(["node", "--version"], capture_output=True, text=True).stdout.strip()}: text different from the Python mock\'s in {diff_text} of {len(lines)}; '
          f'JavaScript read-back different from the double written in {diff_back}; canonical form from toExponential() and from String() differ in {routes.split()[1]}')
