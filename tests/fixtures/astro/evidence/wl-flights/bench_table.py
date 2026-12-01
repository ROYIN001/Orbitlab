"""W-L 4d: the micro-benchmark runs side by side (median µs per call of each run) and their median.
python3 bench_table.py bench-*.json"""
import json, sys, statistics
runs = [json.load(open(p)) for p in sys.argv[1:]]
print('| function | ' + ' | '.join(f'run {k+1}' for k in range(len(runs))) + ' | median µs | × gravityJ2 |')
print('|---|' + '---|' * (len(runs) + 2))
ref = statistics.median(r['rows'][1]['medianUs'] for r in runs)
for j, row in enumerate(runs[0]['rows']):
    vals = [r['rows'][j]['medianUs'] for r in runs]
    m = statistics.median(vals)
    print(f"| {row['name']} | " + ' | '.join(f'{v:.3f}' for v in vals) + f' | {m:.3f} | {m/ref:.1f} |')
