"""One call of an orbit case's model for the gate's runner: python orbit_model.py <case index> <0|1>, x as JSON on stdin."""
import sys, json
sys.path.insert(0, '../oe8-fit-precheck')
import mpmath as mp, orbit
mp.mp.dps = 50
p = json.load(open('e8-gate.json'))['orbit'][int(sys.argv[1])]
out = orbit.model_double([tuple(o) for o in p['obs']], p['values'], p['sig'])(json.load(sys.stdin), sys.argv[2] == '1')
print(json.dumps(None if out is None else dict(residuals=out[0].tolist(), partials=None if out[1] is None else out[1].ravel().tolist())))
