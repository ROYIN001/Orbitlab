"""Mean relative difference in height and speed, a flight a vote (RULE.md, 15 and 16). Usage: python3 score.py  (reads rows.csv beside it)
`before` is the app of main 1fdf802, `now` the frozen method in the point mass, `now6` the same in six-DOF.
`ship` and `ship6` are the version that was merged, mended after the opening: no evidence, the closed half was spent."""
import csv, os
rows = list(csv.DictReader(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rows.csv'))))
mean = lambda x: sum(x) / len(x)
flights = {}
for r in rows:
    flights.setdefault((r['half'], r['graded'], r['flight']), []).append(r)
total = {}
for (half, graded, name), rs in flights.items():
    line = f'{half:12}{name:5}{len(rs):3} rows{"" if graded == "yes" else ", not graded"}'
    for way in ('before', 'now', 'now6', 'ship', 'ship6'):
        h = 100 * mean([abs(float(r[way + '_h']) / float(r['h_km']) - 1) for r in rs])
        v = 100 * mean([abs(float(r[way + '_v']) / float(r['v_kmh']) - 1) for r in rs])
        line += f' | {way} {h:5.1f} {v:5.1f}'
        if graded == 'yes':
            total.setdefault((half, way), []).append((h, v))
    print(line)
for (half, way), x in total.items():
    print(f'{half} {way}: height {mean([a for a, _ in x]):.2f} %, speed {mean([b for _, b in x]):.2f} % over {len(x)} flights')
