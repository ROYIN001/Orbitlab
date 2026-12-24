/**
 * A conjunction data message read (roadmap P2.5, for M01): the warning an
 * operator receives of a close approach to its satellite, in the CCSDS
 * format (CCSDS 508.0-B-1, *Conjunction Data Message*, KVN form) — the time
 * of closest approach, both objects' states at it, and each one's position
 * covariance as the orbit determination behind it measured it.
 *
 * With it the probability of collision is the operators' own: computed from
 * the message's covariances instead of the rough ones estimated for public
 * element sets (R04), which is why a screening of element sets shows traffic
 * and a message shows risk. An operator of a satellite gets these messages
 * for it from the combined space operations centre (through Space-Track); the
 * app only reads a file the user brings, and nothing leaves the page.
 *
 * The probability is src/orbit/conjunction.ts's two-dimensional one; each
 * object's axes are taken from its inertial velocity, as CCSDS defines them
 * (a state in ITRF has the Earth's turning added back, ω × r). The combined
 * radius of the two bodies is not a field of the format: a `COMMENT HBR = …`
 * line, as NASA's test messages carry one, is read, otherwise the user gives
 * it.
 *
 * DOM-free; tests/cdm.test.ts holds the probability to NASA CARA's test
 * conjunctions and the reading to the format.
 */
import { v3 } from '../physics/vec3';
import { collisionProbability, inertialVelocity, rtnAxes, rtnToFrame, type Mat3, type PosVel, type Probability } from './conjunction';

export interface CdmObject {
  /** OBJECT1 or OBJECT2 */
  role: string;
  designator: string;
  name: string;
  /** the reference frame of the state (EME2000, GCRF, ITRF) */
  frame: string;
  /** the state at the closest approach, m and m/s, in `frame` */
  state: PosVel;
  /** the position covariance in the object's radial, transverse, normal axes, m² */
  covRtn: Mat3;
  /** position and velocity together in the same axes, 36 numbers by rows (m², m²/s, m²/s²); null where the message does not give every velocity row */
  covariance: number[] | null;
}

export interface ConjunctionMessage {
  /** the time of closest approach, Julian date (UTC) */
  tca: number;
  /** as the message states them: miss distance, m; relative speed, m/s; null where absent */
  miss: number | null;
  speed: number | null;
  /** the message's own probability and the method it names, where given */
  pc: number | null;
  pcMethod: string | null;
  /** the combined radius from a `COMMENT HBR` line, m */
  hbr: number | null;
  originator: string | null;
  created: string | null;
  objects: [CdmObject, CdmObject];
}

/** Why a file is not a conjunction data message this reader takes. */
export class CdmError extends Error {}

const STATE = ['X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT'] as const;
const COV = ['CR_R', 'CT_R', 'CT_T', 'CN_R', 'CN_T', 'CN_N'] as const;
/** the lower triangle of the velocity rows, as the format lists it */
const COV_RATES = ['RDOT', 'TDOT', 'NDOT'].flatMap((row, i) => ['R', 'T', 'N', 'RDOT', 'TDOT', 'NDOT'].slice(0, 4 + i).map((column) => `C${row}_${column}`));

/** A date as CCSDS writes it (UTC): 2008-06-27T15:34:55.320, or with a day of the year, 2008-179T15:34:55.320. */
function julianOf(s: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/.exec(s) ?? null;
  const d = /^(\d{4})-(\d{3})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/.exec(s) ?? null;
  let ms: number;
  if (m) ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) + Number(m[6]) * 1000;
  else if (d) ms = Date.UTC(+d[1], 0, 1, +d[3], +d[4]) + (+d[2] - 1) * 86400000 + Number(d[5]) * 1000;
  else throw new CdmError(`not a CCSDS time: ${s}`);
  return ms / 86400000 + 2440587.5;
}

/** Read a CDM in KVN. Throws `CdmError` for anything that is not one with both objects' states and covariances. */
export function parseCdm(text: string): ConjunctionMessage {
  const head = new Map<string, string>();
  const objects: Map<string, string>[] = [];
  let hbr: number | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const hb = /^COMMENT\s+HBR\s*=\s*([-+\d.eE]+)/.exec(line);
    // AF-8: a combined radius is a positive length; any other value is ignored, and the user gives one
    if (hb) { const v = Number(hb[1]); hbr = Number.isFinite(v) && v > 0 ? v : null; continue; }
    if (line.startsWith('COMMENT')) continue;
    const kv = /^([A-Z0-9_]+)\s*=\s*(.*?)\s*(\[[^\]]*\])?$/.exec(line);
    if (!kv) continue;
    const [, key, value] = kv;
    if (key === 'OBJECT') { objects.push(new Map([['OBJECT', value]])); continue; }
    (objects.length ? objects[objects.length - 1] : head).set(key, value);
  }
  if (!head.has('CCSDS_CDM_VERS')) throw new CdmError('no CCSDS_CDM_VERS: not a conjunction data message (KVN)');
  if (objects.length !== 2) throw new CdmError(`${objects.length} objects, not two`);
  const num = (m: Map<string, string>, key: string): number => {
    const v = Number(m.get(key));
    if (!m.has(key) || !Number.isFinite(v)) throw new CdmError(`no ${key}`);
    return v;
  };
  const opt = (key: string): number | null => (head.has(key) && Number.isFinite(Number(head.get(key))) ? Number(head.get(key)) : null);
  const obj = (m: Map<string, string>): CdmObject => {
    const [x, y, z, vx, vy, vz] = STATE.map((k) => num(m, k) * 1000);
    const [rr, tr, tt, nr, nt, nn] = COV.map((k) => num(m, k));
    // AF-8 (M-ORBIT-071): a covariance must be positive definite (Sylvester's criterion), or no probability can come of it
    const det = rr * (tt * nn - nt * nt) - tr * (tr * nn - nt * nr) + nr * (tr * nt - tt * nr);
    if (!(rr > 0 && rr * tt - tr * tr > 0 && det > 0)) throw new CdmError(`the covariance of ${m.get('OBJECT') ?? 'an object'} is not positive definite`);
    const rates = COV_RATES.map((k) => (m.get(k) ? Number(m.get(k)) : NaN));
    const triangle = [rr, tr, tt, nr, nt, nn, ...rates];
    const covariance = !rates.every(Number.isFinite) ? null
      : Array.from({ length: 36 }, (_, k) => { const i = Math.max(Math.floor(k / 6), k % 6), j = Math.min(Math.floor(k / 6), k % 6); return triangle[i * (i + 1) / 2 + j]; });
    return {
      role: m.get('OBJECT') ?? '', designator: m.get('OBJECT_DESIGNATOR') ?? '', name: m.get('OBJECT_NAME') ?? '',
      frame: (m.get('REF_FRAME') ?? '').toUpperCase(),
      state: { r: v3(x, y, z), v: v3(vx, vy, vz) },
      covRtn: [[rr, tr, nr], [tr, tt, nt], [nr, nt, nn]], covariance,
    };
  };
  const tca = head.get('TCA');
  if (!tca) throw new CdmError('no TCA');
  const [a, b] = objects.map(obj);
  if (a.frame !== b.frame) throw new CdmError(`the two states are in different frames (${a.frame}, ${b.frame})`);
  // AF-8: with no relative motion there is no encounter plane, and no probability to give
  if (a.state.v.x === b.state.v.x && a.state.v.y === b.state.v.y && a.state.v.z === b.state.v.z) throw new CdmError('the two objects do not move relative to each other');
  if (!['EME2000', 'GCRF', 'ITRF'].includes(a.frame)) throw new CdmError(`a frame this reader does not take: ${a.frame}`);
  return {
    tca: julianOf(tca), miss: opt('MISS_DISTANCE'), speed: opt('RELATIVE_SPEED'),
    pc: opt('COLLISION_PROBABILITY'), pcMethod: head.get('COLLISION_PROBABILITY_METHOD') ?? null,
    hbr, originator: head.get('ORIGINATOR') ?? null, created: head.get('CREATION_DATE') ?? null,
    objects: [a, b],
  };
}

/** Both objects' covariances turned into the frame of their states, m², each from its own axes. */
export function cdmCovariances(m: ConjunctionMessage): [Mat3, Mat3] {
  // each object's axes from its inertial velocity; an Earth-fixed state has the Earth's turning added back
  const inertial = (o: CdmObject): PosVel => (o.frame === 'ITRF' ? inertialVelocity(o.state) : o.state);
  const [a, b] = m.objects;
  return [rtnToFrame(a.covRtn, rtnAxes(inertial(a))), rtnToFrame(b.covRtn, rtnAxes(inertial(b)))];
}

/** The two-dimensional probability of collision from a message's own states and covariances, for a combined radius (m); null where the model does not apply. */
export function cdmProbability(m: ConjunctionMessage, radius: number): Probability | null {
  const [a, b] = m.objects;
  const [covA, covB] = cdmCovariances(m);
  return collisionProbability(a.state, covA, b.state, covB, radius);
}

/** Whether a symmetric matrix of 6 x 6 is positive definite, by the pivots of its correlations. */
function positiveDefinite(c: readonly number[]): boolean {
  const scale = [0, 7, 14, 21, 28, 35].map((k) => Math.sqrt(c[k])), L: number[][] = [];
  if (!scale.every((x) => x > 0)) return false;
  for (let i = 0; i < 6; i++) {
    L.push([]);
    for (let j = 0; j <= i; j++) {
      let x = c[6 * i + j] / (scale[i] * scale[j]);
      for (let k = 0; k < j; k++) x -= L[i][k] * L[j][k];
      // under rounding there is no telling the sign
      if (i === j && !(x > 1e-13)) return false;
      L[i].push(i === j ? Math.sqrt(x) : x / L[j][j]);
    }
  }
  return true;
}

/** What a message says of one object, by its catalogue number: enough to carry its uncertainty on, or why not. */
export type MessageStart =
  | { ok: true; tca: number; frame: string; r: number[]; v: number[]; covariance: number[] }
  | { ok: false; why: 'other' | 'rates' | 'indefinite' };

export function messageStart(m: ConjunctionMessage, satnum: string | number): MessageStart {
  const wanted = Number(satnum);
  const o = wanted > 0 ? m.objects.find((x) => /^\d+$/.test(x.designator) && Number(x.designator) === wanted) : undefined;
  if (!o) return { ok: false, why: 'other' };
  // some messages fill the velocity rows with zeros where there is nothing to say
  const c = o.covariance;
  if (!c || [21, 28, 35].every((k) => c[k] === 0)) return { ok: false, why: 'rates' };
  if (!positiveDefinite(c)) return { ok: false, why: 'indefinite' };
  const { r, v } = o.state;
  return { ok: true, tca: m.tca, frame: o.frame, r: [r.x, r.y, r.z], v: [v.x, v.y, v.z], covariance: c };
}
