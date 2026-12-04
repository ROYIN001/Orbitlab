"""W-L 4e: the static import closure of a built chunk (relative ./x.js imports), with its bytes.
python3 closure.py <dist/assets> <entry prefix, e.g. flight.worker>"""
import os, re, sys
d, pre = sys.argv[1], sys.argv[2]
start = [f for f in os.listdir(d) if f.startswith(pre + '-') and f.endswith('.js')][0]
seen, todo = set(), [start]
while todo:
    f = todo.pop()
    if f in seen: continue
    seen.add(f)
    text = open(os.path.join(d, f), encoding='utf8', errors='replace').read()
    for m in re.finditer(r'(?:from|import)\s*"\./([^"]+\.js)"', text):
        todo.append(m.group(1))
tot = sum(os.path.getsize(os.path.join(d, f)) for f in seen)
names = sorted(re.sub(r'-[A-Za-z0-9_-]{8}\.js$', '', f) for f in seen)
print(f'{pre}: {len(seen)} files, {tot} B: {", ".join(names)}')
