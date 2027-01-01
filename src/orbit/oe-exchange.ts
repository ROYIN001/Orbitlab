/** OE-3. Serialize the results that were actually calculated. No recomputation,
 * conversion of imported frames or times, network requests or retained files. */
import { parseOem, parseOpm, writeOem, writeOpm, numberText, type OemSegment, type OdmErrorCode } from '../astro/tools/odm';
import { isoOf, parseIso } from '../astro/tools/calendar';
import { jd2, type Jd2 } from '../astro/base/time';
import { csvText } from '../csv-text';
import { EOP_AS_OF } from './eop-table';
import type { History, PropagationRequest } from './oe-propagation';
import type { Pass } from './passes';
import type { Overflight } from './overflights';
import type { Conjunction } from './screening';
import type { ElementSet } from './tle';

type Cell = string | number | boolean;
type Fields = Record<string, Cell>;
type States = OemSegment['states'];
export type Format = 'opm' | 'oem' | 'csv';
export type Trajectory = { input: Omit<PropagationRequest, 'table'>; history: History };
type Station = { station: string; lat: number; lon: number; h: number; minEl: number };
export type Results = {
  orbit?: Trajectory & { id: string; deep: boolean };
  passes?: Station & { start: number; list: Pass[] };
  over?: Station & { start: number; days: number; list: Overflight[] };
  near?: { start: number; days: number; within: number; radius: number; list: Conjunction[] };
};
export type Catalogue = {
  el: ElementSet; group: string; provider: string; from: string; asOf: string; fetched: string;
  partial: string[]; snapshotAsOf?: string; upload?: File; orientation: string;
};
type Request =
  | { action: 'read'; file: File; segment: number }
  | ({ catalogue: Catalogue; includeFile: boolean } & (
    | { action: 'orbit'; result: NonNullable<Results['orbit']>; model: number; index: number; format: Format }
    | { [K in Exclude<keyof Results, 'orbit'>]: { action: K; result: NonNullable<Results[K]> } }[Exclude<keyof Results, 'orbit'>]
  ));
export type ExchangeRequest = { kind: 'exchange'; request: Request };
export interface Prepared {
  filename: string; body: string; total: number; first: string; last: string;
  details: string; source: string; segments?: number; sample?: string[][];
}
export type Reply = Prepared | { error: { code: OdmErrorCode | 'limit' | 'private' | 'id' | 'failed'; line: number } };

const failure = (code: Extract<Reply, { error: unknown }>['error']['code'], line = 0): Reply => ({ error: { code, line } });
const epoch = (t: Jd2) => isoOf(t, 9).replace(/0+$/, '').replace(/\.$/, '');
const utc = (jd: number) => isoOf(jd2(jd), 3);
const elements = (el: ElementSet) => epoch({ a: el.jdEpoch, b: el.jdEpochFrac });
const identification = (el: ElementSet) => ({ object: el.name || String(el.satnum), norad: el.satnum, elements_utc: elements(el) });
const deg = (rad: number) => rad * 180 / Math.PI;
const cell = (x: Cell) => typeof x === 'string' ? csvText(x.trimStart()) : String(x);
const vector = (p: States[number]['r']) => [p.x, p.y, p.z].map(x => numberText(x, 3)!);
const vectorKeys = ['epoch', 'x_km', 'y_km', 'z_km', 'vx_km_s', 'vy_km_s', 'vz_km_s'];

async function digest(file: File) {
  const raw = await file.arrayBuffer();
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', raw));
  return { raw, sha: Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('') };
}

/** The preview is bounded, the file is complete. Vector digits are already
 * numeric text in kilometres. In particular a negative velocity is not a formula. */
function csv(meta: Fields, keys: string[], rows: string[][]) {
  const pre = Object.values(meta).map(cell).join(',');
  return [[...Object.keys(meta), ...keys].join(','), ...rows.map(row => pre + ',' + row.join(','))].join('\r\n') + '\r\n';
}

function stateTable(meta: Fields, states: States) {
  const acceleration = states.some(s => s.a);
  const keys = acceleration ? [...vectorKeys, 'ax_km_s2', 'ay_km_s2', 'az_km_s2'] : vectorKeys;
  const rows = states.map(s => [epoch(s.t), ...vector(s.r), ...vector(s.v),
    ...(!acceleration ? [] : s.a ? vector(s.a) : ['', '', ''])]);
  return { sample: [keys, ...rows.slice(0, 20)], body: csv(meta, keys, rows) };
}

async function readFile(file: File, segment: number): Promise<Reply> {
  if (file.size > 2 * 1024 * 1024) return failure('limit');
  const { raw, sha } = await digest(file);
  let data: string;
  try { data = new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch { return failure('bad-line'); }
  // The KVN writer uses the same line limit. In particular a very long
  // ORIGINATOR must not multiply by thousands of rows during CSV expansion.
  const lines = data.split(/\r\n|\n|\r/);
  const long = lines.findIndex(l => l.length > 254);
  if (long !== -1) return failure('bad-line', long + 1);
  const format = data.match(/^\s*CCSDS_(OEM|OPM)_VERS\s*=/i)?.[1].toUpperCase();
  if (!format) return failure('not-an-odm', 1);
  const parsed = format === 'OEM' ? parseOem(data) : parseOpm(data);
  if (!parsed.ok) return { error: parsed.error };
  const doc = parsed.value, h = doc.header;
  const groups = 'segments' in doc ? doc.segments : [{ metadata: doc.metadata, states: [{ ...doc.state, t: doc.epoch }] }];
  const g = groups[segment];
  if (!g) return failure('empty-segment');
  const m = g.metadata, first = epoch(g.states[0].t), last = epoch(g.states.at(-1)!.t);
  const meta = { file_sha256: sha, format, version: h.version, originator: h.originator, created_utc: h.creationDate,
    segment: segment + 1, object: m.objectName, id: m.objectId, center: m.centerName, frame: m.refFrame,
    frame_epoch: m.refFrameEpoch || '', time_system: m.timeSystem, first, last };
  return { ...stateTable(meta, g.states), total: g.states.length, first, last, segments: groups.length,
    filename: 'Orbitlab-' + format + '-' + (segment + 1) + '.csv',
    details: [format + ' ' + h.version, m.objectName, m.objectId, m.centerName, m.refFrame, m.timeSystem].join(' · '),
    source: h.originator + ' · ' + h.creationDate + ' UTC · SHA-256 ' + sha };
}

function pass(p: Pass) {
  return { rise_utc: p.rise ? utc(p.rise.jd) : '', peak_utc: utc(p.top.jd), set_utc: p.set ? utc(p.set.jd) : '',
    peak_elevation_deg: deg(p.top.el), peak_azimuth_deg: deg(p.top.az), peak_range_m: p.top.range,
    visible_from_utc: p.visible ? utc(p.visible.from) : '', visible_until_utc: p.visible ? utc(p.visible.to) : '' };
}

function settings(input: Trajectory['input'], model: number, name: string) {
  if (model) return model === 1 ? 'Two-body EGM2008 GM' : name;
  return ['DOP853 EGM2008 ' + input.degree + 'x' + (input.degree === 20 ? 20 : 0), 'tol=' + input.tolerance,
    input.sun && 'Sun', input.moon && 'Moon', input.radiation && 'SRP Cr=1.3',
    input.drag && 'NRLMSISE-00 Cd=2.2 F107=140 F107A=140 Ap=15',
    (input.radiation || input.drag) && 'A/m=' + input.ratio + ' m^2/kg'].filter(Boolean).join(' ');
}

export async function exchange(p: Request): Promise<Reply> {
  if (p.action === 'read') return readFile(p.file, p.segment);
  const c = p.catalogue, el = c.el;
  const mixed = p.action === 'near' && !!c.upload;
  const local = c.group === 'imported';
  if ((local || mixed) && (!p.includeFile || !c.upload)) return failure('private');
  // Sky accepts large element files. Bound repeated free text before building
  // rows so an oversized OMM name cannot expand into gigabytes of CSV.
  const large = (s?: string | null) => (s?.length ?? 0) > 4096;
  if (large(el.name) || (p.action === 'orbit' && large(p.result.id))
      || (p.action === 'near' && p.result.list.some(x => large(x.other.el.name)))
      || (p.action === 'over' && p.result.list.some(x => large(x.object.el.name)))) return failure('bad-line');
  const sha = (local || mixed) && c.upload ? (await digest(c.upload)).sha : '';
  const onlyFile = local && p.action !== 'near';
  // A partial online catalogue is dated by its successful queries only.
  // Single-group results use that group's date. Screening can span both.
  const fallback = p.action !== 'near' && c.partial.includes(c.group);
  const both = p.action === 'near' && c.partial.length > 0;
  const snapshot = c.snapshotAsOf ?? '';
  const origin = onlyFile ? 'file' : c.provider + ' ' + (fallback ? 'snapshot' : c.from);
  const date = onlyFile ? '' : fallback ? snapshot : c.asOf;
  const source = [origin, date, both && 'snapshot ' + snapshot + ' (' + c.partial.join(', ') + ')',
    sha && 'SHA-256 ' + sha].filter(Boolean).join(' · ');
  const base = { source: origin, dataset_as_of: date, fetched: onlyFile || fallback ? '' : c.fetched,
    snapshot_groups: both ? c.partial.join(' ') : '', snapshot_as_of: both ? snapshot : '', file_sha256: sha, group: c.group };
  if (p.action === 'orbit') {
    const { input, history, id, deep } = p.result, { format, model, index } = p;
    const rows = history.rows;
    const selected = format === 'opm' ? [rows[index]] : rows;
    const points = selected.map(row => {
      const [x, y, z, vx, vy, vz] = row.states[model];
      return { t: parseIso(row.utc), r: { x, y, z }, v: { x: vx, y: vy, z: vz } };
    });
    const first = selected[0].utc, last = selected.at(-1)!.utc;
    const name = ['Cowell', 'Kepler', deep ? 'SDP4' : 'SGP4'][model];
    const meta = { ...base, ...identification(el), id, eop_as_of: c.orientation, eop_quality: history.quality,
      from_utc: first, until_utc: last, frame: 'GCRF', center: 'EARTH', time_system: 'UTC', model: name,
      initial_state_utc: rows[0].utc, step_s: format === 'opm' ? '' : history.interval, settings: settings(input, model, name) };
    const filename = 'Orbitlab-' + el.satnum + '-' + name + '-' + first.slice(0, 19).replace(/[:\-]/g, '') + '.' + format;
    const details = [meta.object, id, name, 'GCRF', 'UTC', format === 'csv' ? 'CSV' : 'KVN 3.0'].filter(Boolean).join(' · ');
    const summary = { filename, total: points.length, first, last, details, source };
    if (format === 'csv') return { ...summary, ...stateTable(meta, points) };
    // Never invent an international designator or silently change an object's name.
    if (!/^\d{4}-\d{3}[A-Z]+$/.test(id) || !/^[ -~]+$/.test(meta.object)) return failure('id');
    const header = { version: '3.0', creationDate: new Date().toISOString().slice(0, 23), originator: 'ORBITLAB',
      comments: ['Educational simulation. Up to 17 significant digits.', name + ' from ' + origin + (date ? ' as of ' + date : ''),
        ...(sha ? ['SHA-256 ' + sha] : []), 'NORAD ' + el.satnum + ' elements ' + meta.elements_utc + ' UTC',
        'Start ' + meta.initial_state_utc + ' UTC, EOP ' + history.quality + ' ' + c.orientation, meta.settings] };
    const metadata = { comments: [], objectName: meta.object, objectId: id, centerName: meta.center, refFrame: meta.frame, timeSystem: meta.time_system };
    const result = format === 'oem' ? writeOem({ header, segments: [{ metadata: { ...metadata,
      startTime: points[0].t, stopTime: points.at(-1)!.t }, states: points, comments: [], covarianceText: [] }] })
      : writeOpm({ header, metadata, epoch: points[0].t, state: points[0], comments: [], other: [] });
    return result.ok ? { ...summary, body: result.value } : { error: result.error };
  }
  const r = p.result, first = utc(r.start), last = utc(r.start + ('days' in r ? r.days : 3));
  const meta = { ...base, report: p.action, from_utc: first, until_utc: last, eop_as_of: p.action === 'near' ? '' : EOP_AS_OF, model: 'SGP4/SDP4',
    ...('station' in r ? { station: r.station, lat_deg: deg(r.lat), lon_deg: deg(r.lon), height_m: r.h,
      min_elevation_deg: deg(r.minEl), refraction: p.action === 'passes' } :
      { station: 'N/A', within_m: r.within, radius_m: r.radius, screened: 'loaded catalogue' }) };
  let events: Fields[];
  if (p.action === 'near') {
    // one that flies along may be listed from farther off: the file holds what comes within its limit
    events = p.result.list.filter((c) => c.approach.miss <= p.result.within).map(({ other, approach: a, along }) => ({ ...identification(el), other: other.el.name || '',
      other_norad: other.el.satnum, other_group: other.source, other_elements_utc: elements(other.el),
      closest_utc: utc(a.tca), miss_distance_m: a.miss, relative_speed_m_s: a.speed, flies_along: along }));
  } else if (p.action === 'over') {
    events = p.result.list.map(f => ({ ...identification(f.object.el), ...pass(f.pass), off_nadir_deg: deg(f.offNadir),
      ground_range_m: f.groundRange, daylight: f.daylight, solar_time_h: f.solarTime, northbound: f.northbound,
      side: f.side, incidence_deg: deg(f.incidence) }));
  } else events = p.result.list.map(x => ({ ...identification(el), ...pass(x) }));
  if (!events.length) return failure('empty-segment');
  const keys = Object.keys(events[0]);
  const cols = p.action === 'near' ? ['other', 'closest_utc', 'miss_distance_m', 'relative_speed_m_s', 'flies_along']
    : ['object', 'peak_utc', 'peak_elevation_deg', 'peak_range_m'];
  const details = 'station' in r ? r.station + ' · ' + deg(r.lat).toFixed(4) + '°, ' + deg(r.lon).toFixed(4) + '° · ≥ ' + deg(r.minEl).toFixed(2) + '°' : '≤ ' + r.within / 1000 + ' km';
  return { first, last, total: events.length, source, details: details + ' · UTC',
    sample: [cols, ...events.slice(0, 20).map(row => cols.map(k => String(row[k])))],
    body: csv(meta, keys, events.map(row => keys.map(k => cell(row[k])))), filename: 'Orbitlab-' + p.action + '.csv' };
}
