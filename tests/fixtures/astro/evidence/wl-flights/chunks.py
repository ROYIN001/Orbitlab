"""W-L 4e: chunk by chunk, the bytes of two builds (find dist -printf '%s %P'), hash dropped from the name.
python3 chunks.py bytes-base.txt bytes-ALL.txt"""
import re, sys
def load(p):
    d = {}
    for line in open(p):
        n, path = line.split(' ', 1); path = path.strip()
        key = re.sub(r'-[A-Za-z0-9_-]{8}(\.(js|css))$', r'-*\1', path)
        d.setdefault(key, []).append((int(n), path))
    return d
a, b = load(sys.argv[1]), load(sys.argv[2])
print('| chunk | today B | all-together B | Δ B |'); print('|---|---|---|---|')
tot = 0
for k in sorted(set(a) | set(b)):
    sa = sum(n for n, _ in a.get(k, [])); sb = sum(n for n, _ in b.get(k, []))
    if sa != sb:
        tot += sb - sa
        print(f'| {k} | {sa if k in a else "—"} | {sb if k in b else "—"} | {sb - sa:+d} |')
print(f'\nall .js and .css: {sum(n for v in a.values() for n, _ in v)} -> {sum(n for v in b.values() for n, _ in v)} B ({tot:+d})')
