"""Point 12, the reference's time on the files big.py wrote (run big.py first)."""
import time
from e7ok import *
for name in ('big-1d-60s.oem', 'big-30d-10s.oem', 'big-30d-10s-acc.oem'):
    t = time.perf_counter(); oem = parse_oem(OUT / name); dt = time.perf_counter() - t
    n = sum(seg.getCoordinates().size() for seg in oem.getSegments())
    print(f'{name}: the reference reads {n} states in {dt:.2f} s')
