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
 *
 * Seconds, metres, metres per second, radians.
 */
import { describe, expect, it } from 'vitest';
import { ECSS_LEVELS, propagate, propagateCowell, type ForceModel, type PropagationResult, type V3 } from '../src/astro/propagate';
import { jd2, type Jd2 } from '../src/astro/base/time';
import { measuredActivity } from '../src/orbit/solar-activity';
import HISTORY from '../src/data/solar-daily.json';
import nature from './fixtures/astro/propagate/nature.json';
import lifetimes from './fixtures/astro/propagate/lifetimes.json';
import critical from './fixtures/astro/propagate/critical.json';
import zonals from './fixtures/astro/propagate/zonals.json';
import j2second from './fixtures/astro/propagate/j2second.json';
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
  // Z3, on the same runs: the force is conservative, so the mean semi-major axis after 30 days equals its start within 1 m.
  it('Z2 and Z3: the zonals by differences over 30 days, and the semi-major axis kept', { timeout: 300_000 }, () => {
    const Z = zonals as unknown as { epoch: Jd2; z2: { id: string; r0: number[]; v0: number[]; period: number; averages: Record<string, { node: number; i: number; ex: number; ey: number }> }[] };
    expect(Z.z2.map((o) => o.id)).toEqual(['e0.02-hp350-i51.6-w90', 'e0.05-hp300-i63.4-w45', 'e0.001-a700-i98.19-w90']);
    const END = 30 * 86400;
    const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    const notJudged: string[] = [];
    for (const o of Z.z2) {
      const inc = (name: string) => {
        const p = o.averages[`20x0 ${name}`], q = o.averages[`2x0 ${name}`];
        return { node: wrap(p.node - q.node), i: p.i - q.i, ex: p.ex - q.ex, ey: p.ey - q.ey };
      };
      const change = (last: string, first: string) => {
        const p = inc(last), q = inc(first);
        return { node: p.node - q.node, i: p.i - q.i, ex: p.ex - q.ex, ey: p.ey - q.ey };
      };
      const cow = change('end', 'first'), moved = change('end+', 'first+');
      const T = o.period;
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
      // the mean method over the Cowell change's span: from T/2 to 30 d − T/2
      const at = (j3j4: boolean) => {
        const a = endOf(meanRun(j3j4, T / 2), T / 2), b = endOf(meanRun(j3j4, END - T / 2), END - T / 2);
        return { node: wrap(b.node - a.node), i: b.i - a.i, ex: b.ex - a.ex, ey: b.ey - a.ey };
      };
      const on = at(true), off = at(false);
      const mean = { node: wrap(on.node - off.node), i: on.i - off.i, ex: on.ex - off.ex, ey: on.ey - off.ey };
      const onRun = meanRun(true, END);
      for (const k of ['node', 'i', 'ex', 'ey'] as const) {
        const noise = Math.abs(cow[k] - moved[k]);
        const seen = Math.abs(cow[k]) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(cow[k]), 3 * noise);
        console.log(`Z2 ${o.id} ${k}: Cowell ${cow[k].toExponential(4)} (noise ${noise.toExponential(2)}${seen ? '' : ', not judged'}), mean ${mean[k].toExponential(4)}: ${(mean[k] - cow[k]).toExponential(3)} against ${bound.toExponential(2)}`);
        if (!seen) { notJudged.push(`${o.id} ${k}`); continue; }
        console.log(`Z2 ${o.id} ${k}: ratio to the bound ${(Math.abs(mean[k] - cow[k]) / bound).toFixed(3)}`);
        expect.soft(Math.abs(mean[k] - cow[k]), `Z2 ${o.id}: change of ${k}`).toBeLessThanOrEqual(bound);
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
  it('Z7: J2\'s second-order rates over 60 days, the mean method against the Cowell core at 2×0', { timeout: 300_000 }, () => {
    const J = j2second as unknown as { epoch: Jd2; span: number; z7: { id: string; r0: number[]; v0: number[]; period: number; averages: Record<string, { ex: number; ey: number; i: number; rp: number }>; fixedAxis: { averages: Record<string, { ex: number; ey: number; i: number; rp: number }> } }[] };
    expect(J.z7.map((o) => o.id)).toEqual(['crit-e0.05-w45', 'crit-e0.1-w45', 'crit-e0.2-w45', 'crit-e0.2-w135', 'crit-e0.2-w90', 'ctrl-i51.6-e0.1-w45', 'ctrl-i98-e0.02-w45']);
    type Q = { ex: number; ey: number; i: number; rp: number; e: number };
    const notJudged: string[] = [];
    for (const o of J.z7) {
      const diff = (p: Q, r: Q): Q => ({ ex: p.ex - r.ex, ey: p.ey - r.ey, i: p.i - r.i, rp: p.rp - r.rp, e: p.e - r.e });
      const changes = (av: Record<string, { ex: number; ey: number; i: number; rp: number }>) => {
        const q = (n: string): Q => ({ ...av[n], e: Math.hypot(av[n].ex, av[n].ey) });
        return { change: diff(q('last'), q('first')), moved: diff(q('last+'), q('first+')) };
      };
      const core = changes(o.averages), axis = changes(o.fixedAxis.averages);
      const cow = core.change, moved = core.moved;
      const T = o.period;
      const endAt = (t: number): Q => {
        const res = propagate(v3(o.r0), v3(o.v0), J.epoch, {
          method: 'mean', state: 'osculating', duration: t, samples: 30, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 },
          forces: { j2: true, j3j4: false, drag: false, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
        });
        const s = res.samples[res.samples.length - 1];
        expect(Math.abs(s.t - t), `Z7 ${o.id}: the last sample is at ${t} s`).toBeLessThanOrEqual(1e-6);
        return { ex: s.e * Math.cos(s.argp), ey: s.e * Math.sin(s.argp), i: s.i, rp: s.a * (1 - s.e), e: s.e };
      };
      const mean = diff(endAt(J.span - T / 2), endAt(T / 2));
      const judged = o.id.startsWith('crit-');
      for (const k of ['ex', 'ey', 'i', 'rp', 'e'] as const) {
        // the inclination against the fixed axis, everything else against the core
        const ref = k === 'i' ? axis.change : cow, refMoved = k === 'i' ? axis.moved : moved;
        const noise = Math.abs(ref[k] - refMoved[k]);
        const seen = Math.abs(ref[k]) >= 3 * noise;
        const bound = Math.max(0.1 * Math.abs(ref[k]), 3 * noise);
        const ratio = Math.abs(mean[k] - ref[k]) / bound;
        console.log(`Z7 ${o.id} ${k}: ${k === 'i' ? `fixed axis ${ref[k].toExponential(4)} (core ${cow[k].toExponential(4)})` : `Cowell ${ref[k].toExponential(4)}`} (noise ${noise.toExponential(2)}), mean ${mean[k].toExponential(4)}; ${judged ? (seen ? `ratio to the bound ${ratio.toFixed(3)}` : 'not judged (under three times its noise)') : 'control, printed'}`);
        if (!judged) continue;
        if (!seen) { notJudged.push(`${o.id} ${k}`); continue; }
        // the fixed axis's right to stand: on the frame-independent changes it agrees with the core within the core's bound
        if (k === 'rp' || k === 'e') {
          expect(Math.abs(axis.change[k] - cow[k]), `Z7 ${o.id}: the fixed-axis reference agrees with the core in ${k}`).toBeLessThanOrEqual(bound);
        }
        expect.soft(Math.abs(mean[k] - ref[k]), `Z7 ${o.id}: change of ${k}`).toBeLessThanOrEqual(bound);
      }
    }
    console.log(`Z7: not judged (under three times the noise): ${notJudged.length ? notJudged.join(', ') : 'none'}`);
  });

  // Z8: lifetimes near the critical inclination at e = 0.1 and 0.2, both methods with the field beyond J2 on, 100 kg,
  // C_D 2.2, ECSS moderate, the areas the reviewer chose for 0.5 to 7 years: within 3 % each, as Z1. The two J2-alone
  // rows are the pre-check of how much of today's miss is J2's own: printed, not asserted.
  it('Z8: the mean method near the critical inclination at e = 0.1 and 0.2, against the Cowell method, within 3 %', { timeout: 300_000 }, () => {
    const J = j2second as unknown as { epoch: Jd2; duration: number; z8: { id: string; j3j4: boolean; spacecraft: Orbit['spacecraft']; r0: number[]; v0: number[]; cowell: { lifetime: number | null } }[] };
    expect(J.z8).toHaveLength(15);
    for (const o of J.z8) {
      expect(o.cowell.lifetime, `Z8 ${o.id}: Cowell comes down`).not.toBeNull();
      const res = propagate(v3(o.r0), v3(o.v0), J.epoch, {
        method: 'mean', state: 'osculating', duration: J.duration, spacecraft: { ...o.spacecraft },
        forces: { j2: true, j3j4: o.j3j4, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
      });
      const off = res.lifetime === null ? Number.NaN : res.lifetime / o.cowell.lifetime! - 1;
      console.log(`Z8 ${o.id}${o.j3j4 ? '' : ' (J2 alone, printed)'}: Cowell ${days(o.cowell.lifetime)}, mean ${days(res.lifetime)}: ${(100 * off).toFixed(2)} %`);
      if (!o.j3j4) continue;
      expect.soft(Math.abs(off), `Z8 ${o.id}`).toBeLessThanOrEqual(0.03);
    }
  });

  // P8 (ruling of the orchestrating session, 2026-12-03, recorded before the held-out lifetimes are opened): the
  // spread over the eight first-revolution states is bounded at 1.0 %, not the plan's 0.5 % (the reason of P5's
  // amendment); the first bound, 3 % plus PA-R's bound for the Cowell method, is unchanged.
  it.todo('P8 (PA-R\'s package): the mean method from each stored osculating state of PA-R\'s independent lifetimes, within 3 % plus PA-R\'s bound for the Cowell method on that orbit; its fixture comes from PA-R');
});
