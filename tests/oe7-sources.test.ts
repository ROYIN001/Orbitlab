/**
 * What Phase 3 left (docs/development/plan/S20-3B-followup.md, section 4): an uncertainty that starts from an orbit
 * OE-8 fitted (rows F1 to F3) or from a conjunction message (M1 to M3), and drag as a fitted value in the job.
 */
import { describe, expect, it, vi } from 'vitest';
import { framesAt } from '../src/astro/base/frames';
import { fromGcrf } from '../src/astro/tools/views';
import { carryCovariance } from '../src/astro/tools/covariance';
import { carryWithDrag } from '../src/astro/tools/drag';
import { ECSS_LEVELS } from '../src/astro/base/activity';
import { propagateCowell } from '../src/astro/propagate/core';
import { jd2 } from '../src/astro/base/time';
import { cdmProbability, messageStart, parseCdm } from '../src/orbit/cdm';
import { type DetermineRequest, type Determination, determineOrbit, exampleObservations } from '../src/orbit/oe-determine';
import { type FittedStart, type UncertaintyRequest, carryUncertainty, messageState } from '../src/orbit/oe-uncertainty';
import { parseTleFile } from '../src/orbit/tle';
import ISS from './fixtures/gp/iss.tle?raw';
import { idOf, usable } from '../src/ui/orbit/oe8/answer';
import { dragTold } from '../src/orbit/oe-determine-data';
import { rswBasis } from '../src/astro/base/frames';
import { dragUntold, exact, shownTone } from '../src/ui/orbit/oe8/verdict';
import { requestOf } from '../src/ui/orbit/oe7/request';

// The longest case takes under 30 s here, and a slow CI runner three times as long.
vi.setConfig({ testTimeout: 120_000 });

const el = parseTleFile(ISS).sets[0];
const jd = el.jdEpoch + el.jdEpochFrac + 0.1;
const forces = { el, jd, table: null, degree: 2, sun: false, moon: false, radiation: false, drag: true };
type Done = Extract<Determination, { status: 'done' }>;
const relative = (a: number, b: number) => Math.abs(a / b - 1);
const go = () => {};

/** A day's angles and ranges of the station flown with some area; the fits below assume 0.01 m²/kg. */
const table = (ratio: number) => exampleObservations({ kind: 'observations', ...forces, ratio, site: { name: 'Bangkok', lat: 13.736, lon: 100.523, height: 10 }, kinds: ['azel', 'range'], hours: 24, apparent: false, seed: 1 }).text;
const text = table(0.05);
const ask = (more: Partial<DetermineRequest>): Done => {
  const d = determineOrbit({ kind: 'determine', ...forces, ratio: 0.01, carry: true, source: { kind: 'table', text, apparent: false }, ...more });
  if (d.status !== 'done') throw Error('no fit');
  return d;
};
const d = ask({ fitDrag: true });
const carry = (first: UncertaintyRequest['first'], more: Partial<UncertaintyRequest> = {}) =>
  carryUncertainty({ kind: 'uncertainty', ...forces, ratio: 0.01, hours: 6, first, ...more }, go);

describe('the drag found from a table of angles and ranges', () => {
  it('G4 in the job: five times the drag assumed is found within 4 sigma, and the answer can be started from', () => {
    const { b, sigma } = d.carry!.drag!;
    expect(Math.abs(b - 0.11)).toBeLessThan(4 * sigma);
    expect(b).toBeGreaterThan(2 * sigma);
    expect(d.rms).toBeLessThan(1.3);
    expect(shownTone(d)).toBe('');
    expect(usable(d)).toMatchObject({ r: d.r, v: d.v, start: d.carry!.start, epoch: d.epoch });
  });

  it('names a mistyped row when the drag is fitted too', () => {
    const lines = text.trim().split('\n'), at = lines.length - 5, row = lines[at].split(' ');
    row[3] = String(Number(row[3]) + (row[2] === 'range' ? 100 : 5));
    const wrong = ask({ fitDrag: true, source: { kind: 'table', text: [...lines.slice(0, at), row.join(' '), ...lines.slice(at + 1)].join('\n'), apparent: false } });
    const odd = wrong.residuals[wrong.odd!];
    expect([odd.utc, odd.kind]).toEqual([row[0].replace('Z', ''), row[2]]);
  });

  it('keeps each object its own answer', () => {
    expect(idOf(el)).toBe(el.satnum);
    expect(idOf({ ...el, satnum: 99999 as typeof el.satnum })).not.toBe(idOf(el));
    expect(idOf({ ...el, satnum: 0 as typeof el.satnum, intldesg: '26001A' })).toBe('26001A');
  });

  it('without the option the answer has no drag, and the option needs a flight with drag', () => {
    const plain = ask({});
    expect(plain.carry!.drag).toBeUndefined();
    expect(plain.rms).toBeGreaterThan(d.rms);
    expect(() => ask({ fitDrag: true, drag: false })).toThrow('Invalid settings');
  });

  it('a drag not told is said, and that answer is not one to start from', () => {
    // the station with a middling area: 13 hours from one site leave its drag as uncertain as it is large
    expect([dragTold({ b: 2, sigma: 1 }), dragTold({ b: 2.001, sigma: 1 }), dragTold({ b: -3, sigma: 1 })]).toEqual([false, true, false]);
    const vague = ask({ fitDrag: true, source: { kind: 'table', text: table(0.02), apparent: false } });
    expect(Math.abs(vague.carry!.drag!.b - 0.044)).toBeLessThan(4 * vague.carry!.drag!.sigma);
    expect(dragUntold(vague)).toBe(true);
    expect(shownTone(vague)).toBe('weak');
    expect(usable(vague)).toBeNull();
    expect(usable({ ...d, rms: 2.1 })).toBeNull();
    expect(usable({ ...d, why: 'steps', size: 1 })).toBeNull();
    const seven = { ...d, residuals: [{ ...d.residuals[0], values: [0, 0, 0, 0, 0, 0, 0] }] };
    expect(exact(seven)).toBe(true);
    expect(exact({ ...seven, carry: { ...d.carry!, drag: undefined } })).toBe(false);
  });
});

describe('an uncertainty that starts from a fit', () => {
  const fit = usable(d)!;

  it('F1: starts with the sigmas OE-8 shows, at the first observation', () => {
    const got = carry({ fit });
    expect(got.rows[0].utc.slice(0, 19)).toBe(d.epoch);
    [...got.rows[0].linear, ...got.rows[0].rates].forEach((x, i) => expect(relative(x, d.sigmas[i])).toBeLessThan(1e-9));
    expect(got.rows).toHaveLength(73);
  });

  it('F2: the carried sigmas are those of 2,000 samples of seven unknowns, flown one by one', () => {
    // the covariance of the seven, wider than the fit's own so that the drag shows in 12 h
    const wide = { ...fit, drag: { ...fit.drag!, sigma: fit.drag!.sigma * 3, cross: fit.drag!.cross.map((x) => x * 3) } };
    const { sigma, cross, b } = wide.drag;
    const C = Array.from({ length: 7 }, (_, i) => Array.from({ length: 7 }, (_, j) => i < 6 && j < 6 ? fit.covariance[6 * i + j] : i === 6 && j === 6 ? sigma * sigma : cross[Math.min(i, j)]));
    const L: number[][] = [];
    for (let i = 0; i < 7; i++) { L.push([]); for (let j = 0; j <= i; j++) { let x = C[i][j]; for (let k = 0; k < j; k++) x -= L[i][k] * L[j][k]; L[i].push(i === j ? Math.sqrt(x) : x / L[j][j]); } }
    let s = 99;
    const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
    const normal = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
    const x0 = [...fit.r, ...fit.v, b], seconds = 12 * 3600;
    const fly = (x: number[]) => propagateCowell({ x: x[0], y: x[1], z: x[2] }, { x: x[3], y: x[4], z: x[5] }, fit.start, {
      times: [seconds], forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: { model: 'exponential', rho0: 4e-12, h0: 400e3, scaleHeight: 60e3 } },
      body: { mass: 1, dragArea: x[6] / 2.2, srpArea: 0, cd: 2.2, cr: 1.3 }, tolerance: 1e-9, recordShadow: false, eop: () => ({ dut1: 0, xp: 0, yp: 0 }),
    }).states[0];
    const nominal = fly(x0), r = nominal.r, v = nominal.v;
    // the same arithmetic as the job's, on this flight's own derivatives by displaced runs
    const step = [10, 10, 10, 0.01, 0.01, 0.01, b / 10], six = (q: typeof nominal) => [q.r.x, q.r.y, q.r.z, q.v.x, q.v.y, q.v.z];
    const columns = step.map((h, j) => { const plus = six(fly(x0.map((x, i) => x + (i === j ? h : 0)))), minus = six(fly(x0.map((x, i) => x - (i === j ? h : 0)))); return plus.map((x, i) => (x - minus[i]) / (2 * h)); });
    const phi = Array.from({ length: 36 }, (_, m) => columns[m % 6][Math.floor(m / 6)]);
    const carried = carryWithDrag(fit.covariance, wide.drag, phi, columns[6], nominal);
    const alone = carryCovariance(fit.covariance, phi, nominal);
    const unit = (a: number[]) => a.map((x) => x / Math.hypot(...a)), crossed = (a: number[], c: number[]) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
    const R = unit([r.x, r.y, r.z]), W = unit(crossed([r.x, r.y, r.z], [v.x, v.y, v.z])), S = crossed(W, R);
    const sums = [0, 0, 0], squares = [0, 0, 0], N = 2000;
    for (let k = 0; k < N; k++) {
      const z = Array.from({ length: 7 }, normal);
      const q = fly(x0.map((x, i) => x + L[i].reduce((sum, y, j) => sum + y * z[j], 0)));
      const e = [q.r.x - r.x, q.r.y - r.y, q.r.z - r.z];
      [R, S, W].forEach((axis, i) => { const y = axis[0] * e[0] + axis[1] * e[1] + axis[2] * e[2]; sums[i] += y; squares[i] += y * y; });
    }
    carried.covariance.forEach((x, m) => expect(x).toBe(carried.covariance[6 * (m % 6) + Math.floor(m / 6)]));
    // the drag's own share has to be seen for this to hold anything
    expect(Math.abs(carried.sigmas[1] / alone.sigmas[1] - 1)).toBeGreaterThan(0.1);
    squares.forEach((x, i) => expect(relative(carried.sigmas[i], Math.sqrt(x / N - (sums[i] / N) ** 2)), `axis ${i}`).toBeLessThan(0.06));
  });

  it('F3: a drag without spread is the carrying of six unknowns', () => {
    const to = { r: { x: fit.r[0], y: fit.r[1], z: fit.r[2] }, v: { x: fit.v[0], y: fit.v[1], z: fit.v[2] } };
    const phi = Array.from({ length: 36 }, (_, i) => (i % 7 === 0 ? 1 : 1e-3 * i));
    const nothing = carryWithDrag(fit.covariance, { sigma: 0, cross: [0, 0, 0, 0, 0, 0] }, phi, [1, 2, 3, 4, 5, 6], to);
    expect(nothing.covariance.every(Number.isFinite)).toBe(true);
    expect(nothing).toEqual(carryCovariance(fit.covariance, phi, to));
  });

  it('flies the drag found, and none of its spread when drag is off', () => {
    const { drag: _, ...bare } = fit;
    const off = carry({ fit }, { drag: false });
    expect(off.rows).toEqual(carry({ fit: bare }, { drag: false }).rows);
    // with the drag on, the chosen area no longer matters: the drag is the one found
    expect(carry({ fit }, { ratio: 0.05 }).rows).toEqual(carry({ fit }).rows);
    // and it still sizes the pressure of light, which is not fitted
    expect(carry({ fit }, { radiation: true, ratio: 0.05 }).rows).not.toEqual(carry({ fit }, { radiation: true }).rows);
    expect(carry({ fit: bare }, { ratio: 0.05 }).rows).not.toEqual(carry({ fit: bare }).rows);
  });

  // What ±1 sigma of the drag does to an orbit, by direct flights of the propagator: no derivative and nothing of the job.
  const spreadOnly = (height: number, b: number, sigma: number): FittedStart => {
    const r = 6378137 + height, v = Math.sqrt(3.986004415e14 / r);
    return { start: jd2(jd), r: [r, 0, 0], v: [0, 0.62 * v, Math.sqrt(1 - 0.62 ** 2) * v], covariance: new Array(36).fill(0), drag: { b, sigma, cross: [0, 0, 0, 0, 0, 0] } };
  };
  const moved = (s: FittedStart, seconds: number, radiation: boolean) => {
    const { b, sigma } = s.drag!;
    const fly = (x: number) => propagateCowell({ x: s.r[0], y: s.r[1], z: s.r[2] }, { x: s.v[0], y: s.v[1], z: s.v[2] }, s.start, {
      times: [seconds], forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation, drag: { model: 'msis', activity: ECSS_LEVELS.moderate } },
      body: { mass: 1, dragArea: 1, srpArea: 0.05, cd: x, cr: 1.3 }, tolerance: 1e-11, recordShadow: false, eop: () => ({ dut1: 0, xp: 0, yp: 0 }),
    }).states[0];
    const plus = fly(b + sigma), minus = fly(b - sigma), axes = rswBasis(fly(b));
    const e = { x: (plus.r.x - minus.r.x) / 2, y: (plus.r.y - minus.r.y) / 2, z: (plus.r.z - minus.r.z) / 2 };
    return [axes.r, axes.s, axes.w].map((u) => Math.abs(u.x * e.x + u.y * e.y + u.z * e.z));
  };

  it('the job carries the drag\'s spread: the last row is what one sigma of the drag does to the orbit', () => {
    const s = spreadOnly(350e3, 0.03, 0.001), rows = carry({ fit: s }, { hours: 24, radiation: true, ratio: 0.05 }).rows;
    const [radial, along] = moved(s, 86400, true);
    expect(along).toBeGreaterThan(1000);
    expect(relative(rows.at(-1)!.linear[1], along)).toBeLessThan(0.01);
    expect(Math.abs(rows.at(-1)!.linear[0] - radial)).toBeLessThan(0.01 * along);
  });

  it('an orbit that nearly comes down within the span is carried right, or told that it may come down', () => {
    // 230 km for a day (the review of this package: a radial sigma of 152.8 km was shown where 2.9 km was true)
    const life = (b: number) => propagateCowell({ x: 6608137, y: 0, z: 0 }, { x: 0, y: spreadOnly(230e3, b, 1).v[1], z: spreadOnly(230e3, b, 1).v[2] }, jd2(jd), {
      times: [40 * 3600], forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: { model: 'msis', activity: ECSS_LEVELS.moderate } },
      body: { mass: 1, dragArea: 1, srpArea: 0, cd: b, cr: 1.3 }, tolerance: 1e-9, recordShadow: false, stop: 'reentry', eop: () => ({ dut1: 0, xp: 0, yp: 0 }),
    }).lifetime ?? Infinity;
    let low = 0.01, high = 1;
    for (let k = 0; k < 14; k++) { const b = Math.sqrt(low * high); if (life(b) < 86400) high = b; else low = b; }
    for (const part of [0.88, 0.91, 0.93]) {
      const s = spreadOnly(230e3, part * high, 0.01 * part * high), got = carry({ fit: s }, { hours: 24 }), [radial, along] = moved(s, 86400, false);
      expect(relative(got.rows.at(-1)!.linear[1], along), `along at ${part}`).toBeLessThan(0.05);
      expect(Math.abs(got.rows.at(-1)!.linear[0] - radial), `radial at ${part}`).toBeLessThan(0.05 * along);
    }
    // within two sigma, or a fiftieth, of coming down there is no cloud to show at the end
    for (const [part, sigma] of [[0.97, 0.05], [0.995, 1e-4]]) {
      const got = carry({ fit: spreadOnly(230e3, part * high, sigma * part * high) }, { hours: 24 });
      expect(got.rows).toHaveLength(0);
      expect(got.down! / 3600).toBeGreaterThan(20);
      expect(got.down!).toBeLessThanOrEqual(86400);
    }
  });

  it('refuses a fit with a number missing, or a drag that is none', () => {
    for (const bad of [{ ...fit, covariance: fit.covariance.slice(1) }, { ...fit, r: [NaN, 0, 0] }, { ...fit, drag: { ...fit.drag!, b: -1 } }, { ...fit, drag: { ...fit.drag!, sigma: NaN } }]) {
      expect(() => carry({ fit: bad })).toThrow('Invalid settings');
    }
  });

  it('the form asks for it whatever is typed', () => {
    const choices = { span: 0, gravity: 1, ratio: 1, window: 3, sun: false, moon: false, radiation: false, drag: true, history: false, typed: [NaN, 0, 0, 0] };
    const reading = { jd, elements: el, table: null, sets: [el] };
    expect(requestOf(reading, choices)).toBeNull();
    expect(requestOf(reading, { ...choices, start: { fit } })!.first).toEqual({ fit });
  });
});

describe('an uncertainty that starts from a conjunction message', () => {
  // the lower triangle as the format lists it, each number its own so that one in the wrong place shows
  const NAMES = ['R', 'T', 'N', 'RDOT', 'TDOT', 'NDOT'].flatMap((row, i, all) => all.slice(0, i + 1).map((column) => `C${row}_${column}`));
  const sizes = [30, 400, 20, 0.4, 0.03, 0.02];
  const VALUES = NAMES.map((_, k) => { let i = 0; while ((i + 1) * (i + 2) / 2 <= k) i++; const j = k - i * (i + 1) / 2; return sizes[i] * sizes[j] * (i === j ? 1 : 0.01 * (k + 1) * (k % 2 ? -1 : 1)); });
  // apart from the Sky reading, so that a start at the wrong one of the two shows
  const at = jd + 0.3, tca = jd2(at);
  const eop = { dut1: 0, xp: 0, yp: 0 };
  const gcrf = { r: { x: d.r[0], y: d.r[1], z: d.r[2] }, v: { x: d.v[0], y: d.v[1], z: d.v[2] } };
  const message = (frame: string, values: (number | null)[] = VALUES, designator = String(el.satnum)) => {
    const s = fromGcrf(frame.toLowerCase() as 'itrf', gcrf, framesAt(tca, eop)), km = (x: number) => (x / 1000).toPrecision(17);
    const one = (role: string, id: string, shift: number) => [
      `OBJECT = ${role}`, `OBJECT_DESIGNATOR = ${id}`, `REF_FRAME = ${frame}`,
      `X = ${km(s.r.x + shift)} [km]`, `Y = ${km(s.r.y)} [km]`, `Z = ${km(s.r.z)} [km]`,
      `X_DOT = ${km(s.v.x - shift)} [km/s]`, `Y_DOT = ${km(s.v.y)} [km/s]`, `Z_DOT = ${km(-s.v.z * (shift ? 1 : -1))} [km/s]`,
      ...NAMES.flatMap((name, k) => values[k] === null ? [] : [`${name} = ${values[k]!.toPrecision(17)} [m**2]`]),
    ];
    return parseCdm(['CCSDS_CDM_VERS = 1.0', `TCA = ${new Date((at - 2440587.5) * 86400e3).toISOString().slice(0, 23)}`,
      ...one('OBJECT1', '99999', 100), ...one('OBJECT2', designator, 0)].join('\n'));
  };

  it('M1: reads the 21 numbers into their places', () => {
    const c = message('EME2000').objects[1].covariance!;
    NAMES.forEach((name, k) => {
      let i = 0;
      while ((i + 1) * (i + 2) / 2 <= k) i++;
      const j = k - i * (i + 1) / 2;
      expect([c[6 * i + j], c[6 * j + i]], name).toEqual([VALUES[k], VALUES[k]]);
    });
  });

  it.each(['EME2000', 'GCRF', 'ITRF'])('M2: starts with the message\'s sigmas and state, %s', (frame) => {
    const m = message(frame), s = messageStart(m, el.satnum);
    if (!s.ok) throw Error(s.why);
    const got = carry({ message: s }, { hours: 6 });
    expect(Math.abs(Date.parse(got.rows[0].utc + 'Z') / 86400e3 + 2440587.5 - at) * 86400).toBeLessThan(0.002);
    [...got.rows[0].linear, ...got.rows[0].rates].forEach((x, i) => expect(relative(x, sizes[i])).toBeLessThan(1e-9));
    const back = messageState(s, tca, () => eop);
    expect(Math.hypot(back.v.x - gcrf.v.x, back.v.y - gcrf.v.y, back.v.z - gcrf.v.z)).toBeLessThan(1e-9);
    expect(Math.hypot(back.r.x - gcrf.r.x, back.r.y - gcrf.r.y, back.r.z - gcrf.r.z)).toBeLessThan(1e-6);
    // whatever the frame, the same orbit is flown (the message's time is to the millisecond)
    expect(relative(got.rows.at(-1)!.linear[1], carry({ message: { tca: at, frame: 'GCRF', r: d.r, v: d.v, covariance: s.covariance } }).rows.at(-1)!.linear[1])).toBeLessThan(1e-4);
  });

  it('M3: says why a message cannot be started from, and gives its probability all the same', () => {
    const whole = message('EME2000');
    expect(messageStart(whole, 12345)).toEqual({ ok: false, why: 'other' });
    expect(messageStart(message('EME2000', VALUES, 'UNKNOWN'), el.satnum)).toEqual({ ok: false, why: 'other' });
    const short = message('EME2000', VALUES.map((x, k) => (k === 20 ? null : x)));
    expect(messageStart(short, el.satnum)).toEqual({ ok: false, why: 'rates' });
    expect(cdmProbability(short, 10)).toEqual(cdmProbability(whole, 10));
    // rows of nothing but zeros give no uncertainty; they do not contradict one
    expect(messageStart(message('EME2000', VALUES.map((x, k) => (k < 6 ? x : 0))), el.satnum)).toEqual({ ok: false, why: 'rates' });
    const wrong = VALUES.slice();
    wrong[NAMES.indexOf('CRDOT_T')] = 1.01 * sizes[1] * sizes[3];
    expect(messageStart(message('EME2000', wrong), el.satnum)).toEqual({ ok: false, why: 'indefinite' });
    expect(cdmProbability(message('EME2000', wrong), 10)).toEqual(cdmProbability(whole, 10));
  });
});
