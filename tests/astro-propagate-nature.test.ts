/**
 * The state's nature in the front (`PropagationOptions.state: 'osculating' | 'mean'`, required) and the mean-element
 * fix, checks P4, P5, P6, the first half of P7 with its rule for a run without J2, P10 and P12 of
 * docs/development/plan/S20-audit-followup.md, section 3.3 (as amended at 50a2bb0 on claude/s20-af-plan), written
 * before the fix existed (PA-P, Task 1). P8 belongs to another package (PA-R's independent lifetimes) and is left as a
 * marked to-do.
 *
 * `state` says what `r0`, `v0` are (section 3.2): 'osculating', a physical state; 'mean', a Kepler state that only
 * carries first-order Brouwer mean elements under the field's J2. The mean method converts an osculating state to mean
 * elements before it starts; the Cowell method converts a mean state to the osculating state of the same instant. With
 * `forces.j2` off there is no conversion and no radius term. `meanStepLoss` (default 0.005) is the mean method's loss
 * fraction per step.
 *
 * The reference is the app's Cowell core, through the front's Cowell method, every lifetime to the core's own stop
 * (`untilDown: true`). Where a Cowell run is today's and does not depend on the fix (from an osculating state), it was
 * made once at the base commit by tests/fixtures/astro/propagate/make_nature.mjs and is read from nature.json beside
 * it; a Cowell run from a mean state depends on the fix's conversion and is run here.
 *
 * The orbits (nature.json, `orbits`): 100 kg, C_D 2.2, j2 and drag on, no Sun, Moon or radiation pressure, no Earth
 * orientation, each the Kepler state of its elements at node 0 and mean anomaly 0.
 * - group P4: circles of 400 km at 0.5°, 28.5°, 51.6° and 98° (1 m²), 300 km (0.2 m²) and 550 km (20 m²) at 51.6°, from
 *   JD 2460389.5 + 0.5 under ECSS moderate activity (the pre-check's), and 400 km at 51.6° (1 m²) from 2024-05-01 under
 *   the measured activity of src/data/solar-daily.json; the field beyond J2 on;
 * - group P12: perigee 350 km, e = 0.02, 51.6°, 1 m², perigee argument 0°, 90° and 270°, the pre-check's epoch and
 *   activity.
 *
 * - P4: the mean method from the osculating state against the Cowell method from the same state: within 3 %.
 * - P5: the mean method from the states at the eight instants k T / 8 of the first revolution of the Cowell run with
 *   drag, each lifetime counted from the first instant: (largest − smallest) / mean within 1.0 % (amended on 2026-12-02 from 0.5 %).
 * - P6: the Cowell method from the elements' Kepler state taken as mean, against the mean method from the same mean
 *   state: within 3 %.
 * - P7, first half: the Cowell method from an osculating state gives today's numbers bit for bit: C01 and C02 of
 *   lifetimes.json (each with its own options and tolerance 1e-9), and PF-16's rows through the core. And with
 *   `forces.j2` off a state's nature changes nothing: each method gives the same answer from 'osculating' as from
 *   'mean'.
 * - P10: the mean method at its default step against the same run with `meanStepLoss` a quarter of 0.005: within
 *   0.2 %, and more steps in the finer run, on the five orbits of P4 at 300 and 400 km under fixed activity; the 550 km
 *   orbit, the measured-activity row and the e = 0.02 orbit (ω 90°) printed, not asserted (amended on 2026-12-02).
 * - P12: on the e = 0.02 orbits, the mean method from the osculating state against the Cowell method: (a) both with the
 *   field beyond J2 on, (b) both with it off: within 3 % each.
 * - Task 5 (the zonals of degree 3 to 20 in the mean method, the owner's decision of 2026-12-03): Z1, the ten orbits
 *   near the critical inclination with e = 0.05 within 3 % of Cowell; Z2, the zonals' increments over 30 days against the
 *   Cowell core's 20×0 − 2×0; Z3, the mean semi-major axis kept within 1 m without drag; Z5, printed only.
 * - Task 6 (J2 at second order, the ruling of 2026-12-04): Z7, the second-order changes over 60 days against the Cowell
 *   core at 2×0; Z8, lifetimes near the critical inclination at e = 0.1 and 0.2 within 3 % of Cowell.
 * - Task 7 (drag's rates of the plane, the ruling of 2026-12-04): Z9, drag's change of the inclination against the
 *   Cowell core by [drag − no drag]; Z10, J2's second-order node and perigee rates and the forcing's cos 2ω part against
 *   a fixed-axis J2 integration; Z8 amended by the ±1 % principle and given the second long case.
 * - Task 7, the averaging window (the orchestrating session's ruling of 2026-12-04, an amendment made after a result
 *   was seen): a revolution-averaged element is averaged over one revolution of the TRACK, and the noise of a change is
 *   the spread over eight window starts. Z2, Z7, Z9 and Z10 read their reference from window.json (make_window.mjs).
 * - Task 8 (the source frozen at 287c81f): Z11, drag's turning of the eccentricity vector and drag's direct node rate
 *   by [drag − no drag] against the Cowell core at 20×0 (task8.json, make_task8.mjs); and P8, PA-R's independent
 *   lifetimes, opened once (no longer a to-do).
 * - Task 9: Z12, the acceptance of the repair of the mean method's stall under very strong drag (a regression of this
 *   package's midpoint step, not on main): strongdrag.json (make_strongdrag.mjs) and a scan with the mean method alone.
 *
 * Seconds, metres, metres per second, radians.
 */
import { describe, expect, it } from 'vitest';
import { ECSS_LEVELS, REENTRY_ALTITUDE, gcrfToTemeState, propagate, propagateCowell, stateAt, type EopAt, type ForceModel, type PropagationResult, type V3 } from '../src/astro/propagate';
import { jd2, type Jd2 } from '../src/astro/base/time';
import { measuredActivity } from '../src/orbit/solar-activity';
import HISTORY from '../src/data/solar-daily.json';
import nature from './fixtures/astro/propagate/nature.json';
import lifetimes from './fixtures/astro/propagate/lifetimes.json';
import critical from './fixtures/astro/propagate/critical.json';
import zonals from './fixtures/astro/propagate/zonals.json';
import j2second from './fixtures/astro/propagate/j2second.json';
import task7 from './fixtures/astro/propagate/task7.json';
import windowRef from './fixtures/astro/propagate/window.json';
import task8 from './fixtures/astro/propagate/task8.json';
import dragReference from './fixtures/astro/drag/orekit-drag.json';
import strongDrag from './fixtures/astro/propagate/strongdrag.json';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { ORBITS, REFERENCE_CONSTANTS, bodyOf, levelForces, referenceEop, stateOf, statesOf, timesOf, type Level } from './fixtures/astro/propagate/pf16-cases';

interface Run { lifetime: number; steps: number }
interface Orbit {
  group: 'P4' | 'P12'; id: string; epoch: Jd2; activity: 'moderate' | 'measured';
  elements: { a: number; e: number; i: number; raan: number; argp: number; M: number };
  spacecraft: { mass: number; area: number; cd: number; cr: number };
  r0: number[]; v0: number[];
  cowell: { full: Run; j2?: Run };
  first: { t: number; epoch: Jd2; r: number[]; v: number[] }[];
}
const FIXTURE = nature as unknown as {
  duration: number; orbits: Orbit[];
  today: { requests: Record<string, { lifetime: number; steps: number; digest: string }>; pf16: Record<string, { steps: number; digest: string }> };
};
const P4 = FIXTURE.orbits.filter((o) => o.group === 'P4');
const P12 = FIXTURE.orbits.filter((o) => o.group === 'P12');
const ACTIVITY = { moderate: ECSS_LEVELS.moderate, measured: measuredActivity(HISTORY, null).series };
const v3 = (a: number[]): V3 => [a[0], a[1], a[2]];
const days = (s: number | null): string => (s === null ? 'up' : `${(s / 86400).toFixed(3)} d`);
const forcesOf = (o: Orbit, j3j4 = true): ForceModel => ({ j2: true, j3j4, drag: true, sun: false, moon: false, srp: false, activity: ACTIVITY[o.activity] });

// ─── The averaging window (PA-P-propagator.md, "Task 7: the averaging window, and corrections") ───────────────
// By the orchestrating session's ruling of 2026-12-04 (an amendment made after a result was seen, recorded for the
// reviewer): a revolution-averaged element is averaged over one revolution of the TRACK (window.json, `W`: the mean
// anomalistic period between perigee passages for e ≥ 0.05, the mean draconitic period between ascending node passages
// for e below 0.05 (no fixture orbit lies between 0.02 and 0.05), over the four revolutions after the start or before the span's end), at 96 instants; and the noise of a
// change is the spread, largest less smallest, of the change over eight window starts (both windows moved forward
// k W / 8, k = 0..7). The change is the one at k = 0: the first window from 0, the last ending at the span's end; the
// mean method's span is matched to the windows' centres, W_first / 2 to span − W_last / 2. Bound unchanged: max(10 % of
// the change, 3 × noise); a change under three times its noise is not judged and is named.
type WAv = Record<string, number>;
interface WJob { family: string; id: string; variant: string; T0: number; span: number; W: { definition: string; first: number; last: number }; averages: Record<'kepler' | 'track', { first: WAv[]; last: WAv[] }> }
const WIN = (windowRef as unknown as { jobs: WJob[] }).jobs;
const win = (family: string, id: string, variant: string): WJob => {
  const j = WIN.find((x) => x.family === family && x.id === id && x.variant === variant);
  if (!j) throw new Error(`window.json has no ${family} ${id} ${variant}`);
  return j;
};
/** One revolution-averaged element of a run's track window (`which`, start k); 'e' is the eccentricity vector's length. */
const wval = (j: WJob, which: 'first' | 'last', k: number, key: string): number => {
  const av = j.averages.track[which][k];
  return key === 'e' ? Math.hypot(av.ex, av.ey) : av[key];
};
/** The change from the first to the last track window, both moved forward k W / 8. */
const wchange = (j: WJob, k: number, key: string): number => wval(j, 'last', k, key) - wval(j, 'first', k, key);
/** The change at k = 0 and its noise, the spread over the eight starts. */
const eightStarts = (f: (k: number) => number): { change: number; noise: number } => {
  const v = Array.from({ length: 8 }, (_, k) => f(k));
  return { change: v[0], noise: Math.max(...v) - Math.min(...v) };
};

/** The front on one of the orbits, from a state of the stated nature; Cowell to the core's own stop. */
function run(o: Orbit, method: 'cowell' | 'mean', state: 'osculating' | 'mean', extra: { j3j4?: boolean; meanStepLoss?: number; r0?: V3; v0?: V3; epoch?: Jd2 } = {}): PropagationResult {
  return propagate(extra.r0 ?? v3(o.r0), extra.v0 ?? v3(o.v0), extra.epoch ?? o.epoch, {
    method, state, duration: FIXTURE.duration, forces: forcesOf(o, extra.j3j4 ?? true), spacecraft: { ...o.spacecraft },
    ...(method === 'cowell' ? { untilDown: true } : {}),
    ...(extra.meanStepLoss === undefined ? {} : { meanStepLoss: extra.meanStepLoss }),
  });
}

// ─── P7's digests, as make_nature.mjs makes them ─────────────────────────────
const buf = new DataView(new ArrayBuffer(8));
const hex = (x: number): string => { buf.setFloat64(0, x); let s = ''; for (let k = 0; k < 8; k++) s += buf.getUint8(k).toString(16).padStart(2, '0'); return s; };
/** SHA-256 of the JSON text, 64 hex digits (the same bytes as make_nature.mjs's node:crypto digest). */
async function digest(o: unknown): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(o)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const FIELDS = ['t', 'a', 'e', 'i', 'raan', 'argp', 'perigeeAlt', 'apogeeAlt'] as const;
const frontDigest = (res: PropagationResult): Promise<string> => digest({ samples: res.samples.map((s) => FIELDS.map((f) => hex(s[f]))), steps: res.steps, lifetime: res.lifetime === null ? null : hex(res.lifetime) });

describe('the state\'s nature and the mean-element fix (S20 audit follow-up §3.3, PA-P)', () => {
  it('the fixture holds the orbits of P4 and P12, and the Cowell answers P7 pins', () => {
    expect(P4.map((o) => o.id)).toEqual(['c400-i0.5', 'c400-i28.5', 'c400-i51.6', 'c400-i98', 'c300-i51.6', 'c550-i51.6', 'c400-i51.6-measured']);
    expect(P12.map((o) => o.id)).toEqual(['e0.02-hp350-w0', 'e0.02-hp350-w90', 'e0.02-hp350-w270']);
    for (const o of P4) expect(o.first, o.id).toHaveLength(8);
    for (const id of ['c300-i51.6', 'c550-i51.6']) {
      const d = P4.find((o) => o.id === id)!.cowell.full.lifetime / 86400;
      expect(d, id).toBeGreaterThan(60);
      expect(d, id).toBeLessThan(200);
    }
    for (const o of P12) expect(o.cowell.j2, o.id).toBeDefined();
    expect(Object.keys(FIXTURE.today.requests)).toEqual(['C01', 'C02']);
    expect(Object.keys(FIXTURE.today.pf16)).toHaveLength(34);
  });

  it('P4: the mean method from an osculating state, against the Cowell method from the same state, within 3 %', { timeout: 300_000 }, () => {
    for (const o of P4) {
      const got = run(o, 'mean', 'osculating');
      const ref = o.cowell.full.lifetime;
      expect(got.lifetime, `P4 ${o.id}: comes down`).not.toBeNull();
      const off = got.lifetime! / ref - 1;
      console.log(`P4 ${o.id}: Cowell ${days(ref)}, mean ${days(got.lifetime)}: ${(100 * off).toFixed(2)} %`);
      expect(Math.abs(off), `P4 ${o.id}`).toBeLessThanOrEqual(0.03);
    }
  });

  it('P5: the mean method from eight instants of the first revolution, counted from the first: spread within 1.0 %', { timeout: 300_000 }, () => {
    for (const o of P4) {
      const ends = o.first.map((s) => {
        const got = run(o, 'mean', 'osculating', { r0: v3(s.r), v0: v3(s.v), epoch: s.epoch });
        expect(got.lifetime, `P5 ${o.id} at ${s.t.toFixed(0)} s: comes down`).not.toBeNull();
        return s.t + got.lifetime!;
      });
      const mean = ends.reduce((p, q) => p + q, 0) / ends.length;
      const spread = (Math.max(...ends) - Math.min(...ends)) / mean;
      console.log(`P5 ${o.id}: ${ends.map((x) => (x / 86400).toFixed(2)).join(', ')} d; spread ${(100 * spread).toFixed(3)} %`);
      expect(spread, `P5 ${o.id}`).toBeLessThanOrEqual(0.01);
    }
  });

  it('P6: the Cowell method from a mean state, against the mean method from the same mean state, within 3 %', { timeout: 600_000 }, () => {
    for (const o of P4) {
      const cowell = run(o, 'cowell', 'mean');
      const mean = run(o, 'mean', 'mean');
      expect(cowell.lifetime, `P6 ${o.id}: Cowell comes down`).not.toBeNull();
      expect(mean.lifetime, `P6 ${o.id}: mean comes down`).not.toBeNull();
      const off = mean.lifetime! / cowell.lifetime! - 1;
      console.log(`P6 ${o.id}: Cowell ${days(cowell.lifetime)}, mean ${days(mean.lifetime)}: ${(100 * off).toFixed(2)} %`);
      expect(Math.abs(off), `P6 ${o.id}`).toBeLessThanOrEqual(0.03);
    }
  });

  it('P7, first half: the Cowell method from an osculating state gives today\'s numbers bit for bit', { timeout: 600_000 }, async () => {
    const L = lifetimes as unknown as {
      activities: Record<string, ForceModel['activity']>;
      cases: { id: string; request: { r0: number[]; v0: number[]; jd0: number; options: { method: string; duration: number; samples?: number; untilDown?: boolean; forces: Omit<ForceModel, 'activity'> & { activity: string }; spacecraft: { mass: number; area: number; cd: number; cr: number } } } }[];
    };
    const requests = L.cases.filter((c) => c.request.options.method === 'cowell');
    expect(requests.map((c) => c.id)).toEqual(Object.keys(FIXTURE.today.requests));
    for (const c of requests) {
      const { r0, v0, jd0, options } = c.request;
      const res = propagate(v3(r0), v3(v0), jd2(jd0), {
        method: 'cowell', state: 'osculating', duration: options.duration, samples: options.samples, untilDown: options.untilDown, tolerance: 1e-9,
        forces: { ...options.forces, activity: L.activities[options.forces.activity] }, spacecraft: { ...options.spacecraft },
      });
      const today = FIXTURE.today.requests[c.id];
      console.log(`P7 ${c.id}: ${days(res.lifetime)}, ${res.steps} steps (today ${days(today.lifetime)}, ${today.steps} steps)`);
      expect(res.lifetime, `P7 ${c.id}: lifetime`).toBe(today.lifetime);
      expect(res.steps, `P7 ${c.id}: steps`).toBe(today.steps);
      expect(await frontDigest(res), `P7 ${c.id}: every sample, bit for bit`).toBe(today.digest);
    }
    let rows = 0;
    for (const o of ORBITS) {
      for (const level of Object.keys(o.levels) as Level[]) {
        const s0 = stateOf(statesOf(o, level)[0]);
        const r = propagateCowell(s0.r, s0.v, o.epoch.utcJd, {
          forces: levelForces(o, level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times: timesOf(o),
        });
        const d = await digest({
          states: r.states.map((s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z].map(hex)),
          lifetime: r.lifetime === null ? null : hex(r.lifetime), steps: r.steps, initialLighting: r.initialLighting,
          shadowEvents: r.shadowEvents.map((e) => [hex(e.t), e.kind]),
        });
        const today = FIXTURE.today.pf16[`${o.name} ${level}`];
        expect(today, `P7 PF-16 ${o.name} ${level}: in the fixture`).toBeDefined();
        expect(r.steps, `P7 PF-16 ${o.name} ${level}: steps`).toBe(today.steps);
        expect(d, `P7 PF-16 ${o.name} ${level}: every state, bit for bit`).toBe(today.digest);
        rows++;
      }
    }
    expect(rows).toBe(Object.keys(FIXTURE.today.pf16).length);
    console.log(`P7: ${requests.length} requests and ${rows} PF-16 rows bit for bit`);
  });

  it('P7: with forces.j2 off a state\'s nature changes nothing (a Kepler run: no conversion, no radius term)', { timeout: 120_000 }, () => {
    const o = P4.find((x) => x.id === 'c400-i51.6')!;
    const kepler: ForceModel = { j2: false, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate };
    for (const method of ['mean', 'cowell'] as const) {
      const duration = method === 'mean' ? FIXTURE.duration : 2 * 86400;
      const at = (state: 'osculating' | 'mean') => propagate(v3(o.r0), v3(o.v0), o.epoch, { method, state, duration, samples: 48, forces: kepler, spacecraft: { ...o.spacecraft } });
      expect(at('mean'), `P7 j2 off, ${method}: 'mean' gives what 'osculating' gives`).toEqual(at('osculating'));
    }
  });

  it('P10: the mean method at its default step against a quarter of it (meanStepLoss 0.00125): within 0.2 % at 300 and 400 km under fixed activity; the other rows printed', { timeout: 300_000 }, () => {
    // bounded: the five orbits of P4 at 300 and 400 km under ECSS moderate activity (amendment of 2026-12-02, d)
    const bounded = ['c400-i0.5', 'c400-i28.5', 'c400-i51.6', 'c400-i98', 'c300-i51.6'];
    // run and printed, not asserted: 550 km, the measured-activity row, and the e = 0.02 orbit (ω 90°, j3j4 on)
    const printed = ['c550-i51.6', 'c400-i51.6-measured', 'e0.02-hp350-w90'];
    expect(P4.map((o) => o.id).filter((id) => !bounded.includes(id))).toEqual(printed.slice(0, 2));
    for (const id of [...bounded, ...printed]) {
      const o = FIXTURE.orbits.find((x) => x.id === id)!;
      const at = run(o, 'mean', 'osculating');
      const fine = run(o, 'mean', 'osculating', { meanStepLoss: 0.005 / 4 });
      const off = at.lifetime !== null && fine.lifetime !== null ? at.lifetime / fine.lifetime - 1 : Number.NaN;
      console.log(`P10 ${id}${bounded.includes(id) ? '' : ' (reported, not bounded)'}: default ${days(at.lifetime)} (${at.steps} steps), a quarter ${days(fine.lifetime)} (${fine.steps} steps): ${(100 * off).toFixed(3)} %`);
      if (!bounded.includes(id)) continue;
      expect(at.lifetime, `P10 ${id}: comes down`).not.toBeNull();
      expect(fine.lifetime, `P10 ${id}: comes down at the finer step`).not.toBeNull();
      expect(Math.abs(off), `P10 ${id}`).toBeLessThanOrEqual(0.002);
      expect(fine.steps, `P10 ${id}: the option is read (the finer run takes more steps)`).toBeGreaterThan(at.steps);
    }
  });

  it('P12: the field beyond J2 (the mean method\'s zonals of degree 3 to 20 against the whole field), the e = 0.02 orbits: mean from the osculating state against Cowell, (a) the field beyond J2 on, (b) off, within 3 % each', { timeout: 300_000 }, () => {
    for (const o of P12) {
      for (const [part, j3j4, ref] of [['a', true, o.cowell.full], ['b', false, o.cowell.j2!]] as const) {
        const got = run(o, 'mean', 'osculating', { j3j4 });
        expect(got.lifetime, `P12 (${part}) ${o.id}: comes down`).not.toBeNull();
        const off = got.lifetime! / ref.lifetime - 1;
        console.log(`P12 (${part}) ${o.id}: Cowell ${days(ref.lifetime)}, mean ${days(got.lifetime)}: ${(100 * off).toFixed(2)} %`);
        expect(Math.abs(off), `P12 (${part}) ${o.id}`).toBeLessThanOrEqual(0.03);
      }
    }
  });

  // ─── Task 5: the zonals beyond J2 in the mean method (PA-P-propagator.md, "Task 5: the zonals beyond J2, the checks") ───
  // With `forces.j3j4` on, the mean method carries the first-order averaged rates of every zonal of the field from degree
  // 3 to 20. The Cowell side of Z2 is zonals.json, made by make_zonals.mjs with the core alone; Z1's is critical.json.
  // Each bound was written in the report before any run against the module.

  // Z1: the ten orbits of critical.json (perigee 300 km, e = 0.05; 60°, 62°, 63.4°, 65°, 67°; ω 45° and 225°), the mean
  // method from the osculating state against the Cowell method, both with the field beyond J2 on: within 3 % each.
  // It replaces the known limit pinned after the first review (the owner's decision of 2026-12-03, "6.ข").
  it('Z1: the mean method near the critical inclination with e = 0.05, against the Cowell method, within 3 %', { timeout: 300_000 }, () => {
    const C = critical as unknown as { epoch: Jd2; duration: number; spacecraft: Orbit['spacecraft']; orbits: { id: string; r0: number[]; v0: number[]; cowell: { lifetime: number } }[] };
    expect(C.orbits).toHaveLength(10);
    for (const o of C.orbits) {
      const res = propagate(v3(o.r0), v3(o.v0), C.epoch, {
        method: 'mean', state: 'osculating', duration: C.duration, spacecraft: { ...C.spacecraft },
        forces: { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
      });
      expect(res.lifetime, `Z1 ${o.id}: comes down`).not.toBeNull();
      const off = res.lifetime! / o.cowell.lifetime - 1;
      console.log(`Z1 ${o.id}: Cowell ${days(o.cowell.lifetime)}, mean ${days(res.lifetime)}: ${(100 * off).toFixed(2)} %`);
      expect.soft(Math.abs(off), `Z1 ${o.id}`).toBeLessThanOrEqual(0.03);
    }
  });

  // Z2: the zonals by differences, as amended on 2026-12-04 after a result was seen (the orchestrating session's ruling;
  // PA-P-propagator.md, "Task 5: Z2 amended to compare changes"): CHANGES, not the epoch offset that the zonals'
  // short-period terms put between osculating and averaged elements. Over 30 days without drag, the Cowell core's
  // [20×0 − 2×0] in the node, i, e cos ω and e sin ω, of (the average over the last revolution − the average over the
  // first revolution) (zonals.json), against the mean method's [j3j4 on − j3j4 off] of (the elements at 30 d − T/2 −
  // the elements at T/2): the same span, centre of the first revolution to centre of the last. J2's own terms cancel in
  // each difference. Per increment: max(10 % of the Cowell change, 3 × its noise), the noise the change of the Cowell
  // change when both windows are moved forward a quarter revolution. An increment under three times its noise is not
  // judged, and named.
  // The window and the noise, by the averaging-window ruling of 2026-12-04 (an amendment after a result; see the
  // module's head): one revolution of the track, the noise over eight starts (window.json), the mean method's span from
  // the first window's centre to the last's.
  // Z3, on the same runs: the force is conservative, so the mean semi-major axis after 30 days equals its start within 1 m.
  it('Z2 and Z3: the zonals by differences over 30 days, and the semi-major axis kept', { timeout: 300_000 }, () => {
    const Z = zonals as unknown as { epoch: Jd2; z2: { id: string; r0: number[]; v0: number[]; period: number; averages: Record<string, { node: number; i: number; ex: number; ey: number }> }[] };
    expect(Z.z2.map((o) => o.id)).toEqual(['e0.02-hp350-i51.6-w90', 'e0.05-hp300-i63.4-w45', 'e0.001-a700-i98.19-w90']);
    const END = 30 * 86400;
    const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    const notJudged: string[] = [];
    for (const o of Z.z2) {
      // the reference by the averaging-window ruling (window.json): the change of the increment 20×0 − 2×0 between the
      // first and the last track windows, and its noise over eight starts
      const p20 = win('Z2', o.id, '20x0'), p2 = win('Z2', o.id, '2x0');
      const ref = Object.fromEntries((['node', 'i', 'ex', 'ey'] as const).map((k) => [k, eightStarts((s) => {
        const inc = (which: 'first' | 'last') => { const d = wval(p20, which, s, k) - wval(p2, which, s, k); return k === 'node' ? wrap(d) : d; };
        return inc('last') - inc('first');
      })])) as Record<'node' | 'i' | 'ex' | 'ey', { change: number; noise: number }>;
      const meanRun = (j3j4: boolean, duration: number) => propagate(v3(o.r0), v3(o.v0), Z.epoch, {
        method: 'mean', state: 'osculating', duration, samples: 30,
        forces: { j2: true, j3j4, drag: false, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
        spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 },
      });
      const endOf = (res: PropagationResult, t: number) => {
        const last = res.samples[res.samples.length - 1];
        expect(Math.abs(last.t - t), `Z2 ${o.id}: the last sample is at ${t} s`).toBeLessThanOrEqual(1e-6);
        return { node: last.raan, i: last.i, ex: last.e * Math.cos(last.argp), ey: last.e * Math.sin(last.argp) };
      };
      // the mean method over the Cowell change's span, between the windows' centres: the field beyond J2 on with the
      // 20×0 run's windows, off with the 2×0 run's
      const at = (j3j4: boolean) => {
        const w = (j3j4 ? p20 : p2).W, t0 = w.first / 2, t1 = END - w.last / 2;
        const a = endOf(meanRun(j3j4, t0), t0), b = endOf(meanRun(j3j4, t1), t1);
        return { node: wrap(b.node - a.node), i: b.i - a.i, ex: b.ex - a.ex, ey: b.ey - a.ey };
      };
      const on = at(true), off = at(false);
      const mean = { node: wrap(on.node - off.node), i: on.i - off.i, ex: on.ex - off.ex, ey: on.ey - off.ey };
      const onRun = meanRun(true, END);
      for (const k of ['node', 'i', 'ex', 'ey'] as const) {
        const cow = ref[k].change, noise = ref[k].noise;
        const seen = Math.abs(cow) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(cow), 3 * noise);
        console.log(`Z2 ${o.id} ${k}: Cowell ${cow.toExponential(4)} (noise ${noise.toExponential(2)}${seen ? '' : ', not judged'}), mean ${mean[k].toExponential(4)}: ${(mean[k] - cow).toExponential(3)} against ${bound.toExponential(2)}`);
        if (!seen) { notJudged.push(`${o.id} ${k}`); continue; }
        console.log(`Z2 ${o.id} ${k}: ratio to the bound ${(Math.abs(mean[k] - cow) / bound).toFixed(3)}`);
        expect.soft(Math.abs(mean[k] - cow), `Z2 ${o.id}: change of ${k}`).toBeLessThanOrEqual(bound);
      }
      // Z3
      const da = onRun.samples[onRun.samples.length - 1].a - onRun.samples[0].a;
      console.log(`Z3 ${o.id}: mean a after 30 days less its start ${da.toExponential(3)} m`);
      expect.soft(Math.abs(da), `Z3 ${o.id}: the mean semi-major axis kept`).toBeLessThanOrEqual(1);
    }
    console.log(`Z2: not judged (under three times the noise): ${notJudged.length ? notJudged.join(', ') : 'none'}`);
  });

  // Z5 (report only): the mean method's lifetimes on the P4 and P12 (a) orbits against those the report recorded with J3
  // alone (section 9, the run of 2026-12-02 with the module at 19c9538), and its time on the 400 km, 51.6° case.
  it('Z5: the change on ordinary orbits, printed (not asserted)', { timeout: 300_000 }, () => {
    const J3_ALONE: Record<string, number> = {
      'c400-i0.5': 135.764, 'c400-i28.5': 145.232, 'c400-i51.6': 160.210, 'c400-i98': 154.554, 'c300-i51.6': 90.815,
      'c550-i51.6': 94.983, 'c400-i51.6-measured': 101.916, 'e0.02-hp350-w0': 379.983, 'e0.02-hp350-w90': 446.739, 'e0.02-hp350-w270': 414.548,
    };
    for (const o of [...P4, ...P12]) {
      const t0 = performance.now();
      const got = run(o, 'mean', 'osculating');
      const ms = performance.now() - t0;
      const was = J3_ALONE[o.id];
      console.log(`Z5 ${o.id}: mean ${days(got.lifetime)} against ${was.toFixed(3)} d with J3 alone: ${got.lifetime === null ? '-' : ((got.lifetime / 86400 / was - 1) * 100).toFixed(3)} %; ${ms.toFixed(0)} ms`);
    }
  });

  // ─── Task 6: J2 at second order (PA-P-propagator.md, "Task 6: J2 at second order and the direct pins, the checks") ───
  // The design (the orchestrating session's ruling of 2026-12-04): with `forces.j2` on, the mean method also carries
  // J2's second-order averaged rates of the eccentricity vector, the inclination, the node and the perigee; no rate of
  // the semi-major axis; with `forces.j2` off nothing changes. The Cowell side is j2second.json (make_j2second.mjs, the
  // core alone). Every bound was written in the report before the module was run against it.

  // Z7: the rates, drag-free, J2 alone: the Cowell core at 2×0 against the mean method with j2 on and j3j4 off. The
  // CHANGE over 60 days from the first-revolution average to the last-revolution average (Cowell; the osculating
  // elements averaged over 96 instants), against the mean method's change over the same span (T/2 to 60 d − T/2), of
  // e cos ω, e sin ω, i, the perigee radius a(1 − e) and the eccentricity's length |e|. Judged on the five orbits at
  // the critical inclination: max(10 % of the change, 3 × its noise), the noise the change of the Cowell change when
  // both windows move forward a quarter revolution; a change under three times its noise is not judged and is named.
  // The two controls away from the critical inclination are printed, not judged: there the perigee turns by more than a
  // radian in 60 days, and the first-order offset between revolution-averaged and mean elements turns with it, of the
  // size of the second-order changes themselves (the report gives the estimate), so no element's 60-day change there
  // is a well-posed pin.
  // The inclination, by the orchestrating session's ruling of 2026-12-04 (an amendment made after a result was seen;
  // PA-P-propagator.md, "Task 6: Z7's inclination against a fixed axis"): the core's 2×0 field acts about the pole of
  // date, whose motion under the orbit moves the inclination by 4e-6 to 1.1e-5 rad in 60 days, a real effect the mean
  // method (about one axis) does not carry. So the five inclination changes are judged against a fixed-axis J2
  // integration (j2second.json, z7[].fixedAxis: RK4 about the z axis of TEME of the epoch, same state, same windows),
  // with that side's noise in the same rule. Its right to stand is asserted here: on the perigee radius and |e|, which no
  // frame changes, it agrees with the core within the core's own bound on every orbit where those are judged.
  // The window and the noise, by the averaging-window ruling of 2026-12-04 (an amendment after a result; see the
  // module's head): both sides from window.json, one revolution of the track, the noise over eight starts.
  it('Z7: J2\'s second-order rates over 60 days, the mean method against the Cowell core at 2×0', { timeout: 300_000 }, () => {
    const J = j2second as unknown as { epoch: Jd2; span: number; z7: { id: string; r0: number[]; v0: number[]; period: number; averages: Record<string, { ex: number; ey: number; i: number; rp: number }>; fixedAxis: { averages: Record<string, { ex: number; ey: number; i: number; rp: number }> } }[] };
    expect(J.z7.map((o) => o.id)).toEqual(['crit-e0.05-w45', 'crit-e0.1-w45', 'crit-e0.2-w45', 'crit-e0.2-w135', 'crit-e0.2-w90', 'ctrl-i51.6-e0.1-w45', 'ctrl-i98-e0.02-w45']);
    type Q = { ex: number; ey: number; i: number; rp: number; e: number };
    const notJudged: string[] = [];
    for (const o of J.z7) {
      const diff = (p: Q, r: Q): Q => ({ ex: p.ex - r.ex, ey: p.ey - r.ey, i: p.i - r.i, rp: p.rp - r.rp, e: p.e - r.e });
      // the reference by the averaging-window ruling (window.json): track windows, the noise over eight starts
      const coreRun = win('Z7', o.id, '2x0'), axisRun = win('Z7', o.id, 'axis');
      const endAt = (t: number): Q => {
        const res = propagate(v3(o.r0), v3(o.v0), J.epoch, {
          method: 'mean', state: 'osculating', duration: t, samples: 30, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 },
          forces: { j2: true, j3j4: false, drag: false, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
        });
        const s = res.samples[res.samples.length - 1];
        expect(Math.abs(s.t - t), `Z7 ${o.id}: the last sample is at ${t} s`).toBeLessThanOrEqual(1e-6);
        return { ex: s.e * Math.cos(s.argp), ey: s.e * Math.sin(s.argp), i: s.i, rp: s.a * (1 - s.e), e: s.e };
      };
      // the mean method between the reference windows' centres (the core's for e cos ω, e sin ω, a(1 − e), |e|; the fixed
      // axis's for i)
      const meanOver = (run: WJob): Q => diff(endAt(J.span - run.W.last / 2), endAt(run.W.first / 2));
      const meanCore = meanOver(coreRun), meanAxis = meanOver(axisRun);
      const judged = o.id.startsWith('crit-');
      for (const k of ['ex', 'ey', 'i', 'rp', 'e'] as const) {
        // the inclination against the fixed axis, everything else against the core
        const run = k === 'i' ? axisRun : coreRun, mean = k === 'i' ? meanAxis : meanCore;
        const { change: ref, noise } = eightStarts((s) => wchange(run, s, k));
        const cow = wchange(coreRun, 0, k), axisChange = wchange(axisRun, 0, k);
        const seen = Math.abs(ref) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(ref), 3 * noise);
        const ratio = Math.abs(mean[k] - ref) / bound;
        console.log(`Z7 ${o.id} ${k}: ${k === 'i' ? `fixed axis ${ref.toExponential(4)} (core ${cow.toExponential(4)})` : `Cowell ${ref.toExponential(4)}`} (noise ${noise.toExponential(2)}), mean ${mean[k].toExponential(4)}; ${judged ? (seen ? `ratio to the bound ${ratio.toFixed(3)}` : 'not judged (under three times its noise)') : 'control, printed'}`);
        if (!judged) continue;
        if (!seen) { notJudged.push(`${o.id} ${k}`); continue; }
        // the fixed axis's right to stand: on the frame-independent changes it agrees with the core within the core's bound
        if (k === 'rp' || k === 'e') {
          expect(Math.abs(axisChange - cow), `Z7 ${o.id}: the fixed-axis reference agrees with the core in ${k}`).toBeLessThanOrEqual(bound);
        }
        expect.soft(Math.abs(mean[k] - ref), `Z7 ${o.id}: change of ${k}`).toBeLessThanOrEqual(bound);
      }
    }
    console.log(`Z7: not judged (under three times the noise): ${notJudged.length ? notJudged.join(', ') : 'none'}`);
  });

  // Z8: lifetimes near the critical inclination at e = 0.1 and 0.2, both methods with the field beyond J2 on, 100 kg,
  // C_D 2.2, ECSS moderate, the areas the reviewer chose for 0.5 to 7 years: within 3 % each, as Z1. The two J2-alone
  // rows are the pre-check of how much of today's miss is J2's own: printed, not asserted.
  // Z8, amended on 2026-12-04 after a result was seen (the orchestrating session's ruling on the reviewer's
  // recommendation; PA-P-propagator.md, "Task 7"), by a principle stated before any result of drag's rates of the
  // plane: a lifetime case is judged at 3 % against the Cowell method with the whole field, UNLESS the Cowell method's
  // own lifetime moves by more than 3 % when the area is changed by +1 % or −1 % (task7.json, z8: the case is then
  // ill-conditioned against the whole field, by tesseral resonance crossings); such a case is judged at 3 % against the
  // Cowell method with the zonals alone (20×0), and its whole-field figure is printed as a named limit. The two long
  // cases (63.4°, perigee 300 km, ω 225°: e 0.2 with 4 m², and e 0.05 with 0.5 m²) are measured; the other rows keep
  // the whole-field reference (their sensitivity was not measured, and they passed at the whole field).
  it('Z8: the mean method near the critical inclination at e = 0.1 and 0.2, against the Cowell method, within 3 %', { timeout: 300_000 }, () => {
    const J = j2second as unknown as { epoch: Jd2; duration: number; z8: { id: string; j3j4: boolean; spacecraft: Orbit['spacecraft']; r0: number[]; v0: number[]; cowell: { lifetime: number | null } }[] };
    const K = task7 as unknown as { jobs: { kind: string; id: string; scale: number; field: string; area: number; r0: number[]; v0: number[]; lifetime: number }[] };
    expect(J.z8).toHaveLength(15);
    const z8 = K.jobs.filter((j) => j.kind === 'z8');
    const longJob = (id: string, scale: number, field: string) => z8.find((j) => j.id === id && j.scale === scale && j.field === field);
    // the two long cases, by the principle
    const first = J.z8.find((x) => x.id === 'e0.2-hp300-i63.4-w225-A4')!;
    const second = longJob('long-e0.05-A0.5', 1, '20x20')!;
    const LONG: Record<string, { nominal: number; r0: number[]; v0: number[]; area: number }> = {
      'long-e0.2-A4': { nominal: first.cowell.lifetime!, r0: first.r0, v0: first.v0, area: 4 },
      'long-e0.05-A0.5': { nominal: second.lifetime, r0: second.r0, v0: second.v0, area: 0.5 },
    };
    const reference: Record<string, { lifetime: number; against: string; wholeField: number }> = {};
    for (const [id, c] of Object.entries(LONG)) {
      const plus = longJob(id, 1.01, '20x20')!.lifetime, minus = longJob(id, 0.99, '20x20')!.lifetime, zonal = longJob(id, 1, '20x0')!.lifetime;
      const sens = Math.max(Math.abs(plus / c.nominal - 1), Math.abs(minus / c.nominal - 1));
      const ill = sens > 0.03;
      console.log(`Z8 principle ${id}: whole field ${days(c.nominal)}, area +1 % ${days(plus)} (${(100 * (plus / c.nominal - 1)).toFixed(2)} %), −1 % ${days(minus)} (${(100 * (minus / c.nominal - 1)).toFixed(2)} %); zonals alone ${days(zonal)} (${(100 * (zonal / c.nominal - 1)).toFixed(2)} % from the whole field) => ${ill ? 'ill-conditioned: judged against the zonals alone' : 'judged against the whole field'}`);
      reference[id] = { lifetime: ill ? zonal : c.nominal, against: ill ? 'Cowell 20×0' : 'Cowell 20×20', wholeField: c.nominal };
    }
    const runMean = (r0: number[], v0: number[], spacecraft: Orbit['spacecraft'], j3j4: boolean) => propagate(v3(r0), v3(v0), J.epoch, {
      method: 'mean', state: 'osculating', duration: J.duration, spacecraft: { ...spacecraft },
      forces: { j2: true, j3j4, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
    });
    for (const o of J.z8) {
      expect(o.cowell.lifetime, `Z8 ${o.id}: Cowell comes down`).not.toBeNull();
      const res = runMean(o.r0, o.v0, o.spacecraft, o.j3j4);
      const longId = o.id === 'e0.2-hp300-i63.4-w225-A4' ? 'long-e0.2-A4' : null;
      const ref = longId ? reference[longId].lifetime : o.cowell.lifetime!;
      const off = res.lifetime === null ? Number.NaN : res.lifetime / ref - 1;
      const whole = res.lifetime === null ? Number.NaN : res.lifetime / o.cowell.lifetime! - 1;
      console.log(`Z8 ${o.id}${o.j3j4 ? '' : ' (J2 alone, printed)'}: ${longId ? `against ${reference[longId].against} ${days(ref)}` : `Cowell ${days(ref)}`}, mean ${days(res.lifetime)}: ${(100 * off).toFixed(2)} %${longId ? `; against the whole field ${(100 * whole).toFixed(2)} % (printed)` : ''}`);
      if (!o.j3j4) continue;
      expect.soft(Math.abs(off), `Z8 ${o.id}`).toBeLessThanOrEqual(0.03);
    }
    // the second long case, added in Task 7 (the reviewer's finding 2): 63.4°, e 0.05, ω 225°, 0.5 m²
    {
      const c = LONG['long-e0.05-A0.5'], ref = reference['long-e0.05-A0.5'];
      const res = runMean(c.r0, c.v0, { mass: 100, area: c.area, cd: 2.2, cr: 1.3 }, true);
      expect(res.lifetime, 'Z8 long-e0.05-A0.5: comes down').not.toBeNull();
      const off = res.lifetime! / ref.lifetime - 1;
      console.log(`Z8 long-e0.05-A0.5: against ${ref.against} ${days(ref.lifetime)}, mean ${days(res.lifetime)}: ${(100 * off).toFixed(2)} %; against the whole field ${(100 * (res.lifetime! / ref.wholeField - 1)).toFixed(2)} % (printed)`);
      expect.soft(Math.abs(off), 'Z8 long-e0.05-A0.5').toBeLessThanOrEqual(0.03);
    }
  });

  // ─── Task 7: drag's rates of the plane (Z9) and the missing pins (Z10) (PA-P-propagator.md, "Task 7") ───────
  // The design (the orchestrating session's ruling of 2026-12-04): the drag average, from the acceleration samples it
  // already takes, gives the rates of every element the method advances (inclination, node, eccentricity vector with
  // its turning) through Gauss's equations, whenever drag is on. Every bound was written in the report before the module
  // was run against it. The reference side is task7.json (make_task7.mjs: the Cowell core, and a fixed-axis J2
  // integration of its own).
  const K7 = task7 as unknown as { epoch: Jd2; jobs: ({ kind: string; id: string; r0: number[]; v0: number[]; period: number; span: number; area?: number; drag?: boolean; h?: number; averages: Record<string, Record<string, number>> })[] };
  const wrapA = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

  // Z9: the change of the inclination over 60 days, [with drag − without drag], the Cowell core (whole field) against
  // the mean method (j2 and j3j4 on), from one state, spans matched (the core's first- to last-revolution averages;
  // the mean method's T/2 to 60 d − T/2). The core is read in TEME of each instant; the frame's term cancels in the
  // difference of two runs from one state, which the case asserts: the difference read in TEME of the epoch agrees
  // within a tenth of the bound. Bound: max(10 % of the change, 3 × its noise), the noise from moving all four windows a
  // quarter revolution; under three times its noise not judged, and named. The node and the perigee are printed only:
  // their direct drag rate is small beside the indirect one (the size shrinks, so J2's rates change), and no quantity
  // separating the direct part above the noise was found (the report says why).
  // The window and the noise, by the averaging-window ruling of 2026-12-04 (an amendment after a result; see the
  // module's head): window.json, one revolution of each run's track, the noise over eight starts.
  it('Z9: drag\'s rate of the inclination, [drag − no drag] over 60 days, the mean method against the Cowell core', { timeout: 300_000 }, () => {
    const ids = ['c400-i51.6', 'c500-i98', 'c350-i90', 'long-e0.2-w225', 'c400-i0'];
    const notJudged: string[] = [];
    for (const id of ids) {
      const runs = K7.jobs.filter((j) => j.kind === 'z9' && j.id === id);
      const withDrag = runs.find((j) => j.drag)!;
      // the reference by the averaging-window ruling (window.json): each run's own track windows (with drag the last
      // revolution is shorter), the noise over eight starts
      const dRun = win('Z9', id, 'drag'), nRun = win('Z9', id, 'nodrag');
      const diff = (s: number, k: string) => wchange(dRun, s, k) - wchange(nRun, s, k);
      const { change: cow, noise } = eightStarts((s) => diff(s, 'i'));
      const epochCow = diff(0, 'iEpoch');
      const SPAN = withDrag.span;
      const mean = (drag: boolean) => {
        const W = (drag ? dRun : nRun).W;
        const at = (t: number) => {
          const res = propagate(v3(withDrag.r0), v3(withDrag.v0), K7.epoch, {
            method: 'mean', state: 'osculating', duration: t, samples: 30, spacecraft: { mass: 100, area: withDrag.area!, cd: 2.2, cr: 1.3 },
            forces: { j2: true, j3j4: true, drag, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
          });
          const s = res.samples[res.samples.length - 1];
          expect(Math.abs(s.t - t), `Z9 ${id}: the last sample is at ${t} s`).toBeLessThanOrEqual(1e-6);
          return s;
        };
        const a = at(W.first / 2), b = at(SPAN - W.last / 2);
        return { i: b.i - a.i, node: wrapA(b.raan - a.raan), argp: wrapA(b.argp - a.argp) };
      };
      const md = mean(true), mn = mean(false);
      const got = md.i - mn.i;
      const seen = Math.abs(cow) >= 3 * noise;
      const bound = Math.max(0.1 * Math.abs(cow), 3 * noise);
      const nodeCow = wrapA(wrapA(wchange(dRun, 0, 'node')) - wrapA(wchange(nRun, 0, 'node')));
      console.log(`Z9 ${id}: Cowell i ${cow.toExponential(4)} (noise ${noise.toExponential(2)}; read in the epoch frame ${epochCow.toExponential(4)}), mean ${got.toExponential(4)}; ${seen ? `ratio to the bound ${(Math.abs(got - cow) / bound).toFixed(3)}` : 'not judged (under three times its noise)'}; printed: node Cowell ${nodeCow.toExponential(3)}, mean ${wrapA(md.node - mn.node).toExponential(3)}; perigee mean ${wrapA(md.argp - mn.argp).toExponential(3)}`);
      if (!seen) { notJudged.push(id); continue; }
      expect(Math.abs(epochCow - cow), `Z9 ${id}: the frame's term cancels in [drag − no drag]`).toBeLessThanOrEqual(0.1 * bound);
      expect.soft(Math.abs(got - cow), `Z9 ${id}: drag's change of the inclination`).toBeLessThanOrEqual(bound);
    }
    console.log(`Z9: not judged (under three times the noise): ${notJudged.length ? notJudged.join(', ') : 'none'}`);
  });

  // Z10: the pins the review found missing, against the fixed-axis J2 integration (its right to stand is shown in Z7).
  // (a) J2's secular second-order node and perigee rates: over one first-order perigee period (so that the offsets
  // between revolution-averaged and mean elements, which turn with the perigee, return to where they started), on
  // 51.6°, e 0.1; 140°, e 0.1 (retrograde); 10°, e 0.01 (near-circular, low inclination); perigee 300 km, ω 45°. The
  // node's and the eccentricity vector's angle's change, mean method (j2 alone) against the fixed-axis track. Bound:
  // max(10 % of the SECOND-ORDER part, 3 × noise), the second-order part being the fixed-axis change less the textbook
  // first-order secular rate (Brouwer 1959; Vallado 2013, section 9.6: Ω̇ = −(3/2) n J2 (R/p)² cos i,
  // ω̇ = (3/4) n J2 (R/p)² (5 cos² i − 1)) at the first window's averaged a, e, i, times the span between the windows'
  // centres. (b) The forcing's e² cos 2ω part: at the exact critical inclination (the first-order perigee rate is 0),
  // e 0.4, ω 0° and 90° (cos 2ω = ±1), over 60 days: the changes of e cos ω, e sin ω, |e| and i, by Z7's rule.
  // The window and the noise, by the averaging-window ruling of 2026-12-04 (an amendment after a result; see the
  // module's head): window.json, one revolution of the track, the noise over eight starts, for (a) and (b); the first
  // order of (a) at the first track window's averages, over the span between the windows' centres.
  it('Z10: J2\'s second-order node and perigee rates and the forcing\'s cos 2ω part, against the fixed-axis track', { timeout: 300_000 }, () => {
    const GMf = EGM2008_20.gm, RFf = EGM2008_20.radius, J2f = -EGM2008_20.c[3] * Math.sqrt(5);
    const fixedRuns = (id: string) => K7.jobs.filter((j) => j.kind === 'z10' && j.id === id);
    const notJudged: string[] = [];
    const meanEnd = (o: { r0: number[]; v0: number[] }, t: number) => {
      const res = propagate(v3(o.r0), v3(o.v0), K7.epoch, {
        method: 'mean', state: 'osculating', duration: t, samples: 30, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 },
        forces: { j2: true, j3j4: false, drag: false, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
      });
      const s = res.samples[res.samples.length - 1];
      expect(Math.abs(s.t - t), `Z10: the last sample is at ${t} s`).toBeLessThanOrEqual(1e-6);
      return s;
    };
    // (a)
    for (const id of ['i51.6-e0.1-w45', 'i140-e0.1-w45', 'i10-e0.01-w45']) {
      // the reference by the averaging-window ruling (window.json): track windows, the noise over eight starts
      const o = fixedRuns(id).find((j) => j.h === 2.5)!, run = win('Z10a', id, 'axis'), run5 = win('Z10a', id, 'axis5');
      const span = o.span, t0 = run.W.first / 2, t1 = span - run.W.last / 2, dt = t1 - t0;
      const av = run.averages.track.first[0];
      const a = av.a, e = Math.hypot(av.ex, av.ey), i = av.i;
      const n = Math.sqrt(GMf / a ** 3), p = a * (1 - e * e), k = J2f * (RFf / p) ** 2, c = Math.cos(i);
      const first = { node: -1.5 * n * k * c * dt, angle: 0.75 * n * k * (5 * c * c - 1) * dt };
      const s0 = meanEnd(o, t0), s1 = meanEnd(o, t1);
      for (const [key, meanKey] of [['node', 'raan'], ['angle', 'argp']] as const) {
        const { change: fixedChange, noise } = eightStarts((s) => wchange(run, s, key));
        const step = Math.abs(fixedChange - wchange(run5, 0, key));
        const second = fixedChange - first[key];
        const wrapped = s1[meanKey] - s0[meanKey];
        const meanChange = wrapped + 2 * Math.PI * Math.round((fixedChange - wrapped) / (2 * Math.PI));
        const seen = Math.abs(second) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(second), 3 * noise);
        console.log(`Z10 (a) ${id} ${key}: fixed axis ${fixedChange.toExponential(6)} over ${(dt / 86400).toFixed(2)} d (noise ${noise.toExponential(2)}, 5 s step ${step.toExponential(2)}), first order ${first[key].toExponential(6)}, second-order part ${second.toExponential(4)}; mean ${meanChange.toExponential(6)}: ${seen ? `ratio to the bound ${(Math.abs(meanChange - fixedChange) / bound).toFixed(3)}` : 'not judged (under three times its noise)'}`);
        if (!seen) { notJudged.push(`${id} ${key}`); continue; }
        expect.soft(Math.abs(meanChange - fixedChange), `Z10 (a) ${id}: change of the ${key}`).toBeLessThanOrEqual(bound);
      }
    }
    // (b)
    for (const id of ['icrit-e0.4-w0', 'icrit-e0.4-w90']) {
      // the reference by the averaging-window ruling (window.json): track windows, the noise over eight starts
      const o = fixedRuns(id).find((j) => j.h === 2.5)!, run = win('Z10b', id, 'axis'), run5 = win('Z10b', id, 'axis5'), span = o.span;
      type Q = { ex: number; ey: number; i: number; e: number };
      const d = (x: Q, y: Q): Q => ({ ex: x.ex - y.ex, ey: x.ey - y.ey, i: x.i - y.i, e: x.e - y.e });
      const m0 = meanEnd(o, run.W.first / 2), m1 = meanEnd(o, span - run.W.last / 2);
      const qm = (s: { e: number; argp: number; i: number }): Q => ({ ex: s.e * Math.cos(s.argp), ey: s.e * Math.sin(s.argp), i: s.i, e: s.e });
      const mean = d(qm(m1), qm(m0));
      for (const k of ['ex', 'ey', 'i', 'e'] as const) {
        const { change: ref, noise } = eightStarts((s) => wchange(run, s, k));
        const step = Math.abs(ref - wchange(run5, 0, k));
        const seen = Math.abs(ref) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(ref), 3 * noise);
        console.log(`Z10 (b) ${id} ${k}: fixed axis ${ref.toExponential(4)} (noise ${noise.toExponential(2)}, 5 s step ${step.toExponential(2)}), mean ${mean[k].toExponential(4)}; ${seen ? `ratio to the bound ${(Math.abs(mean[k] - ref) / bound).toFixed(3)}` : 'not judged (under three times its noise)'}`);
        if (!seen) { notJudged.push(`${id} ${k}`); continue; }
        expect.soft(Math.abs(mean[k] - ref), `Z10 (b) ${id}: change of ${k}`).toBeLessThanOrEqual(bound);
      }
    }
    console.log(`Z10: not judged (under three times the noise): ${notJudged.length ? notJudged.join(', ') : 'none'}`);
  });

  // ─── Task 8: drag's turning of the eccentricity vector and its direct node rate (PA-P-propagator.md, "Task 8") ───
  // Z11, written with the source frozen at 287c81f (the review of Task 7, finding 1: these two rates were pinned by
  // nothing). By differences [with drag − without drag] over the span, the Cowell core (task8.json, make_task8.mjs:
  // the zonals alone, 20×0, which is what the mean method carries; NRLMSISE-00 at ECSS moderate; 100 kg, C_D 2.2)
  // against the mean method (j2 and j3j4 on, from the same osculating state), the change from the first track window
  // to the last (windows of one revolution of the track, the noise over eight starts, the mean method between the
  // windows' centres, as the averaging-window ruling has it). Bound: max(10 % of the change, 3 × noise); under three
  // times its noise not judged, and named. Every bound, and the estimate of how far zeroing each rate would move each
  // judged change (from the core's own track and density, not from the module), were in the report before the run:
  // (a) the turning: e cos ω and e sin ω, on a 550 km circle at 51.6° (20 m², 60 days) and a 450 km circle at 63.4°
  //     (4 m², 30 days);
  // (b) the direct node rate: the node on a polar orbit (perigee 300 km, e 0.1, ω 45°, 4 m², 10 days), where J2 turns
  //     no node and the node's indirect change (through drag's inclination change) is of the size of the direct one.
  // Amended on 2026-12-04 after a result was seen (the orchestrating session's ruling, the fourth amendment after a
  // result; PA-P-propagator.md, "Task 8: Z11 at a fine step, and the default step's limit"): the 550 km circle's e sin ω
  // failed at the default step by the step's own error, first-order in the step (measured through `meanStepLoss`). A pin
  // of a RATE is taken at a step fine enough that the step's error is well under the bound: (a) the five changes, bound
  // unchanged, with the mean method at `meanStepLoss` 0.00125; (b) at the DEFAULT step, what it delivers: each component
  // of the eccentricity vector within 10 % of the LENGTH of the vector's change on that orbit, the node as in (a)'s rule.
  it('Z11: drag\'s turning of the eccentricity vector and its direct node rate, [drag − no drag], the mean method against the Cowell core', { timeout: 300_000 }, () => {
    type Avg = Record<string, number>;
    const K8 = task8 as unknown as { epoch: Jd2; jobs: { id: string; drag: boolean; area: number; r0: number[]; v0: number[]; W: { first: number; ends: Record<string, number> }; averages: { first: Avg[]; ends: Record<string, Avg[]> } }[] };
    const CASES: { id: string; days: number; keys: ('ex' | 'ey' | 'node')[] }[] = [
      { id: 'c550-i51.6-A20', days: 60, keys: ['ex', 'ey'] },
      { id: 'c450-i63.4-A4', days: 30, keys: ['ex', 'ey'] },
      { id: 'polar-e0.1-hp300-w45-A4', days: 10, keys: ['node'] },
    ];
    const notJudged: string[] = [];
    for (const c of CASES) {
      const withDrag = K8.jobs.find((j) => j.id === c.id && j.drag)!, without = K8.jobs.find((j) => j.id === c.id && !j.drag)!;
      const end = String(c.days), span = c.days * 86400;
      const change = (j: typeof withDrag, k: number, key: string) => {
        const d = j.averages.ends[end][k][key] - j.averages.first[k][key];
        return key === 'node' ? wrapA(d) : d;
      };
      const mean = (j: typeof withDrag, meanStepLoss?: number) => {
        const at = (t: number) => {
          const res = propagate(v3(j.r0), v3(j.v0), K8.epoch, {
            method: 'mean', state: 'osculating', duration: t, samples: 30, spacecraft: { mass: 100, area: j.area, cd: 2.2, cr: 1.3 },
            ...(meanStepLoss === undefined ? {} : { meanStepLoss }),
            forces: { j2: true, j3j4: true, drag: j.drag, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
          });
          const s = res.samples[res.samples.length - 1];
          expect(Math.abs(s.t - t), `Z11 ${c.id}: the last sample is at ${t} s`).toBeLessThanOrEqual(1e-6);
          return { ex: s.e * Math.cos(s.argp), ey: s.e * Math.sin(s.argp), node: s.raan };
        };
        const a = at(j.W.first / 2), b = at(span - j.W.ends[end] / 2);
        return { ex: b.ex - a.ex, ey: b.ey - a.ey, node: wrapA(b.node - a.node) };
      };
      const FINE = 0.00125;
      const fd = mean(withDrag, FINE), fn = mean(without, FINE), dd = mean(withDrag), dn = mean(without);
      const pick = (p: typeof fd, q: typeof fd, key: 'ex' | 'ey' | 'node') => (key === 'node' ? wrapA(p.node - q.node) : p[key] - q[key]);
      // the length of the Cowell side's change of the eccentricity vector (for (b))
      const length = Math.hypot(change(withDrag, 0, 'ex') - change(without, 0, 'ex'), change(withDrag, 0, 'ey') - change(without, 0, 'ey'));
      for (const key of c.keys) {
        const { change: cow, noise } = eightStarts((k) => change(withDrag, k, key) - change(without, k, key));
        const fine = pick(fd, fn, key), dflt = pick(dd, dn, key);
        const seen = Math.abs(cow) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(cow), 3 * noise);
        const boundDefault = key === 'node' ? bound : 0.1 * length;
        console.log(`Z11 ${c.id} ${key} over ${c.days} d: Cowell ${cow.toExponential(4)} (noise ${noise.toExponential(2)}); (a) at meanStepLoss ${FINE}: mean ${fine.toExponential(4)}, ${seen ? `ratio to the bound ${(Math.abs(fine - cow) / bound).toFixed(3)}` : 'not judged (under three times its noise)'}; (b) at the default step: mean ${dflt.toExponential(4)}, ratio to ${key === 'node' ? 'the same bound' : `10 % of the vector's change (${boundDefault.toExponential(2)})`} ${(Math.abs(dflt - cow) / boundDefault).toFixed(3)}`);
        if (!seen) { notJudged.push(`${c.id} ${key}`); continue; }
        expect.soft(Math.abs(fine - cow), `Z11 (a) ${c.id}: drag's change of ${key} at a fine step`).toBeLessThanOrEqual(bound);
        expect.soft(Math.abs(dflt - cow), `Z11 (b) ${c.id}: drag's change of ${key} at the default step`).toBeLessThanOrEqual(boundDefault);
      }
    }
    console.log(`Z11: not judged (under three times the noise): ${notJudged.length ? notJudged.join(', ') : 'none'}`);
  });

  // P8 (ruling of the orchestrating session, 2026-12-03, recorded before the held-out lifetimes are opened): the
  // spread over the eight first-revolution states is bounded at 1.0 %, not the plan's 0.5 % (the reason of P5's
  // amendment); the first bound, 3 % plus PA-R's bound for the Cowell method, is unchanged.
  // Opened once, in Task 8, with the source frozen at 287c81f (PA-P-propagator.md, "Task 8", Part 2; written there
  // before the run): PA-R's independent lifetimes (tests/fixtures/astro/drag/orekit-drag.json, Orekit 13.1.9 with the
  // field to 20×20, the Sun, the Moon and NRLMSISE-00), the mean method at its default step from each object's stored
  // TEME state (j2, j3j4 and drag; the fixture's activity and spacecraft): within 3 % of Orekit's lifetime plus PA-R's
  // bound for the Cowell method on that object; and from the eight stored first-revolution states (GCRF, turned to TEME
  // by the core with the fixture's hourly Earth orientation), each lifetime counted from the first instant: the spread
  // (largest − smallest) / mean within 1.0 %.
  it('P8: the mean method against PA-R\'s independent lifetimes, within 3 % plus PA-R\'s bound for the Cowell method; spread over the first revolution within 1.0 %', { timeout: 300_000 }, () => {
    const R = dragReference as unknown as {
      epoch: { utcJd: Jd2 }; activity: { f107: number; f107a: number; ap: number }; eop: { step: number; dut1: number[]; xp: number[]; yp: number[] };
      lifetimes: { name: string; spacecraft: { mass: number; dragArea: number; cd: number }; teme: number[]; lifetime: number; firstRevolution: { times: number[]; states: number[][] } }[];
    };
    // PA-R's bound for the Cowell method on each object (tests/astro-propagate-drag.test.ts, LIFETIME_BOUNDS, s)
    const COWELL_BOUND: Record<string, number> = { L05: 5508.2, L28: 5510.9, L52: 5516.9, L98: 5520.0, E02: 5522.2 };
    expect(R.lifetimes.map((o) => o.name)).toEqual(['L05', 'L28', 'L52', 'L98', 'E02']);
    const t0 = R.epoch.utcJd;
    const eop: EopAt = (utc) => {
      const k0 = ((utc.a - t0.a) + (utc.b - t0.b)) * 86400 / R.eop.step;
      const n = R.eop.dut1.length;
      const k = Math.min(Math.max(Math.floor(k0), 0), n - 2);
      const u = Math.min(Math.max(k0 - k, 0), 1);
      const lin = (x: number[]) => x[k] + u * (x[k + 1] - x[k]);
      return { dut1: lin(R.eop.dut1), xp: lin(R.eop.xp), yp: lin(R.eop.yp) };
    };
    const activity = { f107: R.activity.f107, f107a: R.activity.f107a, ap: R.activity.ap };
    const meanLifetime = (o: (typeof R.lifetimes)[number], r: V3, v: V3, epoch: Jd2) => propagate(r, v, epoch, {
      method: 'mean', state: 'osculating', duration: 365 * 86400,
      forces: { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity },
      spacecraft: { mass: o.spacecraft.mass, area: o.spacecraft.dragArea, cd: o.spacecraft.cd, cr: 1.3 },
    }).lifetime;
    for (const o of R.lifetimes) {
      const got = meanLifetime(o, v3(o.teme.slice(0, 3)), v3(o.teme.slice(3, 6)), t0);
      expect(got, `P8 ${o.name}: comes down`).not.toBeNull();
      const bound = 0.03 * o.lifetime + COWELL_BOUND[o.name];
      const off = got! - o.lifetime;
      console.log(`P8 ${o.name}: Orekit ${(o.lifetime / 86400).toFixed(4)} d, mean ${(got! / 86400).toFixed(4)} d: ${(100 * off / o.lifetime).toFixed(3)} % (${(off / 86400).toFixed(4)} d), bound ${(bound / 86400).toFixed(4)} d (3 % + ${COWELL_BOUND[o.name]} s); ratio to the bound ${(Math.abs(off) / bound).toFixed(3)}`);
      expect.soft(Math.abs(off), `P8 ${o.name}: lifetime`).toBeLessThanOrEqual(bound);
      // the spread over the eight first-revolution states
      const ends = o.firstRevolution.times.map((t, k) => {
        const s = o.firstRevolution.states[k];
        const utc = { a: t0.a, b: t0.b + t / 86400 };
        const teme = gcrfToTemeState({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } }, utc, eop);
        if (k === 0) console.log(`P8 ${o.name}: the first state turned to TEME by the core, against the fixture's TEME state: ${Math.hypot(teme.r.x - o.teme[0], teme.r.y - o.teme[1], teme.r.z - o.teme[2]).toExponential(2)} m`);
        const life = meanLifetime(o, [teme.r.x, teme.r.y, teme.r.z], [teme.v.x, teme.v.y, teme.v.z], utc);
        expect(life, `P8 ${o.name} at ${t.toFixed(0)} s: comes down`).not.toBeNull();
        return t + life!;
      });
      const mean = ends.reduce((p, q) => p + q, 0) / ends.length;
      const spread = (Math.max(...ends) - Math.min(...ends)) / mean;
      console.log(`P8 ${o.name}: from the eight first-revolution states ${ends.map((x) => (x / 86400).toFixed(3)).join(', ')} d; spread ${(100 * spread).toFixed(3)} %`);
      expect.soft(spread, `P8 ${o.name}: spread`).toBeLessThanOrEqual(0.01);
    }
  });
  // ─── Task 9: the acceptance of the repair of the stall under very strong drag (PA-P-propagator.md, "Task 9: the
  // stall is this package's own (not on main); the acceptance of its repair") ───────────────────────────────────
  // Written before the repair, every bound in the report first. Under very strong drag the mean method's midpoint step
  // (this package's, Task 2) can land below the re-entry line, where the density is nil, and the step then does
  // nothing: the run stalls just above the line. Main's plain forward step does not stall. The checks, at the method's
  // DEFAULT step unless said:
  // (a) the fourteen cases of strongdrag.json (make_strongdrag.mjs: a 600 km circle at 0.5°, 28.5°, 51.6° and 98°,
  //     0.3, 1 and 3 m²/kg; the Task 8 re-review's two stalled cases, e 0.0005): within 3 % of the Cowell method; at
  //     most STEP_CEILING_A (700) steps; every sample physical (finite, 0 ≤ e < 1, a above the Earth's radius), the last one
  //     included;
  // (b) the end of the run: the last sample is the point of re-entry, so its perigee height lies at the method's
  //     re-entry line (`REENTRY_ALTITUDE`, the public contract: "both stop when the perigee is below REENTRY_ALTITUDE";
  //     heights a radius less 6,378,137 m, as the samples' `perigeeAlt`), at most REENTRY_BELOW under it and never
  //     above; on the fourteen and on P4's six orbits under ECSS moderate activity;
  // (c) a scan with the mean method alone: inclinations 0°, 0.5°, 2°, 5°, 15°; 400, 500, 600, 700 km; 1, 2, 3 m²/kg;
  //     e 0, 0.0005, 0.005 (180 orbits): the default step's lifetime within 2 % of the half step's, at most STEP_CEILING
  //     steps, every sample physical.
  // A stall must fail fast, not run for minutes: each run is one year at most and is stopped through `onProgress`
  // (return false) at the first call after GUARD_MS of wall time; a run so stopped has no lifetime and fails.
  const STEP_CEILING = 2000;
  // (a)'s ceiling, tightened after the review of the repair (PA-P-propagator.md, "Task 9: the pins after the review"):
  // 1.5 times the most the fourteen need with the repair (461), rounded up. A step rule without its 60 s floor takes
  // 1,245 to 1,328 here, so its removal fails; a legitimate change of the step rule by tens of per cent does not.
  const STEP_CEILING_A = 700;
  const REENTRY_BELOW = 5e3;
  const GUARD_MS = 2000;
  const EARTH_RADIUS = 6378137;
  const physicalSamples = (res: PropagationResult) => res.samples.every((x) => Number.isFinite(x.a) && Number.isFinite(x.e) && x.e >= 0 && x.e < 1 && x.a > EARTH_RADIUS);
  const guarded = (r: V3, v: V3, epoch: Jd2, area: number, extra: { meanStepLoss?: number; samples?: number } = {}): PropagationResult & { stopped: boolean } => {
    const t0 = performance.now();
    let stopped = false;
    const res = propagate(r, v, epoch, {
      method: 'mean', state: 'osculating', duration: 365.25 * 86400, ...extra,
      spacecraft: { mass: 100, area, cd: 2.2, cr: 1.3 },
      forces: { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
      onProgress: () => { if (performance.now() - t0 > GUARD_MS) { stopped = true; return false; } return true; },
    });
    return { ...res, stopped };
  };
  const endHeight = (res: PropagationResult) => res.samples[res.samples.length - 1].perigeeAlt;

  it('Z12 (a), (b): the mean method under very strong drag against the Cowell method, and the end of the run at the re-entry line', { timeout: 600_000 }, () => {
    const S = strongDrag as unknown as { epoch: Jd2; cases: { id: string; area: number; r0: number[]; v0: number[]; lifetime: number; mean?: { duration: number; samples: number } }[] };
    expect(S.cases).toHaveLength(14);
    const fails: string[] = [];
    for (const c of S.cases) {
      const res = guarded(v3(c.r0), v3(c.v0), S.epoch, c.area, c.mean ? { samples: c.mean.samples } : {});
      const off = res.lifetime === null ? null : res.lifetime / c.lifetime - 1;
      const h = endHeight(res);
      console.log(`Z12 (a) ${c.id}: Cowell ${(c.lifetime / 86400).toFixed(3)} d, mean ${res.lifetime === null ? `not down${res.stopped ? ' (stopped by the guard)' : ''}` : `${(res.lifetime / 86400).toFixed(3)} d (${(100 * off!).toFixed(2)} %)`}, ${res.steps} steps, samples ${physicalSamples(res) ? 'physical' : 'NOT all physical'}; (b) last perigee height ${(h / 1e3).toFixed(3)} km`);
      if (off === null || Math.abs(off) > 0.03) fails.push(`(a) ${c.id}: lifetime ${off === null ? 'none' : `${(100 * off).toFixed(2)} %`}`);
      if (res.steps > STEP_CEILING_A) fails.push(`(a) ${c.id}: ${res.steps} steps (ceiling ${STEP_CEILING_A})`);
      if (!physicalSamples(res)) fails.push(`(a) ${c.id}: a sample not physical`);
      if (!(h <= REENTRY_ALTITUDE && h >= REENTRY_ALTITUDE - REENTRY_BELOW)) fails.push(`(b) ${c.id}: last perigee height ${(h / 1e3).toFixed(3)} km`);
    }
    for (const o of P4.filter((x) => x.activity === 'moderate')) {
      const res = run(o, 'mean', 'osculating');
      const h = endHeight(res);
      console.log(`Z12 (b) ${o.id}: lifetime ${days(res.lifetime)}, last perigee height ${(h / 1e3).toFixed(3)} km`);
      if (res.lifetime === null || !(h <= REENTRY_ALTITUDE && h >= REENTRY_ALTITUDE - REENTRY_BELOW)) fails.push(`(b) ${o.id}: last perigee height ${(h / 1e3).toFixed(3)} km`);
    }
    console.log(`Z12 (a), (b): ${fails.length} failing: ${fails.join('; ') || 'none'}`);
    expect(fails).toEqual([]);
  });

  it('Z12 (c): a scan of very strong drag near the equator, the mean method alone: the default step against the half step', { timeout: 900_000 }, () => {
    const DEG = Math.PI / 180;
    const fails: string[] = [];
    let n = 0;
    const t0 = performance.now();
    for (const iDeg of [0, 0.5, 2, 5, 15]) for (const hp of [400e3, 500e3, 600e3, 700e3]) for (const am of [1, 2, 3]) for (const e of [0, 0.0005, 0.005]) {
      const { r, v } = stateAt({ a: (EARTH_RADIUS + hp) / (1 - e), e, i: iDeg * DEG, raan: 0, argp: 0, M: 0 }, 0);
      const epoch = { a: 2460389.5, b: 0.5 };
      const d = guarded(r, v, epoch, 100 * am), h = guarded(r, v, epoch, 100 * am, { meanStepLoss: 0.0025 });
      n++;
      const id = `i${iDeg} ${hp / 1e3} km ${am} m²/kg e${e}`;
      const what: string[] = [];
      if (d.lifetime === null || h.lifetime === null) what.push(`not down (default${d.stopped ? ', stopped' : ''} ${d.lifetime === null ? 'none' : (d.lifetime / 86400).toFixed(3)}, half${h.stopped ? ', stopped' : ''} ${h.lifetime === null ? 'none' : (h.lifetime / 86400).toFixed(3)})`);
      else if (Math.abs(d.lifetime / h.lifetime - 1) > 0.02) what.push(`default ${(d.lifetime / 86400).toFixed(3)} d against half ${(h.lifetime / 86400).toFixed(3)} d`);
      if (d.steps > STEP_CEILING) what.push(`${d.steps} steps`);
      if (!physicalSamples(d)) what.push(`a sample not physical (last perigee ${(endHeight(d) / 1e3).toFixed(1)} km)`);
      if (what.length) fails.push(`${id}: ${what.join(', ')}`);
    }
    console.log(`Z12 (c): ${n} orbits, ${((performance.now() - t0) / 1000).toFixed(0)} s; ${fails.length} failing`);
    for (const f of fails) console.log(`Z12 (c) ${f}`);
    expect(fails).toEqual([]);
  });
  // Z12 (d), after the review of the repair: the bisection's SECOND way out. On an eccentric orbit just above the line
  // under strong drag the perigee's rate can halve within half a step, so the step is cut short and the run moves on by
  // a shorter step. The public options cannot show which way a run takes; this family is the reviewer's description
  // (e 0.1 to 0.3, perigee 100 m and 1 km above the line, 0°, 0.5° and 180°, 1 and 100 m²/kg; and one very eccentric
  // case, e 0.98, 283 m above, 28.5°, 218 m²/kg), from mean elements (state 'mean', so the perigee is as given). By the
  // reviewer's instrumented copy of the repair, five of the 37 take the second way (once to 136 times). Asserted: the run
  // ends with a lifetime, every sample physical, the last perigee height in the 115 to 120 km band, at most
  // STEP_CEILING_A steps; and against the Cowell method (the front's, from the same mean state, `untilDown`: the body at
  // 60 km), which these orbits reach within their first revolution: 0 < mean ≤ Cowell, since the perigee must cross the
  // 120 km line before the body comes down to 60 km. A bound in per cent between two different events of a
  // sub-revolution descent means nothing; their order does.
  it('Z12 (d): eccentric starts just above the line under strong drag (the bisection\'s second way out)', { timeout: 300_000 }, () => {
    const DEG = Math.PI / 180;
    const epoch = { a: 2460389.5, b: 0.5 };
    const family: { e: number; above: number; iDeg: number; am: number }[] = [];
    for (const e of [0.1, 0.2, 0.3]) for (const above of [100, 1000]) for (const iDeg of [0, 0.5, 180]) for (const am of [1, 100]) family.push({ e, above, iDeg, am });
    family.push({ e: 0.98, above: 283, iDeg: 28.5, am: 218 });
    const fails: string[] = [];
    for (const c of family) {
      const { r, v } = stateAt({ a: (EARTH_RADIUS + REENTRY_ALTITUDE + c.above) / (1 - c.e), e: c.e, i: c.iDeg * DEG, raan: 0, argp: 0, M: 0 }, 0);
      const common = {
        duration: 60 * 86400, spacecraft: { mass: 100, area: 100 * c.am, cd: 2.2, cr: 1.3 },
        forces: { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
      };
      const t0 = performance.now();
      let stopped = false;
      const m = propagate(r, v, epoch, { method: 'mean', state: 'mean', ...common, onProgress: () => { if (performance.now() - t0 > GUARD_MS) { stopped = true; return false; } return true; } });
      const cw = propagate(r, v, epoch, { method: 'cowell', state: 'mean', ...common, untilDown: true });
      const h = endHeight(m);
      const id = `e${c.e} +${c.above} m i${c.iDeg} ${c.am} m²/kg`;
      console.log(`Z12 (d) ${id}: mean ${m.lifetime === null ? `not down${stopped ? ' (stopped)' : ''}` : `${m.lifetime.toFixed(1)} s`}, ${m.steps} steps, samples ${physicalSamples(m) ? 'physical' : 'NOT all physical'}, last perigee ${(h / 1e3).toFixed(4)} km; Cowell (body at 60 km) ${cw.lifetime === null ? 'up' : `${cw.lifetime.toFixed(0)} s`}`);
      const what: string[] = [];
      if (m.lifetime === null) what.push('no lifetime');
      if (!physicalSamples(m)) what.push('a sample not physical');
      if (!(h <= REENTRY_ALTITUDE && h >= REENTRY_ALTITUDE - REENTRY_BELOW)) what.push(`last perigee ${(h / 1e3).toFixed(4)} km`);
      if (m.steps > STEP_CEILING_A) what.push(`${m.steps} steps`);
      if (cw.lifetime === null) what.push('Cowell not down');
      else if (m.lifetime !== null && !(m.lifetime > 0 && m.lifetime <= cw.lifetime)) what.push(`mean ${m.lifetime.toFixed(1)} s not in (0, Cowell ${cw.lifetime.toFixed(0)} s]`);
      if (what.length) fails.push(`${id}: ${what.join(', ')}`);
    }
    console.log(`Z12 (d): ${family.length} starts, ${fails.length} failing: ${fails.join('; ') || 'none'}`);
    expect(fails).toEqual([]);
  });

  // Z12 (e), a record of the method's contract at the edges, as the implementer's report states it (Task 9, the repair)
  // and the review confirmed: a start whose perigee is under the line is down at the epoch (lifetime 0, exactly one
  // sample); a start whose semi-major axis is under the Earth's radius has no lifetime; a start that is no ellipse
  // (e ≥ 1) returns one sample and no lifetime; none throws. A change of any of these fails here and must be recorded.
  it('Z12 (e): the mean method at the edges (a record of today\'s contract)', () => {
    const DEG = Math.PI / 180;
    const epoch = { a: 2460389.5, b: 0.5 };
    const go = (r: V3, v: V3, state: 'mean' | 'osculating') => propagate(r, v, epoch, {
      method: 'mean', state, duration: 30 * 86400, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 },
      forces: { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
    });
    const under = stateAt({ a: EARTH_RADIUS + 100e3, e: 0, i: 51.6 * DEG, raan: 0, argp: 0, M: 0 }, 0);
    const inside = stateAt({ a: 6_000_000, e: 0, i: 51.6 * DEG, raan: 0, argp: 0, M: 0 }, 0);
    const hyperbola = { r: [7_000_000, 0, 0] as V3, v: [0, 12_000, 0] as V3 };
    const cases: [string, () => PropagationResult, (res: PropagationResult) => void][] = [
      ['perigee under the line (100 km circle)', () => go(under.r, under.v, 'mean'), (res) => { expect(res.lifetime).toBe(0); expect(res.samples).toHaveLength(1); }],
      ['semi-major axis under the Earth\'s radius (6,000 km)', () => go(inside.r, inside.v, 'mean'), (res) => { expect(res.lifetime).toBeNull(); }],
      ['no ellipse (7,000 km at 12 km/s), state mean', () => go(hyperbola.r, hyperbola.v, 'mean'), (res) => { expect(res.samples).toHaveLength(1); expect(res.lifetime).toBeNull(); }],
      ['no ellipse (7,000 km at 12 km/s), state osculating', () => go(hyperbola.r, hyperbola.v, 'osculating'), (res) => { expect(res.samples).toHaveLength(1); expect(res.lifetime).toBeNull(); }],
    ];
    for (const [name, call, check] of cases) {
      let res: PropagationResult | undefined;
      expect(() => { res = call(); }, `Z12 (e) ${name}: does not throw`).not.toThrow();
      console.log(`Z12 (e) ${name}: lifetime ${res!.lifetime}, ${res!.samples.length} sample(s), ${res!.steps} steps`);
      check(res!);
    }
  });
});
