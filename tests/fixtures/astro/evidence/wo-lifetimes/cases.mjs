// The cases, fixed before any variant was run (2026-11-29). Each is built with the callers' own request
// builders from the bundle `app` passed in, so the options are the app's. `kind`:
//   'run'       : a propagate() request { r0, v0, jd0, options } as the caller builds it; the number is the
//                 lifetime (or, if it stays up, the elements at the end of the horizon);
//   'ballistic' : ballisticFromSets() itself; the number is the fitted B (m^2/kg).
// `from` says where the case comes from. `cowellToday`: also run with method 'cowell' (the request's forces,
// tolerance 1e-9, untilDown) for "mean against Cowell today" when the mean lifetime is at most 400 days.

const DEG = Math.PI / 180;
const YEAR_S = 365.25 * 86400;

export function buildCases(app) {
  const JD0 = Date.UTC(2026, 8, 21) / 86400000 + 2440587.5; // tests/d07-lifetime-altitude.test.ts
  const NAPA2_D07 = { mass: 10, area: app.tumblingBoxArea([0.2, 0.1, 0.3405]), cd: 2.2, cr: 1.2 };
  const measuredNull = app.measuredActivity(app.DATA.SOLAR, null).series;                 // the tests' measured Sun
  const measuredSnap = app.measuredActivity(app.DATA.SOLAR, app.DATA.SW.data, 'expected').series; // the window's, offline
  const SSO = { sso: true, ltan: 22.5 };
  const I516 = { sso: false, inclination: 51.6 * DEG, raan: 0 };

  // src/orbit/lifetime-altitude.ts lifetimeAt(), lines 112-125, as a request (samples 60, meanForces(level))
  const altCase = (id, hKm, plane, level, years, from) => {
    const o = app.circularOrbit(hKm * 1e3, plane, JD0);
    const { r, v } = app.stateFromElements(o.a, 0, o.i, o.raan, 0, 0);
    return { id, kind: 'run', from, req: { r0: [r.x, r.y, r.z], v0: [v.x, v.y, v.z], jd0: JD0,
      options: { method: 'mean', duration: years * app.YEAR, forces: app.meanForces(level), spacecraft: NAPA2_D07, samples: 60 } } };
  };
  const designCase = (id, template, level, from) => {
    const d = app.designLessonStart({ template });
    const jd = app.designJd('2026-10-05');
    return { id, kind: 'run', from, req: app.designLifetimeRequest(d, jd, level, app.lifetimeHorizon(d)) };
  };
  const st = app.DATA.STAGES.stages;
  const stageCase = (id, k, from) => {
    const s = st[k];
    const el = app.elementsFromRecord(s.elements);
    return { id, kind: 'run', from: `${from}: ${s.name}`, req: app.reentryRun(el, { mass: s.mass, area: app.tumblingCylinderArea(s.length, s.diameter), cd: 2.2 }, measuredNull, 400) };
  };
  const circState = (hKm, incDeg) => {
    const { r, v } = app.stateFromElements(app.R_EARTH + hKm * 1e3, 0, incDeg * DEG, 0, 0, 0);
    return { r0: [r.x, r.y, r.z], v0: [v.x, v.y, v.z] };
  };
  const ALL6 = (activity) => ({ j2: true, j3j4: true, drag: true, sun: true, moon: true, srp: true, activity });

  const cz = app.CZ5B_STAGES[0];
  const sph = app.DATA.SPHERES.spheres[0];
  const sphStart = app.meanStart(app.elementsFromRecord(sph.elements));
  // tests/d06-disposal.test.ts V-V2b: 800 km lowered by 70 + 10 m/s, 55 deg, 2026-01-01, moderate, 100 kg 1 m^2
  const vv2b = (() => {
    const r = app.R_EARTH + 800e3, vA = Math.sqrt(app.MU_EARTH / r) - 80, i = 55 * DEG;
    return { r0: [r, 0, 0], v0: [0, vA * Math.cos(i), vA * Math.sin(i)] };
  })();

  return [
    altCase('M01', 250, SSO, 'moderate', 40, 'lifetime-altitude.ts lifetimeAt; d07 test ladder (NAPA-2 B 0.0134, SSO 22:30, 2026-09-21)'),
    altCase('M02', 400, SSO, 'moderate', 40, 'as M01'),
    altCase('M03', 550, SSO, 'moderate', 40, 'as M01'),
    altCase('M04', 700, SSO, 'moderate', 100, 'as M01, horizon 100 y'),
    altCase('M05', 400, I516, 'low', 40, 'lifetimeAt, fixed plane 51.6 deg, ECSS low'),
    altCase('M06', 400, I516, 'moderate', 40, 'as M05, ECSS moderate'),
    altCase('M07', 400, I516, 'high', 40, 'as M05, ECSS high'),
    altCase('M08', 800, I516, 'moderate', 25, 'as M05, 800 km, 25 y horizon (expected to stay up: end elements)'),
    designCase('M09', 'theos2', 'moderate', 'design-lesson-key.ts designLifetimeRequest: THEOS-2 template, 2026-10-05 (the re-check fixture class-theos, sat.lifetime 18.0507 y)'),
    designCase('M10', 'napa2', 'high', 'designLifetimeRequest: NAPA-2 template, 2026-10-05, ECSS high'),
    { id: 'M11', kind: 'run', from: 'ui/lifetime.ts form, default mean method: 420 km 51.6 deg hand-off, station-like B 0.0084, measured Sun (snapshot), 25 y', req: { ...circState(420, 51.6), jd0: JD0,
      options: { method: 'mean', duration: 25 * 365 * 86400, forces: ALL6(measuredSnap), spacecraft: { mass: 420000, area: 1600, cd: 2.2, cr: 1.3 }, samples: 600, tolerance: 1e-9 } } },
    stageCase('M12', 4, 'reentry.ts reentryRun, tests/fixtures/reentry/stages.json[4], size arm, measured, 400 d'),
    stageCase('M13', 2, 'reentryRun, stages.json[2], size arm, measured, 400 d'),
    { id: 'M14', kind: 'run', from: `reentryRun, src/data/cz5b.ts ${cz.name} (tests/reentry.test.ts), measured, 365 d`, req: app.reentryRun(app.elementsFromRecord(cz.elements), { mass: cz.mass, area: app.tumblingCylinderArea(cz.length, cz.diameter), cd: 2.2 }, measuredNull) },
    { id: 'M15', kind: 'run', from: 'reentryRun, NAPA-2 element set (src/data/napa2.ts), tumbling box, measured, 3000 d (tests/ballistic.test.ts)', req: app.reentryRun(app.elementsFromRecord(app.NAPA2.elements), { mass: app.NAPA2.mass, area: app.tumblingBoxArea(app.NAPA2.size), cd: 2.2 }, measuredNull, 3000) },
    { id: 'M16', kind: 'run', from: `tests/activity.test.ts sphere ${sph.name}: meanStart, ALL_FORCES, measured, 3 y`, req: { r0: sphStart.r, v0: sphStart.v, jd0: sphStart.jd,
      options: { method: 'mean', duration: 3 * 365 * 86400, forces: { ...app.ALL_FORCES, activity: measuredNull }, spacecraft: { mass: sph.mass, area: Math.PI * (sph.diameter / 2) ** 2, cd: 2.2, cr: 1.3 } } } },
    { id: 'M17', kind: 'ballistic', from: `ballistic.ts ballisticFromSets, ${sph.name} first and last sets (tests/ballistic.test.ts), measured`, sets: [app.elementsFromRecord(sph.elements), app.elementsFromRecord(sph.last)], activity: measuredNull },
    { id: 'M18', kind: 'run', from: 'tests/d06-disposal.test.ts V-V2b: 800 km lowered by 80 m/s, 55 deg, 2026-01-01, moderate, 25 y', req: { ...vv2b, jd0: 2461041.5,
      options: { method: 'mean', duration: 25 * app.YEAR, forces: { ...app.ALL_FORCES, activity: app.ECSS_LEVELS.moderate }, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 } } } },
    stageCase('C01', 7, 'reentryRun eccentric path (Cowell, J2-J4, drag, Sun, Moon, tol 1e-9, untilDown): stages.json[7], the first stage with e >= 0.1'),
    { id: 'C02', kind: 'run', from: 'ui/lifetime.ts form with Cowell chosen: all six forces, tol 1e-9, 600 samples, 25 y, measured Sun (snapshot); 300 km 51.6 deg hand-off, NAPA-2 craft', req: { ...circState(300, 51.6), jd0: JD0,
      options: { method: 'cowell', duration: 25 * 365 * 86400, forces: ALL6(measuredSnap), spacecraft: { ...NAPA2_D07, cr: 1.3 }, samples: 600, tolerance: 1e-9 } } },
  ];
}

export { YEAR_S };
