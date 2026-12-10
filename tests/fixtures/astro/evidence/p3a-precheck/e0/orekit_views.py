"""Claim 4, the reference side: Orekit 13.1.9 (set up by the repository's ok.py) gives, for the 73 hourly instants of
orekit-ties.json and the level-E states of the six reference trajectories at those instants, the state in EME2000,
TEME and ITRF (position and velocity) and the geodetic point; and Orekit's own frames are held to ERFA and Skyfield.
Writes $P3_OUT/orekit_views.json for orekit_cmp.mjs.
Run: PYTHONPATH=$P3_REPO/tests/fixtures/astro/evidence/p3-precheck python orekit_views.py 2>/dev/null > raw/orekit_views.txt"""
import json
from importlib import metadata
import math
import os
import sys
import warnings
from pathlib import Path

import erfa
import mpmath as mp
import numpy as np

import ok
from ok import FramesFactory, IERSConventions, PVCoordinates, Vector3D, AbsoluteDate

warnings.filterwarnings('ignore')
REPO = Path(os.environ['P3_REPO'])
OUT = Path(os.environ['P3_OUT'])
TRAJ = REPO / 'tests/fixtures/astro/trajectories'
MAS = math.radians(1 / 3.6e6)


def angle(a, b):
    """The angle of the rotation that takes b to a (antisymmetric part)."""
    r = np.asarray(a) @ np.asarray(b).T
    return float(np.linalg.norm([r[2, 1] - r[1, 2], r[0, 2] - r[2, 0], r[1, 0] - r[0, 1]]) / 2)


def rot(tr):
    m = tr.getRotation().getMatrix()
    return np.array([[float(m[i][j]) for j in range(3)] for i in range(3)])


def geodetic_mp(x, y, z, a=6378137.0, finv='298.257223563'):
    """The geodetic point of an Earth-fixed position to 40 digits (Newton on the latitude equation), and the residual
    of the forward transform as a check (m)."""
    mp.mp.dps = 40
    x, y, z, a = mp.mpf(x), mp.mpf(y), mp.mpf(z), mp.mpf(a)
    f = 1 / mp.mpf(finv); e2 = f * (2 - f)
    p = mp.sqrt(x * x + y * y)
    g = lambda lat: p * mp.sin(lat) - z * mp.cos(lat) - e2 * a * mp.sin(lat) * mp.cos(lat) / mp.sqrt(1 - e2 * mp.sin(lat) ** 2)
    lat = mp.findroot(g, mp.atan2(z, p * (1 - e2)))
    n = a / mp.sqrt(1 - e2 * mp.sin(lat) ** 2)
    h = p * mp.cos(lat) + z * mp.sin(lat) - a * mp.sqrt(1 - e2 * mp.sin(lat) ** 2)
    lon = mp.atan2(y, x)
    back = [(n + h) * mp.cos(lat) * mp.cos(lon), (n + h) * mp.cos(lat) * mp.sin(lon), (n * (1 - e2) + h) * mp.sin(lat)]
    res = mp.sqrt((back[0] - x) ** 2 + (back[1] - y) ** 2 + (back[2] - z) ** 2)
    return float(lat), float(lon), float(h), float(res)


def v3(v): return [float(v.getX()), float(v.getY()), float(v.getZ())]
def rz(a): return np.array(erfa.rz(a, np.eye(3)))


def main():
    ties = json.loads((TRAJ / 'orekit-ties.json').read_text())['frames']['instants']
    eme, teme = FramesFactory.getEME2000(), FramesFactory.getTEME()
    hist = FramesFactory.getEOPHistory(IERSConventions.IERS_2010, True)
    names = [o[0] for o in ok.ORBITS]
    traj = {n: json.loads((TRAJ / f'orekit-{n}.json').read_text()) for n in names}
    for n in names:
        assert traj[n]['step'] == 3600.0 and traj[n]['epoch']['utcJd'] == ties[0]['utc']
    from skyfield.api import load
    from skyfield.sgp4lib import TEME as SF_TEME
    ts = load.timescale(builtin=True)

    rows = []; inst = []
    w = {k: 0.0 for k in ('eop', 'itrf_06a', 'itrf_06a_dxdy', 'itrf_00b', 'eme_bias', 'eme_identity', 'teme_00b', 'teme_80', 'teme_80_bias', 'teme_sky', 'teme_gmst00', 'tie')}
    lods = []; dxdy = []
    for k, tie in enumerate(ties):
        date = ok.t0.shiftedBy(3600.0 * k)
        a, b = tie['utc']['a'], tie['utc']['b']
        # Orekit's own Earth orientation against the stored ties
        pc = hist.getPoleCorrection(date)
        w['eop'] = max(w['eop'], abs(float(hist.getUT1MinusUTC(date)) - tie['dut1']), abs(float(pc.getXp()) - tie['xp']), abs(float(pc.getYp()) - tie['yp']))
        lod = float(hist.getLOD(date)); lods.append(lod)
        nro = hist.getNonRotatinOriginNutationCorrection(date); dx, dy = float(nro[0]), float(nro[1]); dxdy.append((dx, dy))
        tr_i = ok.gcrf.getTransformTo(ok.itrf, date); tr_e = ok.gcrf.getTransformTo(eme, date); tr_t = ok.gcrf.getTransformTo(teme, date)
        Mi, Me, Mt = rot(tr_i), rot(tr_e), rot(tr_t)
        w['tie'] = max(w['tie'], float(np.max(np.abs(Mi.ravel() - np.array(tie['gcrfToItrf'])))))
        # ERFA with the same Earth orientation
        t1, t2 = erfa.utctai(a, b); tt1, tt2 = erfa.taitt(t1, t2)
        u1, u2 = a, b + tie['dut1'] / 86400.0
        pole = erfa.pom00(tie['xp'], tie['yp'], erfa.sp00(tt1, tt2))
        full = erfa.c2t06a(tt1, tt2, u1, u2, tie['xp'], tie['yp'])
        x, y = erfa.xy06(tt1, tt2); s = erfa.s06(tt1, tt2, x + dx, y + dy)
        full_dxdy = erfa.c2tcio(erfa.c2ixys(x + dx, y + dy, s), erfa.era00(u1, u2), pole)
        npb = erfa.pnm00b(tt1, tt2)
        chain_b = erfa.c2teqx(npb, erfa.gst00b(u1, u2), erfa.pom00(tie['xp'], tie['yp'], 0.0))
        rb = erfa.bp00(tt1, tt2)[0]
        teme_b = rz(erfa.gst00b(u1, u2) - erfa.gmst82(u1, u2)) @ npb
        teme_g = rz(erfa.gst00b(u1, u2) - erfa.gmst00(u1, u2, u1, u2)) @ npb          # the wrong sidereal angle
        teme_80 = rz(erfa.eqeq94(tt1, tt2)) @ erfa.pnm80(tt1, tt2)                    # true equator of 1980 turned back by the equation of the equinoxes; no bias
        y_, mo, d_, fr = erfa.jd2cal(a, b)
        t = ts.utc(int(y_), int(mo), int(d_), 0, 0, float(fr) * 86400.0)
        w['itrf_06a'] = max(w['itrf_06a'], angle(Mi, full)); w['itrf_06a_dxdy'] = max(w['itrf_06a_dxdy'], angle(Mi, full_dxdy))
        w['itrf_00b'] = max(w['itrf_00b'], angle(Mi, chain_b))
        w['eme_bias'] = max(w['eme_bias'], angle(Me, rb)); w['eme_identity'] = max(w['eme_identity'], angle(Me, np.eye(3)))
        w['teme_00b'] = max(w['teme_00b'], angle(Mt, teme_b)); w['teme_80'] = max(w['teme_80'], angle(Mt, teme_80))
        w['teme_80_bias'] = max(w['teme_80_bias'], angle(Mt, teme_80 @ rb)); w['teme_sky'] = max(w['teme_sky'], angle(Mt, SF_TEME.rotation_at(t)))
        w['teme_gmst00'] = max(w['teme_gmst00'], angle(Mt, teme_g))
        sky = np.array(SF_TEME.rotation_at(t))
        teme_06 = rz(erfa.gst06a(u1, u2, tt1, tt2) - erfa.gmst82(u1, u2)) @ erfa.pnm06a(tt1, tt2)    # the same definition on IAU 2006/2000A
        w['sky_06'] = max(w.get('sky_06', 0.0), angle(sky, teme_06)); w['b_06'] = max(w.get('b_06', 0.0), angle(teme_b, teme_06))
        sky_b = angle(teme_b, sky)
        w['sky_00b'] = max(w.get('sky_00b', 0.0), sky_b)
        inst.append({'k': k, 'utc': tie['utc'], 'eop': {'dut1': tie['dut1'], 'xp': tie['xp'], 'yp': tie['yp']}, 'lod': lod,
                     'omegaItrf': v3(tr_i.getRotationRate()), 'omegaTeme': v3(tr_t.getRotationRate()), 'omegaEme': v3(tr_e.getRotationRate()),
                     'gcrfToItrf': Mi.ravel().tolist(), 'gcrfToEme2000': Me.ravel().tolist(), 'gcrfToTeme': Mt.ravel().tolist(),
                     'gcrfToTemeSkyfield': sky.ravel().tolist(), 'gcrfToTemeErfa06': teme_06.ravel().tolist()})
        for n in names:
            st = traj[n]['levels']['E']['states']
            if k >= len(st): continue
            y6 = st[k]
            pv = PVCoordinates(Vector3D(*[float(q) for q in y6[:3]]), Vector3D(*[float(q) for q in y6[3:]]))
            out = {'orbit': n, 'k': k, 'gcrf': y6}
            for name, tr in (('eme2000', tr_e), ('teme', tr_t), ('itrf', tr_i)):
                q = tr.transformPVCoordinates(pv)
                out[name] = v3(q.getPosition()) + v3(q.getVelocity())
            gp = ok.earth.transform(Vector3D(*out['itrf'][:3]), ok.itrf, date)
            out['geodetic'] = {'lat': float(gp.getLatitude()), 'lon': float(gp.getLongitude()), 'h': float(gp.getAltitude())}
            # ERFA's geodetic point for the same ITRF position (the same ellipsoid: WGS-84, n = 1)
            e_lon, e_lat, e_h = erfa.gc2gd(1, np.array(out['itrf'][:3]))
            out['geodeticErfa'] = {'lat': float(e_lat), 'lon': float(e_lon), 'h': float(e_h)}
            m_lat, m_lon, m_h, m_res = geodetic_mp(*out['itrf'][:3])
            out['geodeticExact'] = {'lat': m_lat, 'lon': m_lon, 'h': m_h, 'residual': m_res}
            # the reference's own velocity: the Earth-fixed position of the moving point r0 + v0 t differenced (Richardson, 1 s and 2 s)
            def p(dt):
                trd = ok.gcrf.getTransformTo(ok.itrf, date.shiftedBy(float(dt)))
                return np.array(v3(trd.transformPosition(Vector3D(*[float(y6[i] + y6[3 + i] * dt) for i in range(3)]))))
            d1 = (p(1.0) - p(-1.0)) / 2.0; d2 = (p(2.0) - p(-2.0)) / 4.0
            out['itrfVelocityByDifferences'] = ((4.0 * d1 - d2) / 3.0).tolist()
            rows.append(out)
    (OUT / 'orekit_views.json').write_text(json.dumps({'instants': inst, 'states': rows}))

    lods = np.array(lods); dxdy = np.array(dxdy)
    print(f'Orekit (orekit_jpype {metadata.version("orekit_jpype")}, ok.py), pyerfa {erfa.__version__}; {len(ties)} hourly instants from 2024-03-20 12:00 UTC, {len(rows)} states (level E of {", ".join(names)})')
    print(f'ellipsoid of ok.py: a = {float(ok.earth.getEquatorialRadius())!r} m, f = {float(ok.earth.getFlattening())!r}; body frame {ok.itrf.getName()}')
    print(f'Orekit EOP history against the stored ties (dut1 in s, pole in rad), worst difference: {w["eop"]:.3e}')
    print(f'Orekit GCRF->ITRF matrix against the stored tie matrix, worst element: {w["tie"]:.3e}')
    print(f'Orekit LOD over the span: {lods.min() * 1e3:.4f} to {lods.max() * 1e3:.4f} ms; dX, dY of its EOP: up to {np.abs(dxdy).max() / MAS:.3f} mas')
    print()
    print('The reference against better tools, worst rotation angle over the 73 instants (mas):')
    print(f'  ITRF   Orekit vs ERFA IAU 2006/2000A (xy06, s06, era00, sp00, pom00) with Orekit\'s dut1, xp, yp, dX, dY   {w["itrf_06a_dxdy"] / MAS:10.5f}')
    print(f'  ITRF   Orekit vs ERFA c2t06a (the same without dX, dY and with its own s\')                            {w["itrf_06a"] / MAS:10.5f}')
    print(f'  ITRF   Orekit vs ERFA IAU 2000B equinox chain (pnm00b, gst00b, pom00: the base\'s chain)                {w["itrf_00b"] / MAS:10.5f}')
    print(f'  EME2000 Orekit vs ERFA frame bias (the rb of bp00: the base\'s FRAME_BIAS)                              {w["eme_bias"] / MAS:10.5f}')
    print(f'  EME2000 Orekit vs the identity (the size of the bias)                                                  {w["eme_identity"] / MAS:10.5f}')
    print(f'  TEME   Orekit vs R3(gst00b - gmst82) pnm00b (the base\'s definition)                                    {w["teme_00b"] / MAS:10.5f}')
    print(f'  TEME   Orekit vs R3(eqeq94) pnm80 (IAU 1976 precession, 1980 nutation, no dpsi/deps, no bias)               {w["teme_80"] / MAS:10.5f}')
    print(f'  TEME   Orekit vs R3(eqeq94) pnm80 . bias (the same after the frame bias)                              {w["teme_80_bias"] / MAS:10.5f}')
    print(f'  TEME   Orekit vs Skyfield 1.55 TEME                                                                    {w["teme_sky"] / MAS:10.5f}')
    print(f'  TEME   Skyfield 1.55 TEME vs R3(gst00b - gmst82) pnm00b                                                {w["sky_00b"] / MAS:10.5f}')
    print(f'  TEME   R3(gst06a - gmst82) pnm06a (ERFA, IAU 2006/2000A) vs Skyfield 1.55 TEME                           {w["sky_06"] / MAS:10.5f}')
    print(f'  TEME   R3(gst06a - gmst82) pnm06a vs R3(gst00b - gmst82) pnm00b                                        {w["b_06"] / MAS:10.5f}')
    print(f'  TEME   Orekit vs R3(gst00b - gmst00) pnm00b (the wrong sidereal angle)                                 {w["teme_gmst00"] / MAS:10.5f}')
    # geodetic: Orekit against ERFA gc2gd on the same ITRF positions
    dl = max(abs(r['geodetic']['lat'] - r['geodeticErfa']['lat']) for r in rows)
    dlo = max(abs(math.remainder(r['geodetic']['lon'] - r['geodeticErfa']['lon'], 2 * math.pi)) for r in rows)
    dh = max(abs(r['geodetic']['h'] - r['geodeticErfa']['h']) for r in rows)
    print(f'  geodetic Orekit vs ERFA gc2gd(WGS84) on Orekit\'s own ITRF positions: latitude {dl:.3e} rad, longitude {dlo:.3e} rad, height {dh:.3e} m')
    dl = max(abs(r['geodetic']['lat'] - r['geodeticExact']['lat']) for r in rows)
    dlo = max(abs(math.remainder(r['geodetic']['lon'] - r['geodeticExact']['lon'], 2 * math.pi)) for r in rows)
    dh = max(abs(r['geodetic']['h'] - r['geodeticExact']['h']) for r in rows)
    print(f'  geodetic Orekit vs a 40-digit solution of the same positions (forward residual at most {max(r["geodeticExact"]["residual"] for r in rows):.1e} m): latitude {dl:.3e} rad, longitude {dlo:.3e} rad, height {dh:.3e} m')
    dl = max(abs(r['geodeticErfa']['lat'] - r['geodeticExact']['lat']) for r in rows)
    dh = max(abs(r['geodeticErfa']['h'] - r['geodeticExact']['h']) for r in rows)
    print(f'  geodetic ERFA gc2gd vs the 40-digit solution: latitude {dl:.3e} rad, height {dh:.3e} m')
    hs = [r['geodeticExact']['h'] for r in rows]
    print(f'  heights of the {len(rows)} states: {min(hs) / 1e3:.0f} to {max(hs) / 1e3:.0f} km; one step of a double in the height at 35,786 km: {math.ulp(3.5786e7):.2e} m, in an angle near 1 rad: {math.ulp(1.0):.2e}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
