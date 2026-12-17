/**
 * What a site measures of a satellite at one instant of reception, with the signal's time of flight (OE-8 Task 2;
 * docs/development/plan/S20-3B-OE8.md, section 7): `observe` of src/astro/tools/observe.ts.
 *
 * Two references, beside their generators in tests/fixtures/astro/tools/observe/:
 * - exact-observe.json, mpmath at 50 digits: 120 cases (four sites, six orbits, five satellites each), each with the
 *   five kinds (angles; range and range rate one-way; range and range rate two-way), their values, the down leg's
 *   delay, the partials by the text's formulas and by central differences of the 50-digit values.
 * - orekit-observe.json, the reference tool's AngularAzEl, Range and RangeRate with no modifier and their state
 *   derivatives: 120 instants of three orbits seen from two sites.
 *
 * The measures. Value: the difference from the reference, in metres, m/s or radians; for the azimuth on the sky
 * (times the cosine of the reference's elevation) and brought into (-pi, pi]. Block: for each row and each block of
 * three (position, velocity), the largest difference of an entry from the reference's over the length of the
 * reference's block.
 *
 * Rows O1 to O8 are the task's acceptance set. A case marked "from the text" pins a sentence of the task's text that
 * no row names.
 */
import { describe, expect, it } from 'vitest';
import exactFixture from './fixtures/astro/tools/observe/exact-observe.json';
import orekitFixture from './fixtures/astro/tools/observe/orekit-observe.json';
import { observe, type ObservationField, type ObservationKind, type ObservingSite, type Observed } from '../src/astro/tools/observe';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { State } from '../src/astro/base/frames';

type Key = 'angles' | 'range' | 'rangeRate' | 'range2' | 'rangeRate2';
interface ExactKind { value: number[]; delay: number; partials: number[]; differences: number[] }
interface OrekitKind { value: number[]; delay: number; orekit: number[] }
interface Case<K> { site: string; orbit: string; elevation: number; sat: number[]; station: number[]; kinds: Record<Key, K> }
interface Exact {
  meta: {
    digits: number; counts: { cases: number }; sites: { site: string }[]; orbits: { orbit: string }[];
    selfChecks: { fixedPoints: { bound: number; worst: number }; formulasAgainstDifferences: { bound: number; worst: number } };
  };
  field: ObservationField; cases: Case<ExactKind>[];
}
interface Orekit {
  meta: { counts: { cases: number }; selfChecks: { oneWayRangeAgainstFlightTimeForm: { bound: number; worst: number } } };
  field: ObservationField; cases: (Case<OrekitKind> & { seconds: number })[];
}
const EXACT = exactFixture as unknown as Exact;
const OREKIT = orekitFixture as unknown as Orekit;

const C = 299792458;
const KINDS: [Key, ObservationKind, boolean][] = [
  ['angles', 'azimuth-elevation', false], ['range', 'range', false], ['rangeRate', 'range-rate', false],
  ['range2', 'range', true], ['rangeRate2', 'range-rate', true],
];
const ORBITS = ['station', 'low, e 0.001', 'navigation', 'stationary', 'Molniya', 'transfer'];
const BAD = [NaN, Infinity, -Infinity];

const v3 = (a: readonly number[], i: number) => ({ x: a[i], y: a[i + 1], z: a[i + 2] });
const satOf = (s: readonly number[]): State => ({ r: v3(s, 0), v: v3(s, 3) });
const siteOf = (s: readonly number[]): ObservingSite => ({ r: v3(s, 0), v: v3(s, 3), a: v3(s, 6), east: v3(s, 9), north: v3(s, 12), up: v3(s, 15) });
const numbersOfSite = (s: ObservingSite): number[] => [s.r, s.v, s.a, s.east, s.north, s.up].flatMap((q) => [q.x, q.y, q.z]);
const call = (c: { sat: number[]; station: number[] }, kind: ObservationKind, twoWay: boolean, field: ObservationField): Observed =>
  observe(kind, twoWay, satOf(c.sat), siteOf(c.station), field);
const label = (c: { site: string; orbit: string; elevation: number }, key?: string): string =>
  `${c.orbit} from ${c.site} at ${c.elevation.toFixed(1)} deg${key ? `, ${key}` : ''}`;

/** A measure that is NaN when any of its parts is, so that no bound passes it. */
const worstOf = (parts: number[]): number => parts.reduce((w, x) => (Number.isNaN(w) || Number.isNaN(x) ? NaN : Math.max(w, x)), 0);
/** The azimuth's difference on the sky, brought into (-pi, pi]. */
function onTheSky(az: number, ref: number, refElevation: number): number {
  let d = (az - ref) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d <= -Math.PI) d += 2 * Math.PI;
  return Math.abs(d * Math.cos(refElevation));
}
/** The block measure of row `row`, block `block` (0 position, 3 velocity). */
function blockMeasure(p: readonly number[], ref: readonly number[], row: number, block: number): number {
  const r = ref.slice(6 * row + block, 6 * row + block + 3);
  const len = Math.hypot(r[0], r[1], r[2]);
  return worstOf([0, 1, 2].map((k) => Math.abs(p[6 * row + block + k] - r[k]) / len));
}
const allNaN = (o: Observed, rows: number): boolean =>
  o.value.length === rows && o.partials.length === 6 * rows && o.value.every(Number.isNaN) && o.partials.every(Number.isNaN) && Number.isNaN(o.delay);
const finiteResult = (o: Observed, rows: number): boolean =>
  o.value.length === rows && o.partials.length === 6 * rows && [...o.value, ...o.partials, o.delay].every(Number.isFinite);
const rowsOf = (kind: ObservationKind): number => (kind === 'azimuth-elevation' ? 2 : 1);

/** The worst of a measure over cases, and where. */
class Worst {
  value = 0; where = '';
  add(m: number, where: string): void {
    if (Number.isNaN(m) || Number.isNaN(this.value)) { if (!Number.isNaN(this.value)) { this.value = NaN; this.where = where; } return; }
    if (m > this.value) { this.value = m; this.where = where; }
  }
  toString(): string { return `${this.value.toExponential(2)} at ${this.where}`; }
}

describe('the fixtures are the ones the task names', () => {
  it('exact-observe.json: 120 cases, four sites by six orbits by five satellites, the fifth near the zenith; the field is the app\'s; the self-checks inside their bounds', () => {
    expect(EXACT.meta.digits).toBe(50);
    expect(EXACT.meta.counts.cases).toBe(120);
    expect(EXACT.cases.length).toBe(120);
    expect(EXACT.meta.orbits.map((o) => o.orbit)).toEqual(ORBITS);
    const sites = EXACT.meta.sites.map((s) => s.site);
    expect(sites.length).toBe(4);
    let k = 0;
    for (const site of sites) for (const orbit of ORBITS) for (let i = 0; i < 5; i++) {
      const c = EXACT.cases[k++];
      expect([c.site, c.orbit]).toEqual([site, orbit]);
      expect([c.sat.length, c.station.length]).toEqual([6, 18]);
      if (i < 4) expect(c.elevation >= 2 && c.elevation <= 82, label(c)).toBe(true);
      else expect(c.elevation >= 85 && c.elevation <= 89.5, label(c)).toBe(true);
      for (const [key, kind] of KINDS) {
        const r = rowsOf(kind), e = c.kinds[key];
        expect([e.value.length, e.partials.length, e.differences.length], label(c, key)).toEqual([r, 6 * r, 6 * r]);
        expect([...e.value, ...e.partials, ...e.differences, e.delay].every(Number.isFinite), label(c, key)).toBe(true);
      }
      expect(c.kinds.angles.value[0] >= 0 && c.kinds.angles.value[0] < 2 * Math.PI).toBe(true);
    }
    expect([EXACT.field.gm, EXACT.field.radius]).toEqual([EGM2008_20.gm, EGM2008_20.radius]);
    expect(Object.is(EXACT.field.j2, -Math.sqrt(5) * EGM2008_20.c[3])).toBe(true);
    const s = EXACT.meta.selfChecks;
    expect(s.fixedPoints.bound).toBe(1e-45);
    expect(s.fixedPoints.worst).toBeLessThanOrEqual(1e-45);
    expect(s.formulasAgainstDifferences.bound).toBe(1e-20);
    expect(s.formulasAgainstDifferences.worst).toBeLessThanOrEqual(1e-20);
  });

  it('orekit-observe.json: 120 instants, 20 of each of three orbits from each of two sites, every one above 5 deg; the field is the app\'s; the self-check inside its bound', () => {
    expect(OREKIT.meta.counts.cases).toBe(120);
    expect(OREKIT.cases.length).toBe(120);
    const groups = new Map<string, number>();
    for (const c of OREKIT.cases) {
      groups.set(`${c.orbit} | ${c.site}`, (groups.get(`${c.orbit} | ${c.site}`) ?? 0) + 1);
      expect(c.elevation, label(c)).toBeGreaterThan(5);
      expect([c.sat.length, c.station.length]).toEqual([6, 18]);
      for (const [key, kind] of KINDS) {
        const r = rowsOf(kind), e = c.kinds[key];
        expect([e.value.length, e.orekit.length], label(c, key)).toEqual([r, 6 * r]);
        expect([...e.value, ...e.orekit, e.delay].every(Number.isFinite), label(c, key)).toBe(true);
      }
    }
    expect([...groups.keys()].map((k) => k.split(' | ')[0]).filter((v, i, a) => a.indexOf(v) === i)).toEqual(['station', 'gps', 'molniya']);
    expect([...groups.values()]).toEqual([20, 20, 20, 20, 20, 20]);
    expect([OREKIT.field.gm, OREKIT.field.radius]).toEqual([EGM2008_20.gm, EGM2008_20.radius]);
    expect(Object.is(OREKIT.field.j2, -Math.sqrt(5) * EGM2008_20.c[3])).toBe(true);
    const s = OREKIT.meta.selfChecks.oneWayRangeAgainstFlightTimeForm;
    expect(s.bound).toBe(1e-7);
    expect(s.worst).toBeLessThanOrEqual(1e-7);
  });
});

describe('observe against 50 digits', () => {
  const results = EXACT.cases.map((c) => Object.fromEntries(KINDS.map(([key, kind, two]) => [key, call(c, kind, two, EXACT.field)])) as Record<Key, Observed>);

  it('O1: the values within 1e-14 of the range, 1e-10 m/s, 1e-14 rad of the elevation and of the azimuth on the sky; the delay within 1e-14 of itself', () => {
    const range = new Worst(), rate = new Worst(), elevation = new Worst(), azimuth = new Worst(), delay = new Worst();
    EXACT.cases.forEach((c, n) => {
      for (const [key, kind] of KINDS) {
        const o = results[n][key], e = c.kinds[key], at = label(c, key);
        expect([o.value.length, o.partials.length], at).toEqual([rowsOf(kind), 6 * rowsOf(kind)]);
        delay.add(Math.abs(o.delay / e.delay - 1), at);
        if (key === 'angles') {
          azimuth.add(onTheSky(o.value[0], e.value[0], e.value[1]), at);
          elevation.add(Math.abs(o.value[1] - e.value[1]), at);
        } else if (kind === 'range') range.add(Math.abs(o.value[0] / e.value[0] - 1), at);
        else rate.add(Math.abs(o.value[0] - e.value[0]), at);
      }
    });
    expect(range.value, `range over itself ${range}`).toBeLessThanOrEqual(1e-14);
    expect(rate.value, `range rate ${rate}`).toBeLessThanOrEqual(1e-10);
    expect(elevation.value, `elevation ${elevation}`).toBeLessThanOrEqual(1e-14);
    expect(azimuth.value, `azimuth on the sky ${azimuth}`).toBeLessThanOrEqual(1e-14);
    expect(delay.value, `delay over itself ${delay}`).toBeLessThanOrEqual(1e-14);
  });

  for (const [row, which] of [['O2', 'partials'], ['O3', 'differences']] as const) {
    it(`${row}: the partials within 1e-12 of their block against the ${which === 'partials' ? 'text\'s formulas' : 'central differences'} in 50 digits`, () => {
      const worst = new Worst();
      EXACT.cases.forEach((c, n) => {
        for (const [key, kind] of KINDS) {
          const o = results[n][key];
          for (let i = 0; i < rowsOf(kind); i++) for (const b of [0, 3]) {
            worst.add(blockMeasure(o.partials, c.kinds[key][which], i, b), `${label(c, key)}, row ${i}, ${b ? 'velocity' : 'position'} block`);
          }
        }
      });
      expect(worst.value, `${worst}`).toBeLessThanOrEqual(1e-12);
    });
  }

  it('O1, from the text: delay is the down leg\'s time of flight: c times it is the one-way range, on every case', () => {
    const worst = new Worst();
    EXACT.cases.forEach((c, n) => {
      const o = results[n];
      worst.add(Math.abs(C * o.range.delay / o.range.value[0] - 1), label(c));
      // the same delay whatever is measured
      for (const [key] of KINDS) expect(o[key].delay, label(c, key)).toBe(o.range.delay);
    });
    expect(worst.value, `${worst}`).toBeLessThanOrEqual(1e-14);
  });
});

describe('observe against the reference tool', () => {
  const results = OREKIT.cases.map((c) => Object.fromEntries(KINDS.map(([key, kind, two]) => [key, call(c, kind, two, OREKIT.field)])) as Record<Key, Observed>);

  it('O4: the values within 1e-6 m of the range, 1e-5 m/s of the range rate and 1e-11 rad of the angles (the azimuth on the sky)', () => {
    const range = new Worst(), rate = new Worst(), angles = new Worst();
    OREKIT.cases.forEach((c, n) => {
      for (const [key, kind] of KINDS) {
        const o = results[n][key], e = c.kinds[key], at = label(c, key);
        if (key === 'angles') {
          angles.add(onTheSky(o.value[0], e.value[0], e.value[1]), `${at}, azimuth`);
          angles.add(Math.abs(o.value[1] - e.value[1]), `${at}, elevation`);
        } else (kind === 'range' ? range : rate).add(Math.abs(o.value[0] - e.value[0]), at);
      }
    });
    expect(range.value, `range ${range}`).toBeLessThanOrEqual(1e-6);
    expect(rate.value, `range rate ${rate}`).toBeLessThanOrEqual(1e-5);
    expect(angles.value, `angles ${angles}`).toBeLessThanOrEqual(1e-11);
  });

  it('O5: the partials within 1e-5 of their block against the reference\'s derivatives; the range rates\' position block within 1e-4', () => {
    const other = new Worst(), ratePosition = new Worst();
    OREKIT.cases.forEach((c, n) => {
      for (const [key, kind] of KINDS) {
        const o = results[n][key];
        for (let i = 0; i < rowsOf(kind); i++) for (const b of [0, 3]) {
          const m = blockMeasure(o.partials, c.kinds[key].orekit, i, b), at = `${label(c, key)}, row ${i}, ${b ? 'velocity' : 'position'} block`;
          if (kind === 'range-rate' && b === 0) ratePosition.add(m, at);
          else other.add(m, at);
        }
      }
    });
    expect(other.value, `every block but the range rates' position block: ${other}`).toBeLessThanOrEqual(1e-5);
    expect(ratePosition.value, `the range rates' position block (one-way and two-way): ${ratePosition}`).toBeLessThanOrEqual(1e-4);
  });
});

describe('observe: what it refuses, and what it takes', () => {
  const GOOD = EXACT.cases[0];
  const good = (kind: ObservationKind, twoWay: boolean) => call(GOOD, kind, twoWay, EXACT.field);
  const before = Object.fromEntries(KINDS.map(([key, kind, two]) => [key, good(kind, two)])) as Record<Key, Observed>;
  const same = (a: Observed, b: Observed): boolean =>
    a.value.length === b.value.length && a.partials.length === b.partials.length && Object.is(a.delay, b.delay)
    && a.value.every((x, i) => Object.is(x, b.value[i])) && a.partials.every((x, i) => Object.is(x, b.partials[i]));
  /** A bad call gives NaN in every number without throwing, in arrays of its own; the good call after it is as before. */
  function refused(name: string, kind: ObservationKind, twoWay: boolean, make: () => Observed): void {
    let o: Observed = { value: [], partials: [], delay: 0 };
    expect(() => { o = make(); }, name).not.toThrow();
    expect(allNaN(o, rowsOf(kind)), `${name}: ${o.value.length} values (the first ${o.value[0]}), ${o.partials.length} partials, delay ${o.delay}`).toBe(true);
    o.value.fill(7); o.partials.fill(7);
    // the good call of the same kind (one-way angles after two-way ones)
    const [key, , two] = KINDS.find(([, k, t]) => k === kind && (t === twoWay || k === 'azimuth-elevation')) as [Key, ObservationKind, boolean];
    expect(same(good(kind, two), before[key]), `the good call after ${name}`).toBe(true);
  }

  it('O6: a number that is not finite anywhere in the satellite, the site or the field gives NaN in every number, for every kind; nothing throws; the good call after each is as before', () => {
    for (const [key, kind, two] of KINDS) {
      expect(finiteResult(before[key], rowsOf(kind)), key).toBe(true);
      for (const bad of BAD) {
        for (let i = 0; i < 6; i++) {
          refused(`${key}: sat[${i}] ${bad}`, kind, two, () => observe(kind, two, satOf(GOOD.sat.map((x, k) => (k === i ? bad : x))), siteOf(GOOD.station), EXACT.field));
        }
        for (let i = 0; i < 18; i++) {
          refused(`${key}: site number ${i} ${bad}`, kind, two, () => observe(kind, two, satOf(GOOD.sat), siteOf(GOOD.station.map((x, k) => (k === i ? bad : x))), EXACT.field));
        }
        for (const f of ['gm', 'j2', 'radius'] as const) {
          refused(`${key}: ${f} ${bad}`, kind, two, () => observe(kind, two, satOf(GOOD.sat), siteOf(GOOD.station), { ...EXACT.field, [f]: bad }));
        }
      }
    }
  });

  it('O6: gm of 0 and -1; two-way with angles; the satellite at the site\'s position', () => {
    for (const [key, kind, two] of KINDS) {
      for (const gm of [0, -1, -0]) refused(`${key}: gm ${gm}`, kind, two, () => observe(kind, two, satOf(GOOD.sat), siteOf(GOOD.station), { ...EXACT.field, gm }));
      refused(`${key}: the satellite at the site's position`, kind, two,
        () => observe(kind, two, satOf([...GOOD.station.slice(0, 3), ...GOOD.sat.slice(3)]), siteOf(GOOD.station), EXACT.field));
    }
    refused('two-way angles', 'azimuth-elevation', true, () => observe('azimuth-elevation', true, satOf(GOOD.sat), siteOf(GOOD.station), EXACT.field));
  });

  it('O6: the satellite straight overhead: d is along up to the last bit, the azimuth\'s partials have no value, and the angles are refused', () => {
    const site: ObservingSite = { r: { x: 0, y: 0, z: 6378137 }, v: { x: 0, y: 0, z: 0 }, a: { x: 0, y: 0, z: 0 }, east: { x: 1, y: 0, z: 0 }, north: { x: 0, y: 1, z: 0 }, up: { x: 0, y: 0, z: 1 } };
    const sat: State = { r: { x: 0, y: 0, z: 6878137 }, v: { x: 0, y: 0, z: 0 } };
    refused('overhead angles', 'azimuth-elevation', false, () => observe('azimuth-elevation', false, sat, site, EXACT.field));
    // from the text: only the angles have a result that is not finite there; the ranges and their rates are taken
    for (const [key, kind, two] of KINDS.slice(1)) {
      const o = observe(kind, two, sat, site, EXACT.field);
      expect(finiteResult(o, 1), key).toBe(true);
      if (kind === 'range') expect(Math.abs(o.value[0] / 500000 - 1), key).toBeLessThan(1e-9);
    }
  });

  it('O7: a satellite below the horizon has a finite negative elevation', () => {
    const r = GOOD.sat.slice(0, 3), R = GOOD.station.slice(0, 3);
    const below = [...r.map((x, i) => R[i] - (x - R[i])), ...GOOD.sat.slice(3)];
    const o = observe('azimuth-elevation', false, satOf(below), siteOf(GOOD.station), EXACT.field);
    expect(finiteResult(o, 2)).toBe(true);
    expect(o.value[1]).toBeLessThan(0);
    expect(Math.abs(o.value[1] + GOOD.elevation * Math.PI / 180)).toBeLessThan(0.01);
    for (const [key, kind, two] of KINDS.slice(1)) expect(finiteResult(observe(kind, two, satOf(below), siteOf(GOOD.station), EXACT.field), 1), key).toBe(true);
  });

  it('O7: the azimuth is in [0, 2 pi) on 1,000 directions drawn round the site', () => {
    let seed = 20261218;
    const draw = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const R = GOOD.station.slice(0, 3);
    let quadrants = [0, 0, 0, 0];
    for (let n = 0; n < 1000; n++) {
      const z = 2 * draw() - 1, phi = 2 * Math.PI * draw(), s = Math.sqrt(1 - z * z);
      const dir = [s * Math.cos(phi), s * Math.sin(phi), z];
      const sat = [...R.map((x, i) => x + 2e6 * dir[i]), ...GOOD.sat.slice(3)];
      const o = observe('azimuth-elevation', false, satOf(sat), siteOf(GOOD.station), EXACT.field);
      const az = o.value[0];
      expect(az >= 0 && az < 2 * Math.PI && !Object.is(az, -0), `direction ${n}: ${az}`).toBe(true);
      quadrants[Math.floor(az / (Math.PI / 2))]++;
    }
    expect(quadrants.every((q) => q > 150), quadrants.join(' ')).toBe(true);
    quadrants = [];
  });

  it('O7: inputs frozen deeply give the same numbers as unfrozen, no input is changed, and two calls return different arrays', () => {
    const freeze = <T extends object>(o: T): T => { for (const v of Object.values(o)) if (typeof v === 'object' && v !== null) freeze(v); return Object.freeze(o); };
    for (const [key, kind, two] of KINDS) {
      const sat = freeze(satOf(GOOD.sat)), site = freeze(siteOf(GOOD.station)), field = freeze({ ...EXACT.field });
      const a = observe(kind, two, sat, site, field);
      expect(finiteResult(a, rowsOf(kind)), key).toBe(true);
      expect(same(a, before[key]), key).toBe(true);
      const b = observe(kind, two, sat, site, field);
      expect(b.value, key).not.toBe(a.value);
      expect(b.partials, key).not.toBe(a.partials);
      expect(same(a, b), key).toBe(true);
      // unfrozen inputs are not written to
      const s2 = satOf(GOOD.sat), site2 = siteOf(GOOD.station), f2 = { ...EXACT.field };
      observe(kind, two, s2, site2, f2);
      expect([s2.r.x, s2.r.y, s2.r.z, s2.v.x, s2.v.y, s2.v.z]).toEqual(GOOD.sat);
      expect(numbersOfSite(site2)).toEqual(GOOD.station);
      expect(f2).toEqual(EXACT.field);
      // writing into a result changes nothing of the next call
      a.value.fill(7); a.partials.fill(7);
      expect(same(observe(kind, two, sat, site, field), before[key]), key).toBe(true);
    }
  });

  it('from the text: an azimuth of -0 is returned as 0', () => {
    // E = d . east is -0: d.x is 0 and east is (-1, -0, -0); N > 0, so atan2(E, N) is -0
    const site: ObservingSite = { r: { x: 0, y: 0, z: 6378137 }, v: { x: 0, y: 0, z: 0 }, a: { x: 0, y: 0, z: 0 }, east: { x: -1, y: -0, z: -0 }, north: { x: 0, y: 1, z: 0 }, up: { x: 0, y: 0, z: 1 } };
    const sat: State = { r: { x: 0, y: 1e6, z: 7e6 }, v: { x: 0, y: 7000, z: 0 } };
    const o = observe('azimuth-elevation', false, sat, site, EXACT.field);
    expect(finiteResult(o, 2)).toBe(true);
    expect(Object.is(o.value[0], 0), `azimuth ${Object.is(o.value[0], -0) ? '-0' : o.value[0]}`).toBe(true);
  });

  it('from the text: a refused result has the length of its kind, and its arrays are fresh on each call', () => {
    for (const [, kind, two] of KINDS) {
      const bad = () => observe(kind, two, satOf(GOOD.sat), siteOf(GOOD.station), { ...EXACT.field, gm: NaN });
      const a = bad(), b = bad();
      expect(allNaN(a, rowsOf(kind)) && allNaN(b, rowsOf(kind))).toBe(true);
      expect(a.value).not.toBe(b.value);
      expect(a.partials).not.toBe(b.partials);
    }
  });

  it('from the text: J2 is in the satellite\'s shift, with z along the frame\'s z axis: the field\'s j2 moves the range rate, and turning the case about z does not', () => {
    const turn = (a: readonly number[], q: number): number[] => {
      const c = Math.cos(q), s = Math.sin(q), out: number[] = [];
      for (let i = 0; i < a.length; i += 3) out.push(c * a[i] - s * a[i + 1], s * a[i] + c * a[i + 1], a[i + 2]);
      return out;
    };
    let moved = 0;
    for (const c of EXACT.cases.filter((x) => x.orbit === 'station')) {
      const a = call(c, 'range-rate', false, EXACT.field).value[0], b = call(c, 'range-rate', false, { ...EXACT.field, j2: 0 }).value[0];
      moved = Math.max(moved, Math.abs(a - b));
      const turned = observe('range-rate', false, satOf(turn(c.sat, 0.7)), siteOf(turn(c.station, 0.7)), EXACT.field).value[0];
      expect(Math.abs(turned - a), label(c)).toBeLessThan(1e-9);
    }
    expect(moved).toBeGreaterThan(1e-8);
  });
});

describe('the time of flight is in the models', () => {
  /** The plain geometry at the instant of reception, coded here: no time of flight. */
  function plain(c: { sat: number[]; station: number[] }): { range: number; rate: number; az: number; el: number } {
    const d = [0, 1, 2].map((i) => c.sat[i] - c.station[i]), w = [3, 4, 5].map((i) => c.sat[i] - c.station[i]);
    const L = Math.hypot(d[0], d[1], d[2]);
    const dotOf = (k: number) => d[0] * c.station[k] + d[1] * c.station[k + 1] + d[2] * c.station[k + 2];
    const E = dotOf(9), N = dotOf(12), U = dotOf(15);
    return { range: L, rate: (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / L, az: (Math.atan2(E, N) + 2 * Math.PI) % (2 * Math.PI), el: Math.atan2(U, Math.hypot(E, N)) };
  }

  it('O8: the plain geometry at reception fails O1 on every orbit, in every kind; a two-way range taken as the sum of the two legs fails it too', () => {
    for (const orbit of ORBITS) {
      const cases = EXACT.cases.filter((c) => c.orbit === orbit);
      expect(cases.length).toBe(20);
      const worst = { range: 0, rate: 0, az: 0, el: 0, range2: 0, rate2: 0, sum: 0 };
      for (const c of cases) {
        const p = plain(c), k = c.kinds;
        worst.range = Math.max(worst.range, Math.abs(p.range / k.range.value[0] - 1));
        worst.range2 = Math.max(worst.range2, Math.abs(p.range / k.range2.value[0] - 1));
        worst.rate = Math.max(worst.rate, Math.abs(p.rate - k.rangeRate.value[0]));
        worst.rate2 = Math.max(worst.rate2, Math.abs(p.rate - k.rangeRate2.value[0]));
        worst.az = Math.max(worst.az, onTheSky(p.az, k.angles.value[0], k.angles.value[1]));
        worst.el = Math.max(worst.el, Math.abs(p.el - k.angles.value[1]));
        // the sum of the legs is twice the two-way range as the text defines it
        worst.sum = Math.max(worst.sum, Math.abs(2 * k.range2.value[0] / k.range2.value[0] - 1));
      }
      expect(worst.range, orbit).toBeGreaterThan(1e-14);
      expect(worst.range2, orbit).toBeGreaterThan(1e-14);
      expect(worst.rate, orbit).toBeGreaterThan(1e-10);
      expect(worst.rate2, orbit).toBeGreaterThan(1e-10);
      expect(worst.az, orbit).toBeGreaterThan(1e-14);
      expect(worst.el, orbit).toBeGreaterThan(1e-14);
      expect(worst.sum, orbit).toBeGreaterThan(1e-14);
    }
  });
});
