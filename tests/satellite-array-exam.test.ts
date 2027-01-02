/**
 * The grader of the closed set of real solar arrays (S20 Phase 5, topic 5;
 * docs/development/plan/S20-P5-satellite.md, sections 4.2 to 4.5), held to the
 * brief before the set is opened:
 *
 * - the verdict, on made-up errors: every line of the table of bounds with its
 *   ends, the counts under which a bound is not tested, and every line of
 *   "what the grade means";
 * - the arithmetic of section 4.4, on the seven satellites that were seen while
 *   the rule was made (tests/fixtures/satellites/array-exam-open.json, read by
 *   the seat that wrote the grader), against the errors the brief prints, which
 *   another program worked out;
 * - the readers' tables: what stops a table before anything is computed, who is
 *   left out, who is "seen", and two readings compared cell by cell.
 *
 * No row here is of the closed set, and nothing here opens it. Each tolerance
 * is written in the comment before its first comparison.
 */
import { describe, expect, it } from 'vitest';
import BRIEF from '../docs/development/plan/S20-P5-satellite.md?raw';
import OPEN_JSON from './fixtures/satellites/array-exam-open.json';
import SEEN from './fixtures/satellites/array-exam-seen.json';
import { DEG } from '../src/physics/constants';
import { eclipseFraction } from '../src/orbit/eclipse';
import { nodeLocalTime } from '../src/orbit/kepler';
import { arrayLife, solarFlux } from '../src/orbit/power';
import {
  CLOSED_SET_SHA256, SECOND_SET_SHA256, batteryResult, compareReadings, comparisonReport, coverageProblems, examOrbit, examReport, examVerdict, gradeExam,
  joinTables, meanTimeNode, otherReadings, otherReport, outputLeft, rowKey, satelliteResults, seasonDate, spread, tableProblems, voltageLeft,
  type ArrayTable, type BatteryRow, type CellKind, type ExamMount, type InputRow, type PowerRow, type VerdictInput,
} from './satellite-array-exam.helper';

const OPEN = OPEN_JSON as unknown as ArrayTable;
const openResult = gradeExam(OPEN, { array: [], battery: [] });

/** n made-up satellites with one error each, or with the errors listed. */
const errors = (cell: CellKind, e: readonly number[]): VerdictInput['rows'] => e.map((x, k) => ({ name: `${cell} ${k}`, cell, e: x }));
const same = (n: number, e: number): number[] => Array.from({ length: n }, () => e);
/** Errors of ±x by turns: the mean is 0 for an even n and the root mean square is x. */
const swing = (n: number, x: number): number[] => Array.from({ length: n }, (_, k) => (k % 2 ? -x : x));

/** A closed set that passes everything: 14 triple-junction satellites, 4 older, three packings and four batteries, all exact. */
const good = (): { triple: number[]; older: number[]; seen: number; packings: number[]; batteries: number[] } => (
  { triple: same(14, 0), older: same(4, 0), seen: 0, packings: [0.74, 0.74, 0.74], batteries: same(4, 0) });
const verdict = (change: Partial<ReturnType<typeof good>>): ReturnType<typeof examVerdict> => {
  const g = { ...good(), ...change };
  return examVerdict({ rows: [...errors('triple', g.triple), ...errors('Si', g.older)], seen: g.seen, packings: g.packings, batteries: g.batteries });
};
const statuses = (v: ReturnType<typeof examVerdict>): string => (['B1', 'B2', 'B3', 'B4', 'B5'] as const).map((id) => v.bounds[id].status).join(', ');

describe('the bounds (section 4.5), on made-up errors', () => {
  it('passes a set without an error', () => {
    const v = verdict({});
    expect(statuses(v)).toBe('passed, passed, passed, passed, passed');
    expect([v.bounds.B1.n, v.bounds.B2.n, v.bounds.B3.n, v.bounds.B4.n, v.bounds.B5.n]).toEqual([14, 14, 18, 3, 4]);
  });

  it('B1: the mean of the triple-junction satellites within ±10 %, the ends included', () => {
    // Exact: 0.1 passes on both sides although fourteen tenths do not add up to 1.4 in binary; 1e-6 past it fails.
    for (const s of [1, -1]) {
      expect(verdict({ triple: same(14, s * 0.1) }).bounds.B1.status).toBe('passed');
      expect(verdict({ triple: same(14, s * 0.100001) }).bounds.B1.status).toBe('failed');
    }
    // one weight a satellite, and the sign counts: +20 % and −20 % cancel
    expect(verdict({ triple: swing(14, 0.2) }).triple.mean).toBeCloseTo(0, 15);
    // the older cells do not enter it
    expect(verdict({ older: same(4, 0.9) }).bounds.B1.status).toBe('passed');
  });

  it('B2: at least four fifths within ±20 %, none beyond ±35 %, the root mean square at most 20 %', () => {
    const b2 = (triple: number[]): string => verdict({ triple }).bounds.B2.status;
    // four fifths of ten is eight, included; seven of ten and seven of nine (77.8 %) are too few
    expect(b2([...swing(8, 0.05), 0.3, -0.3])).toBe('passed');
    expect(b2([...swing(7, 0.05), 0.3, -0.3, 0.3])).toBe('failed');
    expect(b2([...swing(7, 0.05), 0.3, -0.3])).toBe('failed');
    // 20 % itself is within, a millionth more is not: eight of ten at the end pass, seven do not
    expect(b2([...swing(8, 0.2), 0.2, -0.200001])).toBe('failed'); // the root mean square passes 20 % by a hair
    expect(b2([...swing(7, 0.05), 0.2, 0.25, -0.25])).toBe('passed');
    expect(b2([...swing(7, 0.05), 0.200001, 0.25, -0.25])).toBe('failed');
    // none beyond ±35 %, the end included, on either side
    for (const s of [1, -1]) {
      expect(b2([...swing(9, 0.05), s * 0.35])).toBe('passed');
      expect(b2([...swing(9, 0.05), s * 0.350001])).toBe('failed');
    }
    // the root mean square alone: ten at ±20 % give 20 %, the end; with nine of ten within ±20 % and one at 34 % it is past
    expect(b2(swing(10, 0.2))).toBe('passed');
    expect(b2([...swing(9, 0.19), 0.34])).toBe('failed');
    expect(spread([...swing(9, 0.19), 0.34]).within20).toBe(9);
  });

  it('B1 and B2 need eight triple-junction satellites', () => {
    expect(statuses(verdict({ triple: same(8, 0), older: same(8, 0) }))).toBe('passed, passed, passed, passed, passed');
    expect(statuses(verdict({ triple: same(7, 0), older: same(9, 0) }))).toBe('not tested, not tested, passed, passed, passed');
    // too few is not a failure, however far the seven are out
    expect(verdict({ triple: same(7, 0.9), older: same(9, 0) }).bounds.B1.status).toBe('not tested');
  });

  it('B3: both bounds again on all the satellites, sixteen of them or sixteen less those marked seen', () => {
    const b3 = (change: Parameters<typeof verdict>[0]): string => verdict(change).bounds.B3.status;
    expect(b3({ older: same(4, 0.5) })).toBe('failed'); // one beyond ±35 % is enough
    expect(b3({ triple: same(14, 0.09), older: same(4, 0.15) })).toBe('failed'); // the mean, 10.3 %
    expect(b3({ triple: same(14, 0.09), older: same(4, 0.13) })).toBe('passed'); // 9.9 %
    expect(b3({ older: same(2, 0) })).toBe('passed'); // 16
    expect(b3({ older: same(1, 0) })).toBe('not tested'); // 15
    expect(b3({ older: same(1, 0), seen: 1 })).toBe('passed'); // 15 of 16 − 1
    expect(b3({ older: [], seen: 1 })).toBe('not tested'); // 14 of 15
  });

  it('B4: the mean of the packings from 0.67 to 0.81, three of them at least', () => {
    const b4 = (packings: number[]): string => verdict({ packings }).bounds.B4.status;
    expect(b4(same(3, 0.67))).toBe('passed');
    expect(b4(same(3, 0.81))).toBe('passed');
    expect(b4([0.6, 0.7, 0.71])).toBe('passed'); // the mean counts, not each one
    expect(b4(same(3, 0.6699))).toBe('failed');
    expect(b4(same(3, 0.8101))).toBe('failed');
    expect(b4([0.5, 0.5])).toBe('not tested');
    expect(b4([])).toBe('not tested');
  });

  it('B5: three quarters of the batteries within ±20 % of the published depth, four of them at least', () => {
    const b5 = (batteries: number[]): string => verdict({ batteries }).bounds.B5.status;
    expect(b5([0.2, -0.2, 0, 0.9])).toBe('passed'); // three of four, the ends included
    expect(b5([0.2, -0.200001, 0, 0.9])).toBe('failed');
    expect(b5([0, 0, 0, 0.3, 0.3])).toBe('failed'); // three of five
    expect(b5([0, 0, 0])).toBe('not tested');
  });

  it('an empty set tests nothing', () => {
    const v = examVerdict({ rows: [], seen: 0, packings: [], batteries: [] });
    expect(statuses(v)).toBe('not tested, not tested, not tested, not tested, not tested');
    expect(v.arrayClass).toBe('outside C');
    // also when all of them were seen
    expect(examVerdict({ rows: [], seen: 16, packings: [], batteries: [] }).bounds.B3.status).toBe('not tested');
  });
});

describe('what the grade means (section 4.5)', () => {
  const few = { packings: [0.74, 0.74] }, bad = { packings: same(3, 0.9) };
  const older = same(4, 0.5), none: number[] = [];

  it.each([
    ['B1 to B4 passed', {}, 'C'],
    ['B4 not tested', few, 'C'],
    ['B3 failed', { older }, 'C for triple-junction cells only'],
    ['B3 not tested', { older: none }, 'C for triple-junction cells only'],
    ['B3 failed and B4 not tested', { older, ...few }, 'C for triple-junction cells only'],
    ['B3 and B4 not tested', { older: none, ...few }, 'C for triple-junction cells only'],
    ['B4 failed', bad, 'outside C'],
    ['B3 failed and B4 failed', { older, ...bad }, 'outside C'],
    ['B1 failed', { triple: same(14, 0.15) }, 'outside C'],
    ['B2 failed', { triple: [...swing(13, 0), 0.4] }, 'outside C'],
    ['B1 and B2 not tested', { triple: same(7, 0), older: same(9, 0) }, 'outside C'],
  ] as const)('%s', (_, change, arrayClass) => {
    expect(verdict(change as Parameters<typeof verdict>[0]).arrayClass).toBe(arrayClass);
  });

  it('gives the page the mean and the spread when the array is outside the class', () => {
    const says = verdict({ triple: same(14, 0.15), older: [] }).says.join('\n');
    expect(says).toContain('outside class C');
    expect(says).toContain('mean +15.0 %');
    expect(says).toContain('14 of 14 within ±20 %, the largest 15.0 %, root mean square 15.0 %');
    expect(says).toContain('B3 is not tested: mean +15.0 %');
    expect(says).toContain('(14 satellites, 16 are needed)');
  });

  it('leaves the battery’s class as it is when B5 fails or is not tested, and the array’s class does not feel it', () => {
    for (const [batteries, why] of [[same(4, 0.5), 'B5 failed'], [[0], 'B5 is not tested']] as const) {
      const v = verdict({ batteries: [...batteries] });
      expect(v.arrayClass).toBe('C');
      expect(v.says.join('\n')).toContain(`The battery's class stays as it is, and the page says so: ${why}.`);
    }
    expect(verdict({}).says.join('\n')).not.toContain('stays as it is');
  });
});

// ─── made-up satellites ─────────────────────────────────────────────────────

/** A made-up geostationary satellite whose array was read without a gap. */
const input = (name: string, change: Partial<InputRow> = {}): InputRow => ({
  name, launch: '2010-01-01', altitudeKm: 35786, inclinationDeg: 0, ltanH: null, ltanBy: null, orbit: 'geo', areaM2: 10, areaKind: 'panel', packing: null,
  cell: 'triple', cellBy: 'published', efficiency: 0.28, efficiencyBy: 'default', temperatureC: 53, temperatureBy: 'class', years: 15, yearsBy: 'published',
  mount: 'oneAxis', cantDeg: null, mountLine: 4, regulation: 'not published', ...change,
});
const power = (name: string, change: Partial<PowerRow> = {}): PowerRow => (
  { name, graded: true, stage: 'EOL', season: 'march', light: 'sunlight', watts: 2000, leftOut: null, ...change });
const low = (change: Partial<InputRow> = {}): InputRow => input('low', {
  altitudeKm: 700, inclinationDeg: 98.2, ltanH: 22.5, ltanBy: 'default', orbit: 'leo', temperatureC: 70, years: 5, mount: 'tracking', mountLine: 1, ...change });
const battery = (name: string, change: Partial<BatteryRow> = {}): BatteryRow => ({
  name, loadW: 900, loadBy: 'shadow', eclipseMin: 60, energyWh: 2000, energyBy: 'published', depth: 0.5, depthKind: 'reached', ...change });
const table = (t: Partial<ArrayTable>): ArrayTable => ({ inputs: [], powers: [], batteries: [], ...t });

describe('one row (section 4.4)', () => {
  it('comes within half a point of the errors the brief prints for the open set', () => {
    // Section 4.1's table, from a separate program with its own Sun. Tolerance fixed before the first run: 0.5 of a
    // percentage point. Measured: 0.1 at most. SMAP's life is 3.25 years here (the commissioning counted in, 4.3)
    // and 3 there, 0.1 of a point.
    const printed: [string, 'EOL' | 'BOL', string, number, number][] = [
      ['GOES-R', 'EOL', 'june', 52, -4.3], ['GOES-R', 'EOL', 'september', 33, -6.0], ['GOES-R', 'BOL', 'june', 52, 1.4], ['GOES-R', 'BOL', 'september', 33, -1.6],
      ['Galileo FOC', 'EOL', 'none', 57, 5.7], ['Sentinel-2', 'EOL', 'none', 18, 2.7], ['Sentinel-2', 'BOL', 'none', -10, -13.5], ['SMAP', 'BOL', 'none', 16, -3.2],
      ['Sentinel-3', 'EOL', 'none', 29, -18.8], ['Pleiades', 'EOL', 'june', -8, -9.8], ['GSAT-10', 'EOL', 'none', 43, -9.5],
    ];
    expect(openResult.rows).toHaveLength(printed.length);
    for (const [name, stage, season, main, rule] of printed) {
      const r = openResult.rows.find((x) => x.name === name && x.stage === stage && x.season === season)!;
      expect(Math.abs(r.e * 100 - rule), `${name} ${stage} ${season}`).toBeLessThanOrEqual(0.5);
      // main's errors are printed to the whole per cent: 0.5 of a point, and the last digit
      expect(Math.abs(r.eMain * 100 - main), `${name} ${stage} ${season}, main`).toBeLessThanOrEqual(1);
    }
    // "the mean of the six is −4.6 % and the root mean square 9.3 %", "6 of 6, 18.8 %": the same half point. GSAT-10 is shown and not counted.
    const { triple } = openResult.verdict;
    expect(triple.n).toBe(6);
    expect(triple.within20).toBe(6);
    expect(Math.abs(triple.mean! * 100 + 4.6)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(triple.rms! * 100 - 9.3)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(triple.worst! * 100 - 18.8)).toBeLessThanOrEqual(0.5);
    // and six are too few to grade
    expect(openResult.verdict.bounds.B1.status).toBe('not tested');
  });

  it('is P = S·η·A·I_d·L·k, by hand for a made-up satellite in March', () => {
    // 1361 W/m² over the Sun's distance squared at the equinox (0.9958 AU on 20 March, so 1372.5), 28 % of 10 m²,
    // I_d = 0.74 × 0.9081 × (1 − 0.0023 × 25) = 0.6334, fifteen years 0.8010, the Sun 0.1° from the equator: 1950 W.
    // Tolerance fixed before the first run: 0.2 %, twice what the distance is rounded to.
    const [r] = satelliteResults(input('a'), [power('a')]);
    expect(Math.abs(r.rule / 1950 - 1)).toBeLessThanOrEqual(0.002);
    expect(r.e).toBe((r.rule - 2000) / 2000);
    // main's rule beside it: 1361 × 2.8 × 0.77 × 0.995¹⁵ = 2721.8 W whatever the day; tolerance 1e-4, its rounding
    expect(Math.abs(r.main / 2721.8 - 1)).toBeLessThanOrEqual(1e-4);
  });

  it('takes an array that feeds its bus directly at its voltage when new, for triple-junction cells only', () => {
    // Section 3.2: 0.98, 0.97, 0.93 and 0.91 at the points, exact; 1 with no fluence and the last value past the last point.
    expect([0, 1.5e13, 3e13, 1e14, 5e14, 1e15, 4e15].map(voltageLeft).map((x) => Number(x.toFixed(12)))).toEqual([1, 0.99, 0.98, 0.97, 0.93, 0.91, 0.91]);
    expect(voltageLeft(Math.sqrt(1e14 * 5e14))).toBeCloseTo(0.95, 12); // half way in the logarithm
    const left = (change: Partial<InputRow>, p: Partial<PowerRow>): number => satelliteResults(input('a', change), [power('a', p)])[0].left;
    const none = { stage: 'BOL', season: 'none' } as const;
    expect(left({ regulation: 'DET' }, none)).toBeCloseTo(0.91, 12); // fifteen years in geostationary orbit are 1e15
    expect(left({ regulation: 'PPT' }, none)).toBe(1);
    expect(left({ regulation: 'not published' }, none)).toBe(1);
    expect(left({ regulation: 'DET', cell: 'GaAs', efficiency: 0.18 }, none)).toBe(1);
    // at the end of life the voltage does not enter
    expect(left({ regulation: 'DET' }, {})).toBe(arrayLife('geo', 15));
  });

  it('ages and heats the older cells by the figures of 4.4', () => {
    // Transcription: exact.
    expect(outputLeft('Si', 'leo', 1)).toBeCloseTo(0.9625, 12);
    expect(outputLeft('GaAs', 'leo', 1)).toBeCloseTo(0.9725, 12);
    expect(outputLeft('dual', 'leo', 1)).toBeCloseTo(0.9725, 12);
    expect(outputLeft('Si', 'geo', 1)).toBeCloseTo(0.96, 12);
    expect(outputLeft('GaAs', 'geo', 1)).toBeCloseTo(0.9875, 12);
    expect(outputLeft('dual', 'geo', 2)).toBeCloseTo(0.9875 ** 2, 12);
    expect(outputLeft('Si', 'meo', 1)).toBeCloseTo(0.96, 12);
    expect(outputLeft('GaAs', 'meo', 1)).toBeCloseTo(0.9725, 12);
    expect(outputLeft('triple', 'leo', 5)).toBe(arrayLife('leo', 5));
    const id = (cell: CellKind): number => satelliteResults(low({ cell }), [power('low', { season: 'june' })])[0].Id;
    // 42 K above 28 °C, over a packing of 0.74 and an assembly of 0.9081; tolerance 1e-4, the assembly's rounding
    for (const [cell, c] of [['Si', 0.0046], ['GaAs', 0.0022], ['dual', 0.0023], ['triple', 0.0023]] as const) expect(Math.abs(id(cell) - 0.74 * 0.9081 * (1 - c * 42))).toBeLessThanOrEqual(1e-4);
  });

  it('takes the packing of a cell area as 1, of an area laid with cells as 0.90, the satellite’s own for a panel, else 0.74', () => {
    const [cells] = satelliteResults(input('a', { areaKind: 'cell' }), [power('a')]), [own] = satelliteResults(input('a', { packing: 0.8 }), [power('a')]);
    const [panel] = satelliteResults(input('a'), [power('a')]), [unstated] = satelliteResults(input('a', { areaKind: 'unstated' }), [power('a')]);
    const [laid] = satelliteResults(input('a', { areaKind: 'laid' }), [power('a')]);
    expect([cells.packing, laid.packing, own.packing, panel.packing, unstated.packing]).toEqual(['cell area', 'laid with cells', 'own', 'default', 'default']);
    expect(laid.rule / cells.rule).toBeCloseTo(0.9, 12);
    expect(own.rule / cells.rule).toBeCloseTo(0.8, 12);
    expect(panel.rule / cells.rule).toBeCloseTo(0.74, 12);
    expect(unstated.rule).toBe(panel.rule);
    // main's rule has no packing
    expect(own.main).toBe(cells.main);
  });

  it('compares an orbit average with the power × the sunlit part', () => {
    const [sun, mean] = satelliteResults(low(), [power('low', { season: 'june' }), power('low', { season: 'june', light: 'mean', graded: false })]);
    // the closed form of the eclipse at that day's β, against the shadow walked: 0.001 of a revolution (tests/eclipse.test.ts, V-E3)
    expect(Math.abs(mean.rule / sun.rule - (1 - eclipseFraction(700e3, mean.beta!)))).toBeLessThanOrEqual(0.001);
    expect(mean.main / sun.main).toBeCloseTo(mean.daylight, 12);
    // with no season when new, or on an orbit whose β the date does not give, the shadow is that of β = 0: exact
    const middle = 1 - eclipseFraction(700e3, 0);
    expect(satelliteResults(low(), [power('low', { stage: 'BOL', season: 'none', light: 'mean' })])[0].daylight).toBe(middle);
    const free = low({ ltanH: null, ltanBy: null, inclinationDeg: 35, mountLine: 2 });
    expect(satelliteResults(free, [power('low', { season: 'june', light: 'mean' }), power('low', { season: 'none', light: 'mean' })]).map((r) => r.daylight)).toEqual([middle, middle]);
  });

  it('puts a figure with no season on the worst day when old, and at 1 AU at the best angle when new', () => {
    const [old, young] = satelliteResults(input('a', { launch: '2010-10-01' }), [power('a', { season: 'none' }), power('a', { stage: 'BOL', season: 'none', graded: false })]);
    // in geostationary orbit the worst day is the June solstice, within a week: the distance to the Sun grows until July
    expect(Math.abs(old.jd! - seasonDate('june', Date.UTC(2010, 9, 1) / 86400e3 + 2440587.5))).toBeLessThanOrEqual(7);
    expect(Math.abs(old.beta! / DEG - 23.4)).toBeLessThanOrEqual(0.2);
    expect(young.jd).toBeNull();
    expect([young.flux, young.k]).toEqual([1361, 1]);
    // round a drum the best is 1/π, and on a date cos β/π (section 4.4)
    const drum = satelliteResults(input('a', { mount: 'spinner', mountLine: 5 }), [power('a', { stage: 'BOL', season: 'none' }), power('a', { season: 'june', graded: false })]);
    expect(drum[0].k).toBeCloseTo(1 / Math.PI, 12);
    expect(drum[1].k).toBeCloseTo(Math.cos(drum[1].beta!) / Math.PI, 12);
    expect(Math.abs(drum[1].beta! / DEG - 23.4)).toBeLessThanOrEqual(0.1);
  });

  it('gives a one-axis wing its cant, leaning to the Sun’s side whichever that is', () => {
    // β of a morning and an evening node have opposite signs, so the same wing must do the same work: 0.5 % for the
    // equation of time, which moves the two orbits' β apart. 22.5° stands for a β of 17 to 27°, where cos(β − cant) > 0.99.
    const at = (ltanH: number, cantDeg: number | null): number => satelliteResults(low({ ltanH, ltanBy: 'published', mount: 'oneAxis', mountLine: 4, cantDeg }), [power('low', { season: 'none' })])[0].k;
    const evening = at(22.5, 22.5), morning = at(10.5, 22.5);
    expect(evening).toBeGreaterThan(0.99);
    expect(morning).toBeGreaterThan(0.99);
    expect(Math.abs(evening - morning)).toBeLessThanOrEqual(0.005);
    expect(at(22.5, null)).toBeLessThan(0.93);
  });

  it('faces a wing fixed along the orbit’s normal to the side the Sun is on', () => {
    // SMAP's handbook prints its β over the year, 58 to 89°. Tolerance fixed before the first run: 1° on the lower end, so
    // k = sin β on the year's worst day from sin 57° to sin 59°; and the same at the opposite node, where β is negative.
    const at = (ltanH: number): ReturnType<typeof satelliteResults>[0] => satelliteResults(low({ altitudeKm: 679.4, ltanH, mount: 'sunSide', mountLine: 3 }), [power('low', { season: 'none' })])[0];
    for (const [ltanH, side] of [[18, 1], [6, -1]] as const) {
      const r = at(ltanH);
      expect(r.k).toBeGreaterThanOrEqual(Math.sin(57 * DEG));
      expect(r.k).toBeLessThanOrEqual(Math.sin(59 * DEG));
      expect(Math.sign(r.beta!)).toBe(side);
    }
  });

  it('never gives a mount less than a tenth of the Sun, and marks the row', () => {
    // a wing fixed along the orbit's normal on a noon orbit, which the table's checks refuse: here only the arithmetic
    const [r] = satelliteResults(low({ ltanH: 12, mount: 'sunSide' }), [power('low', { season: 'none' })]);
    expect(r.k).toBe(0.1);
    expect(r.floored).toBe(true);
  });

  it('turns the plane with the mean Sun, as the sources print the local time', () => {
    // The true Sun agrees with the mean one on 15 April, 13 June, 1 September and 25 December, to half a minute (the
    // equation of time is 0 on those days); the orbit, turned by J2, keeps the time to 0.01 h over the year.
    // Tolerance fixed before the first run: 0.02 h.
    const jd0 = Date.UTC(2016, 1, 16) / 86400e3 + 2440587.5; // where the two differ by 14 minutes
    const o = examOrbit({ altitudeKm: 814.5, inclinationDeg: 98.65, ltanH: 22, orbit: 'leo' }, jd0);
    expect(o.raan).toBe(meanTimeNode(22, jd0));
    for (const [month, day] of [[3, 15], [5, 13], [8, 1], [11, 25]]) expect(Math.abs(nodeLocalTime(meanTimeNode(22, Date.UTC(2016, month, day) / 86400e3 + 2440587.5), Date.UTC(2016, month, day) / 86400e3 + 2440587.5) - 22)).toBeLessThanOrEqual(0.02);
    expect(Math.abs((nodeLocalTime(o.raan, jd0) - 22) * 60 + 14)).toBeLessThanOrEqual(1);
  });

  it('dates a season within the year after the launch', () => {
    const jd = (y: number, m: number, d: number, h = 0): number => Date.UTC(y, m - 1, d, h) / 86400e3 + 2440587.5;
    expect(seasonDate('june', jd(2016, 11, 19))).toBe(jd(2017, 6, 21, 12));
    expect(seasonDate('december', jd(2016, 11, 19))).toBe(jd(2016, 12, 21, 12));
    expect(seasonDate('march', jd(2016, 3, 20))).toBe(jd(2016, 3, 20, 12));
    expect(seasonDate('september', jd(2016, 9, 23))).toBe(jd(2017, 9, 22, 12));
    const [r] = satelliteResults(input('a'), [power('a', { season: 'september' })]);
    expect(r.flux).toBe(solarFlux(jd(2010, 9, 22, 12)));
  });

  it('holds a battery’s depth to load × eclipse / (0.9 × energy), where the row can be graded', () => {
    // Exact: 900 W for an hour from 2000 Wh through 0.9 is a depth of one half.
    expect(batteryResult(battery('b'))).toMatchObject({ depth: 0.5, e: 0, graded: true });
    expect(batteryResult(battery('b', { depth: 0.4, depthKind: 'expected' })).e).toBeCloseTo(0.25, 12);
    // section 4.5: a load in the shadow, a length, an energy and a depth that is reached or expected
    const why = (change: Partial<BatteryRow>): string => { const r = batteryResult(battery('b', change)); expect(r.graded).toBe(false); expect(r.e).toBeNull(); return r.why; };
    expect(why({ loadW: null, loadBy: null })).toBe('no load');
    expect(why({ eclipseMin: null, energyWh: null, energyBy: null })).toBe('no eclipse, no energy');
    expect(why({ depth: null, depthKind: null })).toBe('no depth');
    expect(why({ loadBy: 'not said' })).toBe('the load is not said to be in the shadow');
    expect(why({ depthKind: 'limit' })).toBe('the depth is a limit');
    expect(why({ depthKind: "season's average" })).toContain('average');
    // The brief knew GOES-R at −4 to +3 % and Galileo at +7 to +26 %, by which figures are taken; tolerance 0.5 of a point on its ends.
    const [goes, galileo] = openResult.batteries;
    expect(Math.abs(goes.e! * 100 - 3)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(galileo.e! * 100 - 26)).toBeLessThanOrEqual(0.5);
  });
});

// ─── the tables ─────────────────────────────────────────────────────────────

describe('the readers’ tables', () => {
  it('names the closed file by the digest in the brief', () => {
    for (const digest of [CLOSED_SET_SHA256, SECOND_SET_SHA256]) {
      expect(digest).toMatch(/^[0-9a-f]{64}$/);
      expect(BRIEF).toContain(`\n    ${digest}\n`);
    }
  });

  it('leaves a cell type that is not published out of the second set, and out of that one only (section 4.6)', () => {
    const t = (change: Partial<InputRow>, p: Partial<PowerRow> = {}): ArrayTable => table({ inputs: [input('x', change)], powers: [power('x', p)] });
    const byYear = t({ cellBy: 'year' }), left = t({ cellBy: 'year' }, { leftOut: 'E5' });
    expect([tableProblems(byYear), tableProblems(byYear, true)]).toEqual([[], [expect.stringMatching(/not published is left out of the second set/)]]);
    expect([tableProblems(left), tableProblems(left, true)]).toEqual([[expect.stringMatching(/only the second set/)], []]);
    expect(tableProblems(t({ cellBy: 'published' }, { leftOut: 'E5' }), true)).toEqual([expect.stringMatching(/but one is written/)]);
    expect(gradeExam(left, { array: [], battery: [] }, true)).toMatchObject({ rows: [], leftOut: [{ key: 'x', why: 'E5' }] });
    expect(() => gradeExam(byYear, { array: [], battery: [] }, true)).toThrow(/second set/);
    // one that was never launched has no date to walk a year from, and 4.6 does not admit it
    const never = t({ launch: null, cellBy: 'published' }, { leftOut: 'E0' });
    expect([tableProblems(never), tableProblems(never, true)]).toEqual([[expect.stringMatching(/only the second set/)], []]);
    expect(tableProblems(t({ cellBy: 'published' }, { leftOut: 'E0' }), true)).toEqual([expect.stringMatching(/but a launch is written/)]);
    expect(tableProblems(t({ launch: null, cellBy: 'published' }), true)).toEqual([expect.stringMatching(/the launch date is not/)]);
  });

  it('reads a doubt the other way without touching the settled table', () => {
    const t: ArrayTable = { inputs: [input('x'), input('y')], powers: [power('x'), power('y')], batteries: [] }, before = structuredClone(t), seen = { array: [], battery: [] };
    const [half, out] = otherReadings(t, seen, [
      { reading: 'half the power', powers: { x: { watts: power('x').watts! / 2 } } }, { reading: 'no area', inputs: { x: { areaM2: null } }, powers: { x: { leftOut: 'E2' } } },
    ]);
    const settled = gradeExam(t, seen).verdict;
    // twice the ratio of x, none of y: (1 + 2e₀ + 1)/2 for the mean, where both had e₀
    expect(half.verdict.all.mean!).toBeCloseTo(settled.all.mean! + (1 + settled.all.mean!) / 2, 12);
    expect([out.verdict.all.n, out.reading]).toEqual([1, 'no area']);
    expect(t).toEqual(before);
    expect(() => otherReadings(t, seen, [{ reading: 'a name it has not', powers: { z: { watts: 1 } } }])).toThrow(/no z/);
    expect(otherReport(settled, [half, out]).split('\n').filter((l) => l.startsWith('| '))).toHaveLength(5);
  });

  it('finds nothing wrong with the open set', () => {
    expect(tableProblems(OPEN)).toEqual([]);
  });

  it('counts a satellite once, leaves out those of E1 to E4 and does not count the seen', () => {
    const t = table({
      inputs: [
        input('counted', { packing: 0.7 }), input('seen', { packing: 0.9 }),
        input('no power', { packing: 0.75 }), input('no area', { areaM2: null, areaKind: null }), input('no mount', { mount: null, mountLine: 6 }), input('eccentric'),
      ],
      powers: [
        power('counted'), power('counted', { stage: 'BOL', season: 'none', graded: false }), power('counted', { stage: null, season: 'none', graded: false }), power('seen'),
        power('no power', { stage: null, season: null, light: null, watts: null, leftOut: 'E1' }), power('no area', { leftOut: 'E2' }), power('no mount', { leftOut: 'E3' }), power('eccentric', { leftOut: 'E4' }),
      ],
      batteries: [battery('counted'), battery('seen too'), battery('counted once more', { depthKind: 'limit' })],
    });
    expect(tableProblems(t)).toEqual([]);
    const x = gradeExam(t, { array: ['seen', 'elsewhere'], battery: ['seen too'] });
    // the figure without a label is not compared, and the other stage's is computed and not graded
    expect(x.rows.map((r) => [r.key, r.graded])).toEqual([['counted', true], ['counted', false], ['seen', true]]);
    expect(x.leftOut).toEqual([{ key: 'no power', why: 'E1' }, { key: 'no area', why: 'E2' }, { key: 'no mount', why: 'E3' }, { key: 'eccentric', why: 'E4' }]);
    expect(x.verdict.all.n).toBe(1);
    expect(x.verdict.all.mean).toBe(x.rows[0].e);
    expect(x.verdict.bounds.B3.measured).toContain('(1 satellites, 15 are needed)');
    // a packing needs no power, so one left out for want of it still counts for B4; a seen one does not
    expect(x.packings.map((p) => p.key)).toEqual(['counted', 'no power']);
    expect(x.verdict.bounds.B5.n).toBe(1);
    expect([x.seenArray, x.seenBattery, x.seenNowhere]).toEqual([['seen'], ['seen too'], ['elsewhere']]);
    const report = examReport(t, x, { title: 'made up', heading: ['a line'], graded: true });
    expect(report).toContain('Left out before anything was computed: no power (E1); no area (E2); no mount (E3); eccentric (E4).');
    expect(report).toContain('| B1 | not tested | 1 |');
    expect(report.split('\n').filter((l) => l.startsWith('| seen |') && l.endsWith('| seen, no |'))).toHaveLength(1);
  });

  it('stops before anything is computed on a table that section 4.3 does not allow', () => {
    const one = (change: Partial<InputRow>, p: Partial<PowerRow> = {}): string[] => tableProblems(table({ inputs: [input('x', change)], powers: [power('x', p)] }));
    expect(one({})).toEqual([]);
    // what a source may leave open: the day of the launch, a geostationary altitude, a cant that a tracking wing does not use
    expect([...one({ launch: '2018-05' }), ...one({ altitudeKm: null, inclinationDeg: null }), ...one({ mount: 'tracking', mountLine: 1, cantDeg: 20 })]).toEqual([]);
    const cases: [string[], RegExp][] = [
      [one({ launch: '1 May 2010' }), /launch date/], [one({ launch: null }), /launch date/], [one({ areaM2: null }), /no area/], [one({ packing: 74 }), /packing/], [one({ efficiency: 28 }), /share of 1/],
      [one({ efficiency: 0.3 }), /default efficiency/], [one({ temperatureC: 70 }), /temperature by class is 53/], [one({ yearsBy: 'default', years: 10 }), /not 15/],
      [one({ altitudeKm: 700 }), /not the orbit class geo/], [one({ mountLine: 3 }), /does not fit line 3/], [one({ mount: null }), /does not fit/], [one({ cantDeg: -5 }), /cant/],
      [one({ regulation: null }), /no regulation/], [one({ ltanH: 6 }), /local time/], [one({}, { watts: null }), /no power on a row/], [one({}, { stage: null }), /never graded/],
      [one({}, { season: null }), /needs its season/], [one({}, { leftOut: 'E2' }), /but an area is written/], [one({}, { leftOut: 'E1' }), /but a power is written/],
      [one({}, { graded: false }), /no graded row/],
      [tableProblems(table({ inputs: [input('x')] })), /no power row/], [tableProblems(table({ powers: [power('x')] })), /without an input row/],
      [tableProblems(table({ inputs: [input('x'), input('x')], powers: [power('x')] })), /two input rows/],
      [tableProblems(table({ inputs: [input('x')], powers: [power('x'), power('x')] })), /two graded rows/],
      [tableProblems(table({ inputs: [input('x')], powers: [power('x', { stage: 'BOL' }), power('x', { graded: false })] })), /the end of life is published/],
      [tableProblems(table({ batteries: [battery('x', { energyBy: null })] })), /energy does not say/], [tableProblems(table({ batteries: [battery('x', { depth: 50 })] })), /share of 1/],
      [tableProblems(table({ batteries: [battery('x'), battery('x')] })), /two battery rows/],
    ];
    for (const [problems, why] of cases) expect(problems.some((p) => why.test(p)), `${why}: ${problems.join('; ')}`).toBe(true);
    // the mounts' list, line by line, on a low orbit: the first number is how far the node lies from 06:00 or 18:00
    const fits = (mount: ExamMount, mountLine: number, change: Partial<InputRow>): boolean => tableProblems(table({ inputs: [low({ ltanBy: 'published', ...change, mount, mountLine })], powers: [power('low')] })).length === 0;
    const free = { ltanH: null, ltanBy: null } as const;
    expect([fits('tracking', 1, {}), fits('tracking', 2, {}), fits('tracking', 2, free), fits('oneAxis', 4, {}), fits('oneAxis', 4, free), fits('oneAxis', 3, {})]).toEqual([true, false, true, true, false, false]);
    for (const [ltanH, sunSide, tracking, oneAxis] of [[18, true, true, false], [5, true, true, false], [16.9, false, true, false], [8, false, true, false], [8.1, false, false, true], [22.5, false, false, true]] as const) {
      expect([fits('sunSide', 3, { ltanH }), fits('tracking', 3, { ltanH }), fits('oneAxis', 4, { ltanH })], `${ltanH} h`).toEqual([sunSide, tracking, oneAxis]);
    }
    expect([fits('spinner', 5, free), fits('spinner', 4, free)]).toEqual([true, false]);
    expect(() => gradeExam(table({ inputs: [input('x', { mount: null })], powers: [power('x')] }), SEEN)).toThrow(/cannot be graded/);
  });

  it('knows two arrays of one satellite apart, and gives the satellite one weight', () => {
    const two = [input('twice', { variant: 'first array' }), input('twice', { variant: 'second array' })];
    const rows = (graded: boolean): PowerRow[] => [power('twice', { variant: 'first array' }), power('twice', { variant: 'second array', graded, leftOut: null })];
    expect(two.map(rowKey)).toEqual(['twice (first array)', 'twice (second array)']);
    expect(tableProblems(table({ inputs: two, powers: rows(true) }))).toEqual([expect.stringMatching(/one weight/)]);
    const t = table({ inputs: two, powers: rows(false) });
    expect(tableProblems(t)).toEqual([]);
    expect(gradeExam(t, { array: [], battery: [] }).verdict.all.n).toBe(1);
    // the overlap's list may name the satellite or one array of it
    expect(gradeExam(t, { array: ['twice'], battery: [] }).verdict.all.n).toBe(0);
    expect(gradeExam(t, { array: ['twice (second array)'], battery: [] }).verdict.all.n).toBe(1);
  });

  it('asks for every satellite of the closed file, by its name', () => {
    const t = table({
      inputs: [input('a'), input('b', { variant: '1' }), input('b', { variant: '2' })], batteries: [battery('a'), battery('b', { variant: '1' }), battery('b', { variant: '2' })],
    });
    expect(coverageProblems(t, ['a', 'b', 'b'])).toEqual([]);
    expect(coverageProblems(t, ['a', 'b', 'b', 'c'])).toEqual(['c: 0 input rows, and the closed file has the satellite 1 times', 'c: 0 battery rows, and the closed file has the satellite 1 times']);
    expect(coverageProblems(t, ['A', 'b'])).toHaveLength(6);
    // the open set may show a satellite without a grade, the closed one may not
    const shown = { ...t, powers: [power('a', { graded: false })], inputs: [input('a')], batteries: [], shown: ['a'] };
    expect(tableProblems(shown)).toEqual([]);
    expect(coverageProblems({ ...t, shown: ['a'] }, ['a', 'b', 'b'])).toEqual([expect.stringMatching(/only the open set/)]);
  });

  it('puts a table’s files together, and compares two readings cell by cell', () => {
    const quote = { evidence: { areaM2: { quote: 'ten square metres', place: 'p. 1' } } };
    const first = joinTables([{ reader: 'first', inputs: [input('a', quote), input('b')] }, { powers: [power('a'), power('a', { stage: 'BOL', graded: false }), power('b')] }]);
    expect([first.reader, first.inputs.length, first.powers.length, first.batteries.length]).toEqual(['first', 2, 3, 0]);
    const second = joinTables([{ inputs: [input('b'), input('a', { note: 'another word' })] }, { powers: [power('b'), power('a'), power('a', { stage: 'BOL', graded: false })] }]);
    const agree = compareReadings(first, second);
    // 21 input cells and 5 of each power row; the order of the rows, the notes and the quotes are not compared
    expect(agree).toEqual({ cells: 2 * 21 + 3 * 5, differ: [] });
    const third = joinTables([{ inputs: [input('a', { areaM2: 11, areaKind: 'laid' }), input('b')] }, { powers: [power('a', { season: 'none' }), power('b')] }]);
    const c = compareReadings(first, third);
    expect(c.differ.map((d) => [d.key, d.part, d.row, d.column, d.a, d.b])).toEqual([
      ['a', 'inputs', '', 'areaM2', 10, 11], ['a', 'inputs', '', 'areaKind', 'panel', 'laid'], ['a', 'powers', 'graded', 'season', 'march', 'none'], ['a', 'powers', 'not graded 1', 'the whole row', 'read', 'no row'],
    ]);
    const report = comparisonReport(c, ['two files']);
    expect(report).toContain(`4 of ${c.cells} cells differ.`);
    expect(report).toContain('| a | inputs | areaM2 | 10 | 11 | "ten square metres" (p. 1) |  |');
    expect(report).toContain('| a | inputs | areaKind | panel | laid | "ten square metres" (p. 1) |  |');
  });
});
