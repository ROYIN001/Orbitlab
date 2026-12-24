/**
 * Orbit data messages (P3-E7, Task 4): src/astro/tools/odm.ts, a reader and a writer of the CCSDS Orbit Parameter Message
 * and Orbit Ephemeris Message in KVN, against the fixtures of tests/fixtures/astro/tools/odm/ (odm.json and the .opm and
 * .oem files, all made by make_odm_fixture.py there, none by hand; no example of the standard is among them).
 *
 * The cases are the rows of the task's table, with the row's name as the title. A number is held in metres and written
 * in kilometres, and comes back bit for bit (`Object.is`); a file from another tool gives the correctly rounded value of
 * its text, within 2 steps of a double of Orekit's own reading; an epoch that came from a text of at most nine decimals
 * comes back as its canonical text and the same two parts; any other date comes back within 7e-10 s. The text files are
 * read with readFileSync and their CR LF made LF, so that a checkout whose tool converted the line ends does not fail
 * a comparison character for character; the writer's own text is compared as it is. The CR LF, CR and byte-order-mark
 * forms are built here by replacement. A step is one step of a double (the distance of the two bit patterns).
 */
import { describe, expect, it } from 'vitest';
import {
  numberOf, numberText, parseOem, parseOpm, writeOem, writeOpm,
  type OdmError, type OdmErrorCode, type OdmHeader, type OdmResult, type Oem, type Opm,
} from '../src/astro/tools/odm';
import type { Jd2 } from '../src/astro/base/time';
import type { State } from '../src/astro/base/frames';
import type { V3 } from '../src/astro/base/geodesy';

// the project has no node types (tsconfig: vite/client only): node's file system is loaded through a non-literal import
const load = (id: string): Promise<unknown> => import(/* @vite-ignore */ id);
const { readFileSync, readdirSync } = (await load('node:fs')) as {
  readFileSync(path: URL, encoding: 'utf8'): string;
  readdirSync(path: URL): string[];
};
const where = (name: string) => new URL(`./fixtures/astro/tools/odm/${name}`, import.meta.url);
/** a fixture file as text, CR LF made LF */
const read = (name: string) => readFileSync(where(name), 'utf8').replace(/\r\n/g, '\n');
// odm.json is parsed here and not imported: the importer turns the -0 of its numbers into 0
const fixture: unknown = JSON.parse(readFileSync(where('odm.json'), 'utf8'));

interface Num { x: number; text3: string; text0: string }
interface Epoch { text: string; a: number; b: number; canonical: string }
interface DateCase { mjd: number; fraction: number; splits: Jd2[] }
interface Reading { exact: number[]; orekit: number[] }
interface Broken { file: string; code: OdmErrorCode; line: number | null }
interface Refusal { name: string; kind: 'opm' | 'oem'; changes: [(string | number)[], unknown][]; code: OdmErrorCode }
const F = fixture as {
  numbers: Num[]; baseOpm: Opm; baseOem: Oem; epochs: Epoch[]; dates: DateCase[]; opm: Opm; oem: Oem;
  referenceReading: { opm: Reading; oem: Reading }; broken: Broken[]; writerRefuses: Refusal[];
};
const NUMBERS = F.numbers;
const EPOCHS = F.epochs;
const DATES = F.dates;
const BROKEN = F.broken;
const REFUSALS = F.writerRefuses;
const BASE_OPM = F.baseOpm;
const BASE_OEM = F.baseOem;
const SHIFTS = [3, 0] as const;
const CODES: OdmErrorCode[] = [
  'not-an-odm', 'unsupported-version', 'missing-keyword', 'keyword-out-of-place', 'unknown-keyword', 'bad-line', 'bad-number',
  'bad-epoch', 'bad-unit', 'empty-segment', 'not-ascending', 'outside-segment-span', 'time-system-changes', 'not-finite',
];

// ---- local helpers: nothing here goes through the module under test
/** The first place where two values differ: texts equal, every number `Object.is`, an absent key and `undefined` alike. */
function firstDifference(a: unknown, b: unknown, path: string): string | null {
  if (typeof a === 'number' || typeof b === 'number') {
    return typeof a === 'number' && typeof b === 'number' && Object.is(a, b) ? null : `${path}: ${String(a)} against ${String(b)}`;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return `${path}: not arrays of one length`;
    for (let i = 0; i < a.length; i++) {
      const d = firstDifference(a[i], b[i], `${path}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  if (a !== null && typeof a === 'object' && b !== null && typeof b === 'object') {
    const x = a as Record<string, unknown>;
    const y = b as Record<string, unknown>;
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      if (x[k] === undefined && y[k] === undefined) continue;
      const d = firstDifference(x[k], y[k], `${path}.${k}`);
      if (d) return d;
    }
    return null;
  }
  return a === b ? null : `${path}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`;
}
const expectSame = (actual: unknown, expected: unknown, label: string) => expect(firstDifference(actual, expected, label), label).toBeNull();

const f64 = new Float64Array(1);
const i64 = new BigInt64Array(f64.buffer);
const ordinal = (x: number): bigint => {
  f64[0] = x;
  const b = i64[0];
  return b < 0n ? -(b & 0x7fffffffffffffffn) : b;
};
/** The distance of two finite doubles in steps of a double (+0 and -0 are 0 apart). */
const steps = (x: number, y: number): number => Number(ordinal(x) > ordinal(y) ? ordinal(x) - ordinal(y) : ordinal(y) - ordinal(x));

/** The sum of doubles to within a step of the result (Shewchuk's partial sums, as Python's math.fsum). */
function exactSum(xs: number[]): number {
  const partials: number[] = [];
  for (let x of xs) {
    let i = 0;
    for (let j = 0; j < partials.length; j++) {
      let y = partials[j];
      if (Math.abs(x) < Math.abs(y)) { const t = x; x = y; y = t; }
      const hi = x + y;
      const lo = y - (hi - x);
      if (lo !== 0) partials[i++] = lo;
      x = hi;
    }
    partials.length = i;
    partials.push(x);
  }
  return partials.reduce((s, v) => s + v, 0);
}
/** x - y in seconds, part by part: the four parts summed once, so that no split of the date costs a digit. */
const diff = (x: Jd2, y: Jd2) => exactSum([x.a, x.b, -y.a, -y.b]) * 86400;

/** Mulberry32, as src/physics/sim/seed.ts has it (not imported: this test reads nothing of src outside astro). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const describeError = (e: OdmError) => `${e.code} at line ${e.line}: ${e.text}`;
/** The value of a result that must be one. */
function good<T>(r: OdmResult<T>, label: string): T {
  expect(r.ok, `${label}: ${r.ok ? '' : describeError(r.error)}`).toBe(true);
  if (!r.ok) throw new Error(label);
  return r.value;
}
/** The error of a result that must be one. */
function bad<T>(r: OdmResult<T>, label: string): OdmError {
  expect(r.ok, `${label} is refused`).toBe(false);
  if (r.ok) throw new Error(label);
  return r.error;
}

const BASE_OPM_TEXT = read('base.opm');
const BASE_OEM_TEXT = read('base.oem');
const lineStarting = (text: string, start: string) => {
  const found = text.split('\n').filter((l) => l.startsWith(start));
  expect(found, `a line of ${start}`).toHaveLength(1);
  return found[0];
};
/** `from` is in the text once; the text with `to` in its place. */
function rep(text: string, from: string, to: string): string {
  const parts = text.split(from);
  expect(parts.length, `${JSON.stringify(from)} occurs once`).toBe(2);
  return parts.join(to);
}
const lineNumberOf = (text: string, line: string) => text.split('\n').indexOf(line) + 1;
const EPOCH_LINE = lineStarting(BASE_OPM_TEXT, 'EPOCH = ');
const withEpoch = (text: string) => rep(BASE_OPM_TEXT, EPOCH_LINE, `EPOCH = ${text}`);
const withHeader = <T extends { header: OdmHeader }>(m: T, h: Partial<OdmHeader>): T => ({ ...m, header: { ...m.header, ...h } });

describe('astro tools odm', () => {
  it('the fixture is whole', () => {
    expect(NUMBERS).toHaveLength(2044);
    expect(EPOCHS).toHaveLength(300);
    expect(DATES).toHaveLength(200);
    for (const d of DATES) expect(d.splits).toHaveLength(3);
    expect(BROKEN).toHaveLength(41);
    expect(new Set(BROKEN.map((b) => b.file)).size).toBe(41);
    expect(new Set(BROKEN.map((b) => b.code)).size).toBe(14);
    for (const b of BROKEN) expect(read(`broken/${b.file}`).length, b.file).toBeGreaterThan(0);
    expectSame(good(parseOpm(BASE_OPM_TEXT), 'base.opm'), BASE_OPM, 'base.opm');
    expectSame(good(parseOem(BASE_OEM_TEXT), 'base.oem'), BASE_OEM, 'base.oem');
  });

  it("a number's text", () => {
    NUMBERS.forEach((n, i) => {
      expect(numberText(n.x, 3), `number ${i} (${n.x}) at shift 3`).toBe(n.text3);
      expect(numberText(n.x, 0), `number ${i} (${n.x}) at shift 0`).toBe(n.text0);
    });
  });

  it('a number comes back', () => {
    NUMBERS.forEach((n, i) => {
      for (const k of SHIFTS) {
        const text = numberText(n.x, k);
        expect(text, `number ${i} at shift ${k}`).not.toBeNull();
        expect(numberOf(text as string, k), `number ${i} (${n.x}) through its text at shift ${k}`).toBe(n.x);
        expect(numberOf(k === 3 ? n.text3 : n.text0, k), `number ${i} (${n.x}) from the fixture's text at shift ${k}`).toBe(n.x);
      }
    });
  });

  it("the writer's text", () => {
    expect(good(writeOpm(F.opm), 'opm')).toBe(read('written.opm'));
    expect(good(writeOem(F.oem), 'oem')).toBe(read('written.oem'));
    // version 3.0 whatever header.version holds
    expect(good(writeOpm({ ...F.opm, header: { ...F.opm.header, version: '2.0' } }), 'opm 2.0')).toBe(read('written.opm'));
    expect(good(writeOem({ ...F.oem, header: { ...F.oem.header, version: '2.0' } }), 'oem 2.0')).toBe(read('written.oem'));
    // an empty comment is the line COMMENT, with no blank after it
    const text = good(writeOpm({ ...BASE_OPM, header: { ...BASE_OPM.header, comments: ['', 'x'] } }), 'an empty comment');
    expect(text.split('\n').slice(0, 3)).toEqual(['CCSDS_OPM_VERS = 3.0', 'COMMENT', 'COMMENT x']);
    expect(good(parseOpm(text), 'an empty comment read back').header.comments).toEqual(['', 'x']);
  });

  it("the reader's content", () => {
    expectSame(good(parseOpm(read('written.opm')), 'written.opm'), F.opm, 'opm');
    expectSame(good(parseOem(read('written.oem')), 'written.oem'), F.oem, 'oem');
    // the header comments of the file Orekit wrote are the fixture content's, trimmed; no covariance line has a blank at an end
    expect(good(parseOpm(read('reference.opm')), 'reference.opm').header.comments).toEqual(F.opm.header.comments);
    for (const s of good(parseOem(read('written.oem')), 'written.oem').segments) for (const l of s.covarianceText) expect(l, 'a covariance line').toBe(l.trim());
    const padded = read('written.oem').replace(/^(1\.0E-6|0\.0 .*|EPOCH = .*|COV_REF_FRAME = .*)$/gm, '   $1   ');
    expect(padded).not.toBe(read('written.oem'));
    expectSame(good(parseOem(padded), 'padded covariance lines'), F.oem, 'padded covariance lines');
  });

  it('a file from another tool', () => {
    const flat = (v: V3): number[] => [v.x, v.y, v.z];
    const flatState = (s: State): number[] => [...flat(s.r), ...flat(s.v)];
    const opm = good(parseOpm(read('reference.opm')), 'reference.opm');
    const craft = opm.spacecraft;
    const got = [
      ...flatState(opm.state),
      ...(craft ? [craft.mass, craft.solarRadArea, craft.solarRadCoeff, craft.dragArea, craft.dragCoeff].filter((x): x is number => x !== undefined) : []),
    ];
    const oem = good(parseOem(read('reference.oem')), 'reference.oem');
    const gotOem = oem.segments.flatMap((s) => s.states.flatMap((st) => [...flatState(st), ...(st.a ? flat(st.a) : [])]));
    const R = F.referenceReading;
    for (const [label, mine, ref] of [['reference.opm', got, R.opm], ['reference.oem', gotOem, R.oem]] as const) {
      expect(ref.exact, label).toHaveLength(ref.orekit.length);
      expect(mine, label).toHaveLength(ref.exact.length);
      mine.forEach((x, i) => {
        expect(x, `${label} number ${i}: the correctly rounded value`).toBe(ref.exact[i]);
        expect(steps(x, ref.orekit[i]), `${label} number ${i} against Orekit's reading ${ref.orekit[i]}`).toBeLessThanOrEqual(2);
      });
    }
  });

  it("an epoch's text and back", () => {
    for (const e of EPOCHS) {
      const opm = good(parseOpm(withEpoch(e.text)), e.text);
      expect(opm.epoch.a, `${e.text} a`).toBe(e.a);
      expect(opm.epoch.b, `${e.text} b`).toBe(e.b);
      const written = good(writeOpm(opm), `the writer on ${e.text}`);
      expect(written.split('\n').filter((l) => l.startsWith('EPOCH = ')), e.text).toEqual([`EPOCH = ${e.canonical}`]);
    }
  });

  it('any date and back', () => {
    for (const d of DATES) {
      d.splits.forEach((t, k) => {
        const label = `mjd ${d.mjd} fraction ${d.fraction} split ${k}`;
        const text = good(writeOpm({ ...BASE_OPM, epoch: { a: t.a, b: t.b } }), label);
        const back = good(parseOpm(text), `${label} read back`).epoch;
        expect(Math.abs(diff(back, t)), label).toBeLessThanOrEqual(7e-10);
      });
    }
  });

  it('the day-of-year form', () => {
    for (const [doy, cal] of [['2024-080T12:00:00', '2024-03-20T12:00:00'], ['2023-365T06:00:00', '2023-12-31T06:00:00']]) {
      const x = good(parseOpm(withEpoch(doy)), doy).epoch;
      const y = good(parseOpm(withEpoch(cal)), cal).epoch;
      expect(x.a, `${doy} a`).toBe(y.a);
      expect(x.b, `${doy} b`).toBe(y.b);
    }
  });

  it('each broken file', () => {
    for (const b of BROKEN) {
      const text = read(`broken/${b.file}`);
      const e = b.file.endsWith('.opm') ? bad(parseOpm(text), b.file) : bad(parseOem(text), b.file);
      expect(e.code, `${b.file}: ${describeError(e)}`).toBe(b.code);
      if (b.line !== null) expect(e.line, `${b.file}: ${describeError(e)}`).toBe(b.line);
    }
  });

  it('the writer refuses', () => {
    // the base messages are written first, so that the walk is not against a writer that always refuses
    good(writeOpm(BASE_OPM), 'baseOpm');
    good(writeOem(BASE_OEM), 'baseOem');
    const number = (v: unknown) => (v !== null && typeof v === 'object' && 'num' in v ? Number((v as { num: string }).num) : v);
    for (const r of REFUSALS) {
      const m = structuredClone(r.kind === 'opm' ? BASE_OPM : BASE_OEM) as unknown as Record<string, unknown>;
      for (const [path, value] of r.changes) {
        let o: unknown = m;
        for (const p of path.slice(0, -1)) o = (o as Record<string | number, unknown>)[p];
        const holder = o as Record<string | number, unknown>;
        const last = path[path.length - 1];
        if (value === 'reverse') (holder[last] as unknown[]).reverse();
        else holder[last] = number(value);
      }
      const written = r.kind === 'opm' ? writeOpm(m as unknown as Opm) : writeOem(m as unknown as Oem);
      const e = bad(written, r.name);
      expect(e.code, `${r.name}: ${describeError(e)}`).toBe(r.code);
    }
    expect(REFUSALS).toHaveLength(180);
    // a line is at most 254 characters: COMMENT, a blank and 246 characters; 247 is one too many
    const longComment = (n: number) => ({ ...BASE_OPM, header: { ...BASE_OPM.header, comments: ['x'.repeat(n)] } });
    expect(bad(writeOpm(longComment(247)), 'a comment of 247 characters').code).toBe('bad-line');
    expectSame(good(parseOpm(good(writeOpm(longComment(246)), 'a comment of 246 characters')), 'a comment of 246 characters read back'), longComment(246), 'a comment of 246');
  });

  it('the longest line', () => {
    const x = -1.2345678901234567e-300; // the double's shortest digits are 12345678901234568: 17 of them, 24 characters a number
    const t = good(parseOpm(withEpoch('2024-03-20T12:00:00.123456789')), 'the epoch').epoch;
    const v: V3 = { x, y: x, z: x };
    const seg = BASE_OEM.segments[0];
    const oem: Oem = {
      header: BASE_OEM.header,
      segments: [{ ...seg, metadata: { ...seg.metadata, startTime: t, stopTime: t }, states: [{ t, r: v, v, a: v }] }],
    };
    const text = good(writeOem(oem), 'the long state');
    const data = text.split('\n').filter((l) => l.startsWith('2024-03-20T12:00:00.123456789'));
    expect(data).toHaveLength(1);
    expect(data[0]).toHaveLength(254);
    expect(data[0]).toBe(['2024-03-20T12:00:00.123456789', ...Array<string>(9).fill('-1.2345678901234568E-303')].join(' '));
    expectSame(good(parseOem(text), 'the long state read back'), oem, 'the long state');
  });

  it('forms', () => {
    const oemLines = BASE_OEM_TEXT.split('\n');
    const same = (text: string, expected: unknown, label: string, oem = false) =>
      expectSame(oem ? good(parseOem(text), label) : good(parseOpm(text), label), expected, label);

    // version 2.0, CLASSIFICATION and MESSAGE_ID in it; 1.0
    const opm2 = rep(BASE_OPM_TEXT, 'CCSDS_OPM_VERS = 3.0', 'CCSDS_OPM_VERS = 2.0');
    const oem2 = rep(BASE_OEM_TEXT, 'CCSDS_OEM_VERS = 3.0', 'CCSDS_OEM_VERS = 2.0');
    same(opm2, withHeader(BASE_OPM, { version: '2.0' }), 'opm 2.0');
    same(oem2, withHeader(BASE_OEM, { version: '2.0' }), 'oem 2.0', true);
    const extra = (text: string) => {
      const withClass = rep(text, lineStarting(text, 'CREATION_DATE = '), `CLASSIFICATION = public\n${lineStarting(text, 'CREATION_DATE = ')}`);
      return rep(withClass, lineStarting(withClass, 'ORIGINATOR = '), `${lineStarting(withClass, 'ORIGINATOR = ')}\nMESSAGE_ID = M-1`);
    };
    same(extra(opm2), withHeader(BASE_OPM, { version: '2.0', classification: 'public', messageId: 'M-1' }), 'opm 2.0 with CLASSIFICATION and MESSAGE_ID');
    same(extra(oem2), withHeader(BASE_OEM, { version: '2.0', classification: 'public', messageId: 'M-1' }), 'oem 2.0 with CLASSIFICATION and MESSAGE_ID', true);
    expect(bad(parseOpm(rep(BASE_OPM_TEXT, 'CCSDS_OPM_VERS = 3.0', 'CCSDS_OPM_VERS = 1.0')), 'opm 1.0').code).toBe('unsupported-version');
    expect(bad(parseOem(rep(BASE_OEM_TEXT, 'CCSDS_OEM_VERS = 3.0', 'CCSDS_OEM_VERS = 1.0')), 'oem 1.0').code).toBe('unsupported-version');

    // line ends, a byte-order mark, blank lines, padded keys and blanks round =
    const forms: [string, boolean, (t: string) => string][] = [
      ['CR LF line ends', true, (t) => t.replace(/\n/g, '\r\n')],
      ['CR line ends', true, (t) => t.replace(/\n/g, '\r')],
      ['a byte-order mark', true, (t) => `\uFEFF${t}`],
      ['blank lines', true, (t) => `\n   \n${t.replace(/\n/g, '\n\n  \n')}`],
      [
        'padded keys and blanks round =',
        false,
        (t) => t.split('\n').map((l) => (/^[A-Z][A-Z0-9_]* = /.test(l) ? `   ${l.replace(' = ', '      =     ')}   ` : /^\d{4}-/.test(l) ? l.split(' ').join('   ') : l)).join('\n'),
      ],
    ];
    for (const [name, full, f] of forms) {
      same(f(BASE_OPM_TEXT), BASE_OPM, `opm with ${name}`);
      same(f(BASE_OEM_TEXT), BASE_OEM, `oem with ${name}`, true);
      if (full) {   // the full messages have comments and a covariance section, whose lines are kept as they are
        same(f(read('written.opm')), F.opm, `the full opm with ${name}`);
        same(f(read('written.oem')), F.oem, `the full oem with ${name}`, true);
      }
    }

    // a TAB, a character outside printable ASCII, a lower-case key: bad-line, at their own line
    const nameLine = lineStarting(BASE_OPM_TEXT, 'OBJECT_NAME = ');
    const originatorLine = lineStarting(BASE_OPM_TEXT, 'ORIGINATOR = ');
    const objectLine = lineStarting(BASE_OEM_TEXT, 'OBJECT_NAME = ');
    const stateLine = oemLines[12];
    const faults: [string, string, string, boolean][] = [   // name, the file's line before, the line after, an OEM
      ['a TAB beside =', nameLine, nameLine.replace(' = ', '\t= '), false],
      ['a TAB at the end of a value', nameLine, `${nameLine}\t`, false],
      ['a non-ASCII character in a value', nameLine, `${nameLine}\u00d6`, false],
      ['a lower-case key', originatorLine, originatorLine.replace('ORIGINATOR', 'originator'), false],
      ['a TAB beside =', objectLine, objectLine.replace(' = ', '\t= '), true],
      ['a non-ASCII character in a value', objectLine, `${objectLine}\u00d6`, true],
      ['a TAB between two numbers of a state', stateLine, stateLine.replace(' ', '\t'), true],
      ['a lower-case key', objectLine, objectLine.replace('OBJECT_NAME', 'object_name'), true],
    ];
    for (const [name, before, after, oem] of faults) {
      const text = rep(oem ? BASE_OEM_TEXT : BASE_OPM_TEXT, before, after);
      const label = `${oem ? 'oem' : 'opm'} with ${name}`;
      const e = oem ? bad(parseOem(text), label) : bad(parseOpm(text), label);
      expect(e.code, `${label}: ${describeError(e)}`).toBe('bad-line');
      expect(e.line, `${label}: ${describeError(e)}`).toBe(lineNumberOf(text, after));
    }

    // MEAN_ANOMALY in place of TRUE_ANOMALY in a whole Keplerian block
    const kepler = (anomaly: string) => [
      ['SEMI_MAJOR_AXIS', '6778.137 [km]'], ['ECCENTRICITY', '0.001'], ['INCLINATION', '51.6 [deg]'], ['RA_OF_ASC_NODE', '20.0 [deg]'],
      ['ARG_OF_PERICENTER', '60.0 [deg]'], [anomaly, '0.0 [deg]'], ['GM', '398600.4415 [km**3/s**2]'],
    ].map(([key, value]) => ({ key, value }));
    const massLine = lineStarting(BASE_OPM_TEXT, 'MASS = ');
    for (const anomaly of ['TRUE_ANOMALY', 'MEAN_ANOMALY']) {
      const block = kepler(anomaly);
      const text = rep(BASE_OPM_TEXT, massLine, `${block.map((e) => `${e.key} = ${e.value}`).join('\n')}\n${massLine}`);
      same(text, { ...BASE_OPM, other: block }, `a whole Keplerian block with ${anomaly}`);
    }

    // INTERPOLATION without INTERPOLATION_DEGREE: missing in a 3.0 file, read in a 2.0 file
    const stopLine = lineStarting(BASE_OEM_TEXT, 'STOP_TIME = ');
    const interp = (text: string, degree: boolean) => rep(text, stopLine, `${stopLine}\nINTERPOLATION = HERMITE${degree ? '\nINTERPOLATION_DEGREE = 7' : ''}`);
    const seg = BASE_OEM.segments[0];
    const withMeta = (meta: Partial<Oem['segments'][0]['metadata']>, version: string): Oem =>
      withHeader({ ...BASE_OEM, segments: [{ ...seg, metadata: { ...seg.metadata, ...meta } }] }, { version });
    expect(bad(parseOem(interp(BASE_OEM_TEXT, false)), 'INTERPOLATION alone in 3.0').code).toBe('missing-keyword');
    same(interp(oem2, false), withMeta({ interpolation: 'HERMITE' }, '2.0'), 'INTERPOLATION alone in 2.0', true);
    same(interp(BASE_OEM_TEXT, true), withMeta({ interpolation: 'HERMITE', interpolationDegree: 7 }, '3.0'), 'INTERPOLATION and its degree in 3.0', true);
    same(interp(oem2, true), withMeta({ interpolation: 'HERMITE', interpolationDegree: 7 }, '2.0'), 'INTERPOLATION and its degree in 2.0', true);

    // a maneuver without MASS is missing in a 3.0 file; with it the maneuver is read
    const man = [
      ['MAN_EPOCH_IGNITION', '2024-03-20T13:00:00'], ['MAN_DURATION', '0.0 [s]'], ['MAN_DELTA_MASS', '-1.0 [kg]'], ['MAN_REF_FRAME', 'RTN'],
      ['MAN_DV_1', '0.001 [km/s]'], ['MAN_DV_2', '0.0 [km/s]'], ['MAN_DV_3', '0.0 [km/s]'],
    ].map(([key, value]) => ({ key, value }));
    const manText = man.map((e) => `${e.key} = ${e.value}`).join('\n');
    const withMass = `${BASE_OPM_TEXT}${manText}\n`;
    const noMass = `${rep(BASE_OPM_TEXT, `${massLine}\n`, '')}${manText}\n`;
    same(withMass, { ...BASE_OPM, other: man }, 'a maneuver with MASS');
    expect(bad(parseOpm(noMass), 'a maneuver without MASS').code).toBe('missing-keyword');

    // REF_FRAME_EPOCH, in 3.0 and in 2.0
    const refLine = lineStarting(BASE_OPM_TEXT, 'REF_FRAME = ');
    const withRef = (text: string) => rep(text, refLine, `${refLine}\nREF_FRAME_EPOCH = 2000-01-01T12:00:00Z`);
    const refMeta = { ...BASE_OPM.metadata, refFrameEpoch: '2000-01-01T12:00:00Z' };
    same(withRef(BASE_OPM_TEXT), { ...BASE_OPM, metadata: refMeta }, 'REF_FRAME_EPOCH in 3.0');
    same(withRef(opm2), { ...withHeader(BASE_OPM, { version: '2.0' }), metadata: refMeta }, 'REF_FRAME_EPOCH in 2.0');

    // USER_DEFINED_x in any order, a COMMENT before them read into other
    const users = [{ key: 'USER_DEFINED_B', value: '1' }, { key: 'USER_DEFINED_A', value: '2' }];
    const userText = users.map((e) => `${e.key} = ${e.value}`).join('\n');
    same(`${BASE_OPM_TEXT}${userText}\n`, { ...BASE_OPM, other: users }, 'USER_DEFINED_B then USER_DEFINED_A');
    same(`${BASE_OPM_TEXT}COMMENT about them\n${userText}\n`, { ...BASE_OPM, other: [{ key: 'COMMENT', value: 'about them' }, ...users] }, 'a COMMENT before USER_DEFINED_x');

    // a keyword the message does not have is unknown wherever it stands
    const epochInHeader = rep(BASE_OEM_TEXT, lineStarting(BASE_OEM_TEXT, 'ORIGINATOR = '), `${lineStarting(BASE_OEM_TEXT, 'ORIGINATOR = ')}\nEPOCH = 2024-03-20T12:00:00`);
    expect(bad(parseOem(epochInHeader), 'EPOCH in an OEM header').code).toBe('unknown-keyword');
    expect(bad(parseOpm(`${BASE_OPM_TEXT}META_START\n`), 'a bare META_START in an OPM').code).toBe('unknown-keyword');

    // an empty segment that is not the last
    const lines = BASE_OEM_TEXT.split('\n');
    const emptyFirst = [...lines.slice(0, 12), ...lines.slice(3)].join('\n');
    expect(bad(parseOem(emptyFirst), 'an empty segment before another').code).toBe('empty-segment');
  });

  it('number forms', () => {
    for (const k of SHIFTS) {
      for (const text of ['.5', '5.', '0x10', '', 'Infinity', '1,5', ' 1', '1D3']) expect(numberOf(text, k), `${JSON.stringify(text)} at shift ${k}`).toBeNaN();
      expect(numberOf('1e999', k), `1e999 at shift ${k}`).toBe(Infinity);
      for (const x of [NaN, Infinity, -Infinity]) expect(numberText(x, k), `${x} at shift ${k}`).toBeNull();
    }
    expect(numberOf('+1.5e3', 0)).toBe(1500);
    expect(numberOf('1E3', 0)).toBe(1000);
    expect(numberOf('007.50', 0)).toBe(7.5);
  });

  it('nothing throws', () => {
    const check = (r: OdmResult<unknown>, label: string) => {
      expect(typeof r.ok, label).toBe('boolean');
      if (!r.ok) {
        expect(CODES, label).toContain(r.error.code);
        expect(Number.isInteger(r.error.line) && r.error.line >= 0, `${label}: line ${r.error.line}`).toBe(true);
        expect(typeof r.error.text, label).toBe('string');
      }
    };
    const both = (text: string, label: string) => {
      let a: OdmResult<unknown> | undefined;
      let b: OdmResult<unknown> | undefined;
      expect(() => { a = parseOpm(text); }, `parseOpm of ${label}`).not.toThrow();
      expect(() => { b = parseOem(text); }, `parseOem of ${label}`).not.toThrow();
      check(a as OdmResult<unknown>, `parseOpm of ${label}`);
      check(b as OdmResult<unknown>, `parseOem of ${label}`);
    };
    both('', 'an empty text');
    const next = mulberry32(20261209);
    let noise = '';
    for (let i = 0; i < 10000; i++) noise += String.fromCharCode(Math.floor(next() * 256));
    both(noise, '10,000 bytes read as Latin-1');
    const names = [
      ...readdirSync(where('')).filter((n) => /\.(opm|oem)$/.test(n)),
      ...readdirSync(where('broken/')).filter((n) => /\.(opm|oem)$/.test(n)).map((n) => `broken/${n}`),
    ];
    expect(names.length).toBeGreaterThanOrEqual(32);
    for (const name of names) {
      const text = read(name);
      for (let cut = 0; cut <= text.length; cut += 10) both(text.slice(0, cut), `${name} cut at ${cut}`);
      both(text, name);
    }
  }, 30_000); // 1.0 to 3.4 s on CI
});
