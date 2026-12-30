"""Mean relative difference in height and speed, a flight a vote (RULE.md, 15 and 16).
Usage: python3 score.py            the first set, rows.csv beside it
       python3 score.py rows-2.csv the second set, and the first set's flights on what the app flies now
`before` is the app of main 1fdf802, `now` the frozen method in the point mass, `now6` the same in six-DOF.
In rows.csv `ship` and `ship6` are the version as it was mended after the first opening: no evidence, the closed half was spent."""
import csv, os, sys
here = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.DictReader(open(os.path.join(here, sys.argv[1] if len(sys.argv) > 1 else 'rows.csv'))))
ways = [k[:-2] for k in rows[0] if k.endswith('_v')]
mean = lambda x: sum(x) / len(x)
flights = {}
for r in rows:
    flights.setdefault((r['half'], r['graded'], r['flight']), []).append(r)
total = {}
for (half, graded, name), rs in flights.items():
    line = f'{half:12}{name:5}{len(rs):3} rows{"" if graded == "yes" else ", not graded"}'
    for way in ways:
        h = 100 * mean([abs(float(r[way + '_h']) / float(r['h_km']) - 1) for r in rs])
        v = 100 * mean([abs(float(r[way + '_v']) / float(r['v_kmh']) - 1) for r in rs])
        line += f' | {way} {h:5.1f} {v:5.1f}'
        if graded == 'yes':
            total.setdefault((half, way), []).append((h, v))
    print(line)
for (half, way), x in total.items():
    print(f'{half} {way}: height {mean([a for a, _ in x]):.2f} %, speed {mean([b for _, b in x]):.2f} % over {len(x)} flights')
