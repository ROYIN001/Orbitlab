/**
 * Orbit data messages (P3-E7): a reader and a writer of two messages of the CCSDS Orbit Data Messages standard
 * (502.0-B-3, and version 2.0 of its messages), the Orbit Parameter Message (one state at one epoch) and the Orbit
 * Ephemeris Message (a table of states), in keyword = value notation only. The module turns text into numbers and back
 * and judges nothing else: a frame's and a time system's name stay text. Plain functions, no state. Metres, seconds, m/s.
 *
 * - A state is held in metres and written in kilometres. No arithmetic touches a number: the text is the metre value's
 *   own shortest decimal form with the point moved by three places, and is read the same way, so a number comes back
 *   bit for bit. The text may carry 17 significant digits (the standard's letter says 16).
 * - Epochs are read with `parseIso` and written with `isoOf(t, 9)`, trailing zeros removed. A seconds field of 60 or
 *   more is refused: the base's UTC has no leap second.
 * - A reader reports the first fault in reading order, with its line. Nothing throws; a result is a value or an error.
 *   A writer reads its own text back before it returns it and refuses what the reader would refuse. It writes version 3.0.
 * - Two rules are this module's own, beyond the standard: in a segment each state is later than the one before it, and
 *   none is before START_TIME or after STOP_TIME. XML is not read.
 */
import type { Jd2 } from '../base/time';
import type { State } from '../base/frames';
import type { V3 } from '../base/geodesy';
import { isoOf, parseIso } from './calendar';

/** creationDate is kept as its text and must be an epoch's text */
export interface OdmHeader { version: string; comments: string[]; classification?: string; creationDate: string; originator: string; messageId?: string }
export interface OdmMetadata { comments: string[]; objectName: string; objectId: string; centerName: string;
  refFrame: string; refFrameEpoch?: string; timeSystem: string }
export interface Opm {
  header: OdmHeader; metadata: OdmMetadata;
  /** the comments before EPOCH */
  comments: string[];
  /** in the file's own time system */
  epoch: Jd2;
  /** metres and m/s (the file holds km and km/s) */
  state: State;
  /** kg, m², dimensionless, m², dimensionless */
  spacecraft?: { comments: string[]; mass?: number; solarRadArea?: number; solarRadCoeff?: number; dragArea?: number; dragCoeff?: number };
  /** every keyword line of the Keplerian, covariance, maneuver and user-defined blocks, and the COMMENT lines before
   *  those blocks (key 'COMMENT'), in file order; the value as written after '=', units included, blanks at its two ends
   *  removed. The keys are checked against the tables (place, all or none); the values are not looked into */
  other: { key: string; value: string }[];
}
export interface OemSegment {
  metadata: OdmMetadata & { startTime: Jd2; stopTime: Jd2; useableStartTime?: Jd2; useableStopTime?: Jd2;
    interpolation?: string; interpolationDegree?: number };
  comments: string[];
  /** metres, m/s and, where the file has them, m/s² */
  states: { t: Jd2; r: V3; v: V3; a?: V3 }[];
  /** the lines between COVARIANCE_START and COVARIANCE_STOP, as text; not looked into */
  covarianceText: string[];
}
export interface Oem { header: OdmHeader; segments: OemSegment[] }

export type OdmErrorCode = 'not-an-odm' | 'unsupported-version' | 'missing-keyword' | 'keyword-out-of-place' | 'unknown-keyword'
  | 'bad-line' | 'bad-number' | 'bad-epoch' | 'bad-unit' | 'empty-segment' | 'not-ascending' | 'outside-segment-span'
  | 'time-system-changes' | 'not-finite';
export interface OdmError { line: number; code: OdmErrorCode; text: string }
export type OdmResult<T> = { ok: true; value: T } | { ok: false; error: OdmError };

// ---- numbers

/** The text of a double held in a unit 10^shift smaller than the file's (3 for km from m); null when x is not finite. */
export function numberText(x: number, shift: 0 | 3): string | null {
  if (!Number.isFinite(x)) return null;
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  // |x| = 0.s x 10^p with s the shortest digits that convert back
  const [m, e] = Math.abs(x).toExponential().split('e');
  const s = m.replace('.', '');
  const q = Number(e) + 1 - shift;
  let body: string;
  if (q >= -2 && q <= 0) body = `0.${'0'.repeat(-q)}${s}`;
  else if (q >= 1 && q <= 21) body = s.length <= q ? `${s}${'0'.repeat(q - s.length)}.0` : `${s.slice(0, q)}.${s.slice(q)}`;
  else body = `${s[0]}.${s.slice(1) || '0'}E${q - 1}`;
  return x < 0 ? `-${body}` : body;
}

/** The double of a number's text; NaN when the text is not a number of the standard's form. It may be infinite. */
export function numberOf(text: string, shift: 0 | 3): number {
  const m = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!m) return NaN;
  const f = m[3] ?? '';
  // one conversion of the digits with the exponent moved: no multiplication. The clamp changes no finite answer.
  const n = Math.max(-1e9, Math.min(1e9, Number(m[4] ?? '0') - f.length + shift));
  return Number(`${m[1]}${m[2]}${f}e${n}`);
}

// ---- faults and lines

class Fault { constructor(readonly error: OdmError) {} }
const fault = (line: number, code: OdmErrorCode, text: string) => new Fault({ line, code, text });

/** Runs a reader or a writer: a value, or the first fault. Nothing leaves it as an exception. */
function run<T>(f: () => T): OdmResult<T> {
  try {
    return { ok: true, value: f() };
  } catch (e) {
    if (e instanceof Fault) return { ok: false, error: e.error };
    return { ok: false, error: { line: 0, code: 'missing-keyword', text: 'the message is not of the shape of the interface' } };
  }
}

/** A line of the text: a COMMENT, one of the four words that stand alone, `KEY = value`, or anything else (`free`). */
interface Row { n: number; kind: 'comment' | 'word' | 'kv' | 'free'; key: string; value: string; t: string }
const WORDS = ['META_START', 'META_STOP', 'COVARIANCE_START', 'COVARIANCE_STOP'];

/** The non-blank lines in order; a TAB or a character outside printable ASCII is a fault where the line is reached. */
function* rowsOf(ls: string[]): Generator<Row> {
  for (let i = 0; i < ls.length; i++) {
    const n = i + 1;
    if (/[^\x20-\x7e]/.test(ls[i])) throw fault(n, 'bad-line', 'a TAB or a character outside printable ASCII');
    const t = ls[i].trim();
    if (t === '') continue;
    let m: RegExpExecArray | null;
    if ((m = /^COMMENT(?:\s+(.*))?$/.exec(t))) yield { n, kind: 'comment', key: 'COMMENT', value: m[1] ?? '', t };
    else if (WORDS.includes(t)) yield { n, kind: 'word', key: t, value: '', t };
    else if ((m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(t))) yield { n, kind: 'kv', key: m[1], value: m[2], t };
    else yield { n, kind: 'free', key: '', value: t, t };
  }
}

/** Starts a read: the lines, and the version of the first one (which must be the message asked for). */
function open(text: string, tag: 'OPM' | 'OEM'): { ls: string[]; it: Generator<Row>; version: string } {
  const ls = text.replace(/^﻿/, '').split(/\r\n|\n|\r/);
  const it = rowsOf(ls);
  const first = it.next();
  const row = first.done ? undefined : first.value;
  if (!row || row.kind !== 'kv' || row.key !== `CCSDS_${tag}_VERS`) throw fault(row ? row.n : 1, 'not-an-odm', `the first line is not CCSDS_${tag}_VERS`);
  if (row.value === '') throw fault(row.n, 'missing-keyword', 'the version has no value');
  if (row.value !== '2.0' && row.value !== '3.0') throw fault(row.n, 'unsupported-version', `version ${row.value} is not read`);
  return { ls, it, version: row.value };
}

function finite(x: number, n: number): number {
  if (Number.isNaN(x)) throw fault(n, 'bad-number', 'not a number of the standard\'s form');
  if (!Number.isFinite(x)) throw fault(n, 'not-finite', 'a number that is not finite');
  return x;
}

function epochOf(text: string, n: number): Jd2 {
  const t = parseIso(text);
  if (!Number.isFinite(t.a) || !Number.isFinite(t.b)) throw fault(n, 'bad-epoch', `${text} is not an epoch`);
  return t;
}

/** The units of the keywords that have them in the state and the spacecraft block; null: no brackets allowed. */
const UNITS: Record<string, string | null> = {
  X: 'km', Y: 'km', Z: 'km', X_DOT: 'km/s', Y_DOT: 'km/s', Z_DOT: 'km/s',
  MASS: 'kg', SOLAR_RAD_AREA: 'm**2', SOLAR_RAD_COEFF: null, DRAG_AREA: 'm**2', DRAG_COEFF: null,
};

/** A number with its optional bracketed unit, which must be the standard's. */
function quantity(row: Row, shift: 0 | 3): number {
  const u = /^(\S+)\s+\[([^\]]*)\]$/.exec(row.value);
  const want = UNITS[row.key];
  if (u && u[2] !== want) throw fault(row.n, 'bad-unit', `${row.key} takes ${want === null ? 'no unit' : `[${want}]`}`);
  return finite(numberOf(u ? u[1] : row.value, shift), row.n);
}

const TIMES = ['EPOCH', 'START_TIME', 'STOP_TIME', 'USEABLE_START_TIME', 'USEABLE_STOP_TIME'];

/** Keeps a header or metadata value as text, and an epoch also as two parts; the epochs and the degree are checked. */
function keep(row: Row, vals: Record<string, string>, at: Record<string, Jd2>): void {
  if (TIMES.includes(row.key)) at[row.key] = epochOf(row.value, row.n);
  else if (row.key === 'CREATION_DATE' || row.key === 'REF_FRAME_EPOCH') epochOf(row.value, row.n);
  else if (row.key === 'INTERPOLATION_DEGREE' && !/^[+-]?\d+$/.test(row.value)) throw fault(row.n, 'bad-number', 'the degree is not an integer');
  vals[row.key] = row.value;
}

/** The object without its undefined members. */
const strip = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

const headerOf = (version: string, comments: string[], v: Record<string, string>): OdmHeader =>
  strip({ version, comments, classification: v.CLASSIFICATION, creationDate: v.CREATION_DATE, originator: v.ORIGINATOR, messageId: v.MESSAGE_ID });
const metadataOf = (comments: string[], v: Record<string, string>): OdmMetadata =>
  strip({ comments, objectName: v.OBJECT_NAME, objectId: v.OBJECT_ID, centerName: v.CENTER_NAME, refFrame: v.REF_FRAME, refFrameEpoch: v.REF_FRAME_EPOCH, timeSystem: v.TIME_SYSTEM });

// ---- the OPM

const AXES = ['X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT'];
const COVARIANCE = AXES.flatMap((row, i) => AXES.slice(0, i + 1).map((col) => `C${row}_${col}`));
/** The keywords of an OPM by block (header, metadata, state, Keplerian, spacecraft, covariance, maneuver, user-defined),
 *  each in its order; `a|b` are two names of one place. A keyword's rank is its place in its block's list. */
const OPM_BLOCKS: string[][] = [
  ['CCSDS_OPM_VERS', 'CLASSIFICATION', 'CREATION_DATE', 'ORIGINATOR', 'MESSAGE_ID'],
  ['OBJECT_NAME', 'OBJECT_ID', 'CENTER_NAME', 'REF_FRAME', 'REF_FRAME_EPOCH', 'TIME_SYSTEM'],
  ['EPOCH', ...AXES],
  ['SEMI_MAJOR_AXIS', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'TRUE_ANOMALY|MEAN_ANOMALY', 'GM'],
  ['MASS', 'SOLAR_RAD_AREA', 'SOLAR_RAD_COEFF', 'DRAG_AREA', 'DRAG_COEFF'],
  ['COV_REF_FRAME', ...COVARIANCE],
  ['MAN_EPOCH_IGNITION', 'MAN_DURATION', 'MAN_DELTA_MASS', 'MAN_REF_FRAME', 'MAN_DV_1', 'MAN_DV_2', 'MAN_DV_3'],
  [],
];
const PLACE = new Map<string, [number, number]>();
OPM_BLOCKS.forEach((keys, b) => keys.forEach((k, r) => k.split('|').forEach((name) => PLACE.set(name, [b, r]))));

function readOpm(text: string): Opm {
  const { ls, it, version } = open(text, 'OPM');
  const last = OPM_BLOCKS.map(() => -1);
  const got = OPM_BLOCKS.map(() => new Set<number>());
  last[0] = 0;
  got[0].add(0);
  const com: string[][] = OPM_BLOCKS.map(() => []);
  const vals: Record<string, string> = {};
  const at: Record<string, Jd2> = {};
  const nums: Record<string, number> = {};
  const other: Opm['other'] = [];
  let pending: Row[] = [];
  let cur = 0;
  /** is block b whole: the mandatory keywords, the all-or-none groups, a maneuver of all seven */
  const whole = (b: number): boolean => {
    const g = got[b];
    switch (b) {
      case 0: return g.has(2) && g.has(3);
      case 1: return [0, 1, 2, 3, 5].every((r) => g.has(r));
      case 2: return g.size === 7;
      case 3: return g.size === 0 || g.size === 7;
      case 5: return [...g].filter((r) => r > 0).length % 21 === 0;
      case 6: return g.size === 0 || last[6] === 6;
      default: return true;
    }
  };
  /** the blocks from the current one up to, not including, `to` end here */
  const close = (to: number, n: number) => {
    for (let b = cur; b < to; b++) if (!whole(b)) throw fault(n, 'missing-keyword', `the ${['header', 'metadata', 'state', 'Keplerian', 'spacecraft', 'covariance', 'maneuver', 'user-defined'][b]} block is not whole`);
  };
  for (const row of it) {
    if (row.kind === 'comment') { pending.push(row); continue; }
    if (row.kind === 'free') throw fault(row.n, 'bad-line', 'not a KEY = value line');
    const place = PLACE.get(row.key) ?? (/^USER_DEFINED_[A-Z0-9_]+$/.test(row.key) ? [7, 0] : undefined);
    if (row.kind === 'word' || !place) throw fault(row.n, 'unknown-keyword', `${row.key} is not a keyword of an OPM`);
    if (row.value === '') throw fault(row.n, 'missing-keyword', `${row.key} has no value`);
    const [b, r] = place;
    const again = b === 6 && cur === 6 && r === 0 && last[6] === 6;   // a maneuver after a whole one
    const fresh = b > cur || again || (b === 0 && cur === 0 && got[0].size === 1);
    if (pending.length && !fresh) throw fault(pending[0].n, 'keyword-out-of-place', 'a COMMENT is allowed only before the first keyword of its block');
    const oop = () => fault(row.n, 'keyword-out-of-place', `${row.key} is not where the message has it`);
    if (b < cur) throw oop();
    if (b > cur) {
      close(b, row.n);
      cur = b;
      if (b === 6 && version === '3.0' && nums.MASS === undefined) throw fault(row.n, 'missing-keyword', 'MASS is required with a maneuver');
    }
    if (b === 6) {
      if (!again && r <= last[6]) throw oop();
      if (!again && r > last[6] + 1) throw fault(row.n, 'missing-keyword', 'a maneuver keyword is skipped');
    } else if (b !== 7 && r <= last[b]) throw oop();
    last[b] = r;
    got[b].add(r);
    for (const c of pending) { if ([0, 1, 2, 4].includes(b)) com[b].push(c.value); else other.push({ key: 'COMMENT', value: c.value }); }
    pending = [];
    if (b === 3 || b >= 5) other.push({ key: row.key, value: row.value });
    else if (row.key in UNITS) nums[row.key] = quantity(row, b === 2 ? 3 : 0);
    else keep(row, vals, at);
  }
  if (pending.length) throw fault(pending[0].n, 'keyword-out-of-place', 'a COMMENT is allowed only before the first keyword of its block');
  close(8, ls.length);
  const n = nums;
  const sc = { comments: com[4], mass: n.MASS, solarRadArea: n.SOLAR_RAD_AREA, solarRadCoeff: n.SOLAR_RAD_COEFF, dragArea: n.DRAG_AREA, dragCoeff: n.DRAG_COEFF };
  return strip({
    header: headerOf(version, com[0], vals), metadata: metadataOf(com[1], vals), comments: com[2], epoch: at.EPOCH,
    state: { r: { x: n.X, y: n.Y, z: n.Z }, v: { x: n.X_DOT, y: n.Y_DOT, z: n.Z_DOT } },
    spacecraft: got[4].size ? strip(sc) : undefined, other,
  });
}

// ---- the OEM

const OEM_HEADER = ['CCSDS_OEM_VERS', 'CLASSIFICATION', 'CREATION_DATE', 'ORIGINATOR', 'MESSAGE_ID'];
const OEM_META = ['OBJECT_NAME', 'OBJECT_ID', 'CENTER_NAME', 'REF_FRAME', 'REF_FRAME_EPOCH', 'TIME_SYSTEM', 'START_TIME',
  'USEABLE_START_TIME', 'USEABLE_STOP_TIME', 'STOP_TIME', 'INTERPOLATION', 'INTERPOLATION_DEGREE'];
const OEM_KEYS = new Set([...OEM_HEADER, ...OEM_META]);

/** The keywords read so far of the header or of one segment's metadata block. */
interface Section { keys: string[]; start: number; last: number; comments: string[]; vals: Record<string, string>; at: Record<string, Jd2> }
const section = (keys: string[], start: number): Section => ({ keys, start, last: start, comments: [], vals: {}, at: {} });

/** a state is strictly later than another, part by part */
const later = (t: Jd2, u: Jd2) => t.a > u.a || (t.a === u.a && t.b > u.b);

function readOem(text: string): Oem {
  const { ls, it, version } = open(text, 'OEM');
  const segments: OemSegment[] = [];
  let phase: 'header' | 'meta' | 'data' | 'covariance' | 'after' = 'header';
  let head = section(OEM_HEADER, 0);
  let meta = section(OEM_META, -1);
  let header: OdmHeader | undefined;
  const missing = (n: number, what: string) => fault(n, 'missing-keyword', what);
  const endSegment = (n: number) => { if (!segments[segments.length - 1].states.length) throw fault(n, 'empty-segment', 'a segment with no state'); };
  for (const row of it) {
    const oop = () => fault(row.n, 'keyword-out-of-place', `${row.t} is not where the message has it`);
    if (phase === 'covariance') {
      if (row.kind === 'word' && row.key === 'COVARIANCE_STOP') phase = 'after';
      else segments[segments.length - 1].covarianceText.push(row.t);
      continue;
    }
    if (row.kind === 'word' && row.key === 'META_START' && phase !== 'meta') {
      if (phase === 'header') {
        if (head.vals.CREATION_DATE === undefined || head.vals.ORIGINATOR === undefined) throw missing(row.n, 'the header lacks CREATION_DATE or ORIGINATOR');
        header = headerOf(version, head.comments, head.vals);
      } else endSegment(row.n);
      phase = 'meta';
      meta = section(OEM_META, -1);
      continue;
    }
    if (phase === 'header' || phase === 'meta') {
      const s = phase === 'header' ? head : meta;
      if (row.kind === 'comment') {
        if (s.last !== s.start) throw oop();
        s.comments.push(row.value);
      } else if (row.kind === 'kv') {
        const r = s.keys.indexOf(row.key);
        if (r < 0 && !OEM_KEYS.has(row.key)) throw fault(row.n, 'unknown-keyword', `${row.key} is not a keyword of an OEM`);
        if (row.value === '') throw missing(row.n, `${row.key} has no value`);
        if (r < 0 || r <= s.last) throw oop();
        s.last = r;
        keep(row, s.vals, s.at);
        if (row.key === 'TIME_SYSTEM' && segments.length && row.value !== segments[0].metadata.timeSystem) throw fault(row.n, 'time-system-changes', 'a later segment is in another time system');
      } else if (row.kind === 'word' && row.key === 'META_STOP' && phase === 'meta') {
        const v = meta.vals;
        if (['OBJECT_NAME', 'OBJECT_ID', 'CENTER_NAME', 'REF_FRAME', 'TIME_SYSTEM', 'START_TIME', 'STOP_TIME'].some((k) => v[k] === undefined)) throw missing(row.n, 'a mandatory metadata keyword');
        if (v.INTERPOLATION !== undefined && v.INTERPOLATION_DEGREE === undefined && version === '3.0') throw missing(row.n, 'INTERPOLATION_DEGREE is required with INTERPOLATION');
        const a = meta.at;
        segments.push({
          metadata: strip({
            ...metadataOf(meta.comments, v), startTime: a.START_TIME, stopTime: a.STOP_TIME, useableStartTime: a.USEABLE_START_TIME,
            useableStopTime: a.USEABLE_STOP_TIME, interpolation: v.INTERPOLATION,
            interpolationDegree: v.INTERPOLATION_DEGREE === undefined ? undefined : Number(v.INTERPOLATION_DEGREE),
          }),
          comments: [], states: [], covarianceText: [],
        });
        phase = 'data';
      } else if (row.kind === 'free') throw fault(row.n, 'bad-line', 'not a KEY = value line');
      else throw oop();
      continue;
    }
    // after META_STOP: comments, the states, a covariance section
    const seg = segments[segments.length - 1];
    if (row.kind === 'comment') {
      if (phase === 'after' || seg.states.length) throw oop();
      seg.comments.push(row.value);
    } else if (row.kind === 'word') {
      if (row.key !== 'COVARIANCE_START' || phase === 'after') throw oop();
      phase = 'covariance';
    } else if (row.kind === 'kv') {
      throw OEM_KEYS.has(row.key) ? oop() : fault(row.n, 'unknown-keyword', `${row.key} is not a keyword of an OEM`);
    } else {
      if (phase === 'after') throw fault(row.n, 'bad-line', 'a state after the covariance section');
      const f = row.t.split(/ +/);
      if (f.length !== 7 && f.length !== 10) throw fault(row.n, 'bad-line', 'a state line has an epoch and 6 or 9 numbers');
      const t = epochOf(f[0], row.n);
      const x = f.slice(1).map((s) => finite(numberOf(s, 3), row.n));
      const prev = seg.states[seg.states.length - 1];
      if (prev && !later(t, prev.t)) throw fault(row.n, 'not-ascending', 'a state is not later than the one before it');
      if (later(seg.metadata.startTime, t) || later(t, seg.metadata.stopTime)) throw fault(row.n, 'outside-segment-span', 'a state outside START_TIME to STOP_TIME');
      seg.states.push(strip({ t, r: { x: x[0], y: x[1], z: x[2] }, v: { x: x[3], y: x[4], z: x[5] }, a: x.length === 9 ? { x: x[6], y: x[7], z: x[8] } : undefined }));
    }
  }
  if (phase === 'header' || phase === 'meta' || phase === 'covariance') throw missing(ls.length, 'the message ends before a segment is whole');
  endSegment(ls.length);
  return { header: header as OdmHeader, segments };
}

// ---- the writer

const comment = (c: string) => (c === '' ? 'COMMENT' : `COMMENT ${c}`);
const kv = (k: string, v: string) => `${k} = ${v}`;
const optional = (k: string, v: string | undefined) => (v === undefined ? [] : [kv(k, v)]);
const entry = (e: { key: string; value: string }) => (e.key === 'COMMENT' ? comment(e.value) : kv(e.key, e.value));

function digits(x: number, shift: 0 | 3): string {
  const s = numberText(x, shift);
  if (s === null) throw fault(0, 'not-finite', 'a number that is not finite');
  return s;
}

function integerText(x: number): string {
  if (!Number.isFinite(x)) throw fault(0, 'not-finite', 'a number that is not finite');
  return String(x);
}

function epochText(t: Jd2): string {
  if (!Number.isFinite(t.a) || !Number.isFinite(t.b)) throw fault(0, 'not-finite', 'a date with a part that is not finite');
  const s = isoOf(t, 9);
  if (s === 'NaN') throw fault(0, 'bad-epoch', 'a date outside the years 1 to 9999');
  return s.replace(/0+$/, '').replace(/\.$/, '');
}

const headerLines = (h: OdmHeader, tag: string): string[] => [
  kv(`CCSDS_${tag}_VERS`, '3.0'), ...h.comments.map(comment), ...optional('CLASSIFICATION', h.classification),
  kv('CREATION_DATE', h.creationDate), kv('ORIGINATOR', h.originator), ...optional('MESSAGE_ID', h.messageId),
];
const metadataLines = (m: OdmMetadata, rest: string[]): string[] => [
  ...m.comments.map(comment), kv('OBJECT_NAME', m.objectName), kv('OBJECT_ID', m.objectId), kv('CENTER_NAME', m.centerName),
  kv('REF_FRAME', m.refFrame), ...optional('REF_FRAME_EPOCH', m.refFrameEpoch), kv('TIME_SYSTEM', m.timeSystem), ...rest,
];

/** The lines must be printable ASCII and at most 254 characters; the text is read back by `read` before it is returned. */
function finish<T>(lines: string[], read: (text: string) => T): string {
  for (const l of lines) {
    if (/[^\x20-\x7e]/.test(l)) throw fault(0, 'bad-line', 'a character outside printable ASCII, or a line break');
    if (l.length > 254) throw fault(0, 'bad-line', 'a line of more than 254 characters');
  }
  const text = `${lines.join('\n')}\n`;
  read(text);
  return text;
}

const KEPLERIAN = OPM_BLOCKS[3].flatMap((k) => k.split('|'));

export function writeOpm(m: Opm): OdmResult<string> {
  return run(() => {
    const s = m.state;
    const craft = m.spacecraft;
    const state = ([['X', s.r.x, 'km'], ['Y', s.r.y, 'km'], ['Z', s.r.z, 'km'], ['X_DOT', s.v.x, 'km/s'], ['Y_DOT', s.v.y, 'km/s'], ['Z_DOT', s.v.z, 'km/s']] as [string, number, string][])
      .map(([k, v, u]) => kv(k, `${digits(v, 3)} [${u}]`));
    const cut = m.other.reduce((c, e, i) => (KEPLERIAN.includes(e.key) ? i + 1 : c), 0);   // the Keplerian block ends before the spacecraft block
    const spacecraft = craft ? [
      ...craft.comments.map(comment),
      ...([['MASS', craft.mass, 'kg'], ['SOLAR_RAD_AREA', craft.solarRadArea, 'm**2'], ['SOLAR_RAD_COEFF', craft.solarRadCoeff, ''],
        ['DRAG_AREA', craft.dragArea, 'm**2'], ['DRAG_COEFF', craft.dragCoeff, '']] as [string, number | undefined, string][])
        .flatMap(([k, v, u]) => (v === undefined ? [] : [kv(k, `${digits(v, 0)}${u && ` [${u}]`}`)])),
    ] : [];
    const lines = [
      ...headerLines(m.header, 'OPM'), ...metadataLines(m.metadata, []), ...m.comments.map(comment), kv('EPOCH', epochText(m.epoch)),
      ...state, ...m.other.slice(0, cut).map(entry), ...spacecraft, ...m.other.slice(cut).map(entry),
    ];
    return finish(lines, readOpm);
  });
}

export function writeOem(m: Oem): OdmResult<string> {
  return run(() => {
    const lines = headerLines(m.header, 'OEM');
    for (const g of m.segments) {
      const d = g.metadata;
      lines.push('META_START', ...metadataLines(d, [
        kv('START_TIME', epochText(d.startTime)),
        ...optional('USEABLE_START_TIME', d.useableStartTime && epochText(d.useableStartTime)),
        ...optional('USEABLE_STOP_TIME', d.useableStopTime && epochText(d.useableStopTime)),
        kv('STOP_TIME', epochText(d.stopTime)), ...optional('INTERPOLATION', d.interpolation),
        ...optional('INTERPOLATION_DEGREE', d.interpolationDegree === undefined ? undefined : integerText(d.interpolationDegree)),
      ]), 'META_STOP', ...g.comments.map(comment));
      for (const st of g.states) {
        const v = [st.r, st.v, ...(st.a ? [st.a] : [])];
        lines.push([epochText(st.t), ...v.flatMap((p) => [p.x, p.y, p.z].map((x) => digits(x, 3)))].join(' '));
      }
      if (g.covarianceText.length) lines.push('COVARIANCE_START', ...g.covarianceText, 'COVARIANCE_STOP');
    }
    return finish(lines, readOem);
  });
}

export function parseOpm(text: string): OdmResult<Opm> { return run(() => readOpm(text)); }
export function parseOem(text: string): OdmResult<Oem> { return run(() => readOem(text)); }
