/**
 * LV-1, the source ledger (S20 Phase 4; the first half of M-ORBIT-043a): what
 * every number of the parts of five launch vehicles stands on.
 *
 * The ledger is src/design/part-sources.json, one row per number: the mark
 * (published, secondary, derived, estimate, placeholder), the number as its
 * document prints it, where, the words around it, and the documents that print
 * another. The catalogue (src/data/parts.ts) says the same in short in each
 * part's `source`, which the Build section's cards show. This test holds the
 * three together, so that no number of these vehicles can change, appear or
 * lose its source without its row:
 *
 *  1. every number of every part the vehicles are built from has one row, with
 *     the part's own value, and no row is left over;
 *  2. a number marked as printed or derived is its document's number (or the
 *     arithmetic on such numbers, worked out here), rounded to the decimals the
 *     catalogue writes it with (kN for a thrust, at least one for a size), and
 *     each of the document's numbers stands in the words quoted;
 *  3. what a part's card shows of its `source` has every document its rows
 *     lean on and calls a number an estimate exactly when its row does;
 *  4. in the whole catalogue, the parts that still cite nothing for some or
 *     all of their numbers are at most those listed here (KPI-20): the list
 *     may only get shorter. Those whose source is words without an address are
 *     listed too, so that a vague text does not pass for a source.
 *
 * Which parts: found from the vehicles by value (src/design/vehicle-parts.ts),
 * not listed, so a part added to one of them asks for its rows.
 *
 * Not covered: how many engines and strap-ons there are, the engines' own
 * masses (each has a record of its own, `EngineMass`, held by
 * tests/parts-engine-masses.test.ts) and the installation fields in
 * src/data/vehicles.ts (separation times, throttle programmes, and what is
 * dropped in flight: Blok I's aft skirt, the Briz-M's tank and the batteries of
 * Electron's second stage, whose 30 kg are an estimate).
 */
import { describe, expect, it } from 'vitest';
import { BOOSTER_BODIES, ENGINE_PARTS, FAIRING_PARTS, STAGE_BODIES, UNCITED } from '../src/data/parts';
import { vehicleById } from '../src/data/vehicles';
import { fairingOf, vehicleParts } from '../src/design/vehicle-parts';
import { sourceItems, type SourceItem } from '../src/design/part-card';
import LEDGER from '../src/design/part-sources.json';

const VEHICLES = ['soyuz21a', 'soyuz21b', 'angaraa5', 'falcon9', 'electron'] as const;

type Basis = 'published' | 'secondary' | 'derived' | 'estimate' | 'placeholder';
interface Row {
  part: string; field: string; value: number; basis: string;
  /** the number in the document, or for `derived` the arithmetic on such numbers; '' for estimate and placeholder */
  printed: string; unit: string;
  /** keys into `sources` */
  sources: string[]; where: string; quote: string; how: string; others: string;
}
interface Source { kind: string; publisher: string; title: string; url: string; cite: string; sha256: string; read: string }
interface Ledger { sources: Record<string, Source>; figures: Row[] }
interface Part { key: string; source: string; vacuumOnly: boolean; figures: Record<string, number> }

const FIELDS = {
  engine: ['thrustSL', 'thrustVac', 'ispSL', 'ispVac', 'minThrottle', 'peakFactor', 'startupS', 'tailoffS'],
  stage: ['dryMass', 'propellantMass', 'diameter', 'length'],
  strapon: ['dryMass', 'propellantMass', 'diameter', 'length'],
  fairing: ['mass', 'diameter', 'length', 'adapter', 'noseLength'],
} as const;
type Kind = keyof typeof FIELDS;

function partOf(kind: Kind, p: { id: string; source: string; vacuumOnly?: boolean }): Part {
  const figures: Record<string, number> = {};
  for (const field of FIELDS[kind]) {
    const v = (p as unknown as Record<string, unknown>)[field];
    if (v !== undefined) figures[field] = v as number;
  }
  return { key: `${kind}:${p.id}`, source: p.source, vacuumOnly: !!p.vacuumOnly, figures };
}

/** The parts the five vehicles are built from, found by value. */
function partsOf(ids: readonly string[]): Part[] {
  const out = new Map<string, Part>();
  const add = (kind: Kind, p: Parameters<typeof partOf>[1] | null, where: string) => {
    if (!p) throw new Error(`${where}: no part of the catalogue emits it`);
    out.set(`${kind}:${p.id}`, partOf(kind, p));
  };
  for (const id of ids) {
    const spec = vehicleById(id);
    const parts = vehicleParts(spec);
    parts.stages.forEach((s, i) => { add('stage', s.body, `${id} stage ${i}`); add('engine', s.engine, `${id} stage ${i} engine`); });
    parts.boosters.flat().forEach((b, i) => { add('strapon', b.body, `${id} strap-on ${i}`); add('engine', b.engine, `${id} strap-on ${i} engine`); });
    for (const fairing of [spec.fairing, spec.crewedProfile?.fairing]) if (fairing) add('fairing', fairingOf(fairing), `${id} fairing`);
  }
  return [...out.values()];
}

/** SI per unit, for the units the rows use. */
const UNITS: Record<string, number> = { N: 1, kN: 1000, tf: 9806.65, lbf: 4.4482216152605, kg: 1, m: 1, mm: 0.001, s: 1, '%': 0.01 };

/** Works out `3784 + 257` or `5600 * (343 / 311)`: numbers, + − * / and brackets, nothing else. */
function arithmetic(text: string): number {
  const tokens = text.match(/\d+(?:\.\d+)?|[-+*/()]|\S/g) ?? [];
  let i = 0;
  const fail = (): never => { throw new Error(`not arithmetic: "${text}"`); };
  const atom = (): number => {
    const t = tokens[i++] ?? fail();
    if (t === '(') { const v = sum(); if (tokens[i++] !== ')') fail(); return v; }
    return /^\d/.test(t) ? Number(t) : fail();
  };
  const product = (): number => {
    let v = atom();
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * atom() : v / atom();
    return v;
  };
  function sum(): number {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  }
  const v = sum();
  if (i !== tokens.length) fail();
  return v;
}

const SIZES = ['diameter', 'length', 'adapter', 'noseLength'];
/** The one size kept to a whole metre: 15 for 15 255 mm (its row says so). */
const WHOLE_METRES = ['fairing:protonm length'];

/**
 * Half a unit of the last decimal the catalogue writes `value` with: 0.05 for
 * 11.4 m, 500 N for 845 kN, 0.5 kg for 11 184 kg. A size has at least one
 * decimal, as 4.0 m reads as 4 here.
 */
function halfDigit(at: string, field: string, value: number): number {
  const scale = field.startsWith('thrust') ? 1000 : 1;
  const written = (String(Number((value / scale).toPrecision(12))).split('.')[1] ?? '').length;
  const decimals = SIZES.includes(field) && !WHOLE_METRES.includes(at) ? Math.max(1, written) : written;
  return 0.5 * scale * 10 ** -decimals;
}

/** The numbers in a document's words: "2,370", "44 413", "30,38" and "19.60" alike; a comma is read both ways. */
function numbersIn(words: string): number[] {
  const found = words.match(/\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+(?!\d)(?:\.\d+)?|\d+(?:[.,]\d+)?/g) ?? [];
  return found.flatMap((n) => [Number(n.replace(/[ ,\u00a0\u202f]/g, '')), Number(n.replace(',', '.'))]);
}

const bare = (address: string) => address.replace(/^https?:\/\//, '').replace(/^www\./, '');
/** Whether the card shows a document: its address as a link, whole, or its short name in a text. */
const showsDocument = (items: readonly SourceItem[], s: Source) => items.some((i) =>
  i.kind === 'link' ? [bare(s.url), bare(s.cite)].includes(bare(i.url)) : i.text.includes(s.cite));

/** Numbers a derived row may use that no document has to print: 9.81 m/s², kilograms in a tonne, four strap-ons, nine engines. */
const OUR_OWN = [9.81, 1000, 4, 9];

/** How a card's text names each number when it owns up to an estimate. */
const CALLED: Record<(typeof FIELDS)[Kind][number], RegExp> = {
  thrustSL: /sea-level thrust/, thrustVac: /vacuum thrust/, ispSL: /sea-level specific impulse/, ispVac: /(?<!sea-level )specific impulse/,
  minThrottle: /lowest throttle/, mass: /mass/, dryMass: /dry mass|both masses/, propellantMass: /propellant|both masses/,
  diameter: /diameter/, length: /length/, adapter: /length/, noseLength: /length/, peakFactor: /peak/, startupS: /start-up/, tailoffS: /tail-off/,
};

const BASES: readonly Basis[] = ['published', 'secondary', 'derived', 'estimate', 'placeholder'];
const LEANS: readonly string[] = ['published', 'secondary', 'derived'];
/** Who may stand behind "published": the maker, the operator, an agency or a state document. */
const FIRST_HAND = ['maker', 'operator', 'agency', 'official document'];

/** Everything wrong between the catalogue's parts and the ledger, in words; empty when they agree. */
function problems(parts: readonly Part[], ledger: Ledger): string[] {
  const out: string[] = [];
  const rows = new Map<string, Row>();
  const used = new Set<string>();
  for (const row of ledger.figures) {
    const at = `${row.part} ${row.field}`;
    if (rows.has(at)) out.push(`${at}: two rows`);
    rows.set(at, row);
    // the documents the remarks name, each by its key in brackets
    for (const [, key] of `${row.how} ${row.others}`.matchAll(/\[(\w+)\]/g)) {
      if (ledger.sources[key]) used.add(key);
      else out.push(`${at}: names [${key}], which is not in the list`);
    }
  }
  for (const part of parts) {
    const { items } = sourceItems(part.source);
    // a piece with an address is a link on the card, and its words are not shown
    const texts = items.flatMap((i) => (i.kind === 'text' ? [i.text] : []));
    const owned = texts.filter((t) => /estimate/.test(t));
    const leansOn = new Set<string>();
    for (const [field, value] of Object.entries(part.figures)) {
      const at = `${part.key} ${field}`;
      const row = rows.get(at);
      if (!row) { out.push(`${at}: no row says where ${value} comes from`); continue; }
      rows.delete(at);
      if (row.value !== value) out.push(`${at}: the part has ${value}, its row ${row.value}`);
      if (!BASES.includes(row.basis as Basis)) out.push(`${at}: unknown mark "${row.basis}"`);
      const calledEstimate = owned.some((t) => CALLED[field as keyof typeof CALLED].test(t));
      if (calledEstimate !== (row.basis === 'estimate')) out.push(`${at}: ${calledEstimate ? 'its card calls it an estimate, its row does not' : 'an estimate its card does not own up to'}`);
      const placeholder = part.vacuumOnly && (field === 'thrustSL' || field === 'ispSL');
      if ((row.basis === 'placeholder') !== placeholder) out.push(`${at}: a placeholder is the sea-level pair of an engine that only lights in vacuum, nothing else`);
      if (!LEANS.includes(row.basis)) {
        if (row.basis === 'estimate' && !row.how) out.push(`${at}: an estimate says what it rests on`);
        if (row.printed || row.sources.length) out.push(`${at}: marked ${row.basis}, yet it names a document's number`);
        continue;
      }
      if (row.sources.length === 0) out.push(`${at}: marked ${row.basis} without a document`);
      if (!row.where || !row.quote) out.push(`${at}: marked ${row.basis} without the place or the words`);
      if (row.basis === 'derived' && !row.how) out.push(`${at}: derived, but not how`);
      for (const key of row.sources) {
        const source = ledger.sources[key];
        if (!source) { out.push(`${at}: source "${key}" is not in the list`); continue; }
        used.add(key);
        leansOn.add(key);
        if (row.basis === 'published' && !FIRST_HAND.includes(source.kind)) out.push(`${at}: marked published on a ${source.kind} source`);
      }
      const unit = UNITS[row.unit];
      if (unit === undefined) { out.push(`${at}: unknown unit "${row.unit}"`); continue; }
      const printed = arithmetic(row.printed) * unit;
      if (Math.abs(printed - value) > halfDigit(at, field, value) * (1 + 1e-9)) out.push(`${at}: ${value} is not ${row.printed} ${row.unit} (${printed})`);
      const single = /^\d+(\.\d+)?$/.test(row.printed);
      if (single === (row.basis === 'derived')) out.push(`${at}: marked ${row.basis}, but "${row.printed}" is ${single ? 'one printed number' : 'arithmetic'}`);
      const quoted = numbersIn(row.quote);
      for (const n of row.printed.match(/\d+(?:\.\d+)?/g) ?? []) {
        if (!quoted.includes(Number(n)) && (single || !OUR_OWN.includes(Number(n)))) out.push(`${at}: ${n} does not stand in the words quoted`);
      }
    }
    if (part.source.includes(UNCITED)) out.push(`${part.key}: still "not cited"`);
    for (const key of leansOn) if (!showsDocument(items, ledger.sources[key])) out.push(`${part.key}: its card does not show ${key} ("${ledger.sources[key].cite}")`);
    for (const t of texts) if (t.split('(').length !== t.split(')').length) out.push(`${part.key}: its card shows half a bracket, "${t}"`);
  }
  for (const at of rows.keys()) out.push(`${at}: a row for no number of these vehicles`);
  for (const [key, s] of Object.entries(ledger.sources)) {
    if (!used.has(key)) out.push(`source ${key}: no row names it`);
    if (!/^https?:\/\/\S+$/.test(s.url)) out.push(`source ${key}: no address`);
    if (!s.publisher || !s.title || !s.cite) out.push(`source ${key}: no publisher, title or short name`);
    if (![...FIRST_HAND, 'secondary'].includes(s.kind)) out.push(`source ${key}: unknown kind "${s.kind}"`);
    if (!/^[0-9a-f]{64}$/.test(s.sha256) || !/^\d{4}-\d{2}-\d{2}$/.test(s.read)) out.push(`source ${key}: no fingerprint and date of the copy that was read`);
  }
  return out;
}

const PARTS = partsOf(VEHICLES);
const ledger = LEDGER as Ledger;

describe('LV-1: the source ledger of Soyuz-2.1a, Soyuz-2.1b, Angara-A5, Falcon 9 and Electron', () => {
  it('has one row for every number of the 33 parts, and each agrees with the part, its document and the card', () => {
    expect([PARTS.length, PARTS.reduce((n, p) => n + Object.keys(p.figures).length, 0)]).toEqual([33, 139]);
    expect(problems(PARTS, ledger)).toEqual([]);
  });

  it('notices a number changed, a row or a source taken away, and an estimate passed off as printed', () => {
    // only what the edit adds, so that this test speaks of the check and the one above of the data
    const before = new Set(problems(PARTS, ledger));
    const added = (parts: readonly Part[], l: Ledger) => problems(parts, l).filter((p) => !before.has(p));
    const edit = (change: (l: Ledger) => void) => {
      const copy = structuredClone(ledger);
      change(copy);
      return added(PARTS, copy);
    };
    const first = (l: Ledger, basis: Basis, field?: string) => l.figures.find((r) => r.basis === basis && (!field || r.field === field))!;
    const swap = (key: string, change: (p: Part) => Partial<Part>) => added(PARTS.map((p) => (p.key === key ? { ...p, ...change(p) } : p)), ledger);
    const name = (r: Row) => `${r.part} ${r.field}`;
    // the catalogue changes without its row
    const mass = first(ledger, 'secondary', 'dryMass');
    expect(swap(mass.part, (p) => ({ figures: { ...p.figures, dryMass: mass.value + 1 } }))).toEqual([
      `${name(mass)}: the part has ${mass.value + 1}, its row ${mass.value}`, expect.stringContaining(`${name(mass)}: ${mass.value + 1} is not ${mass.printed}`)]);
    // the catalogue and its row change together, and the document's words do not
    const moved = structuredClone(ledger);
    Object.assign(first(moved, 'secondary', 'dryMass'), { value: mass.value + 1, printed: String(mass.value + 1) });
    expect(added(PARTS.map((p) => (p.key === mass.part ? { ...p, figures: { ...p.figures, dryMass: mass.value + 1 } } : p)), moved))
      .toEqual([`${name(mass)}: ${mass.value + 1} does not stand in the words quoted`]);
    // a part loses its source, or links another article
    expect(swap(mass.part, () => ({ source: UNCITED }))).toContain(`${mass.part}: still "not cited"`);
    const linked = PARTS.find((p) => ledger.figures.some((r) => r.part === p.key && r.sources.some((k) => /^en\.wikipedia/.test(ledger.sources[k].cite))))!;
    expect(swap(linked.key, (p) => ({ source: p.source.replace(/(wikipedia\.org\/wiki\/[^\s;]+)/g, '$1_Block_9') })))
      .toEqual([expect.stringContaining(`${linked.key}: its card does not show wiki_`)]);
    // a row goes
    const row = first(ledger, 'published');
    expect(edit((l) => { l.figures.splice(l.figures.findIndex((r) => name(r) === name(row)), 1); })).toContain(`${name(row)}: no row says where ${row.value} comes from`);
    // a document goes
    expect(edit((l) => { delete l.sources[row.sources[0]]; })).toContain(`${name(row)}: source "${row.sources[0]}" is not in the list`);
    // an estimate or a derived number is called published, and an estimate is not owned up to
    const guess = first(ledger, 'estimate'), sum = first(ledger, 'derived');
    expect(edit((l) => { first(l, 'estimate').basis = 'published'; })).toContain(`${name(guess)}: marked published without a document`);
    expect(edit((l) => { first(l, 'derived').basis = 'published'; })).toContain(`${name(sum)}: marked published, but "${sum.printed}" is arithmetic`);
    expect(swap(guess.part, (p) => ({ source: p.source.replace(/estimate/g, 'figure') }))).toContain(`${name(guess)}: an estimate its card does not own up to`);
    // a printed number is called an estimate
    expect(swap(mass.part, (p) => ({ source: `${p.source} ; dry mass an estimate` }))).toEqual([`${name(mass)}: its card calls it an estimate, its row does not`]);
  });

  it('works out arithmetic, and only arithmetic', () => {
    expect(arithmetic('3784 + 257')).toBe(4041);
    expect(arithmetic('10 - 2 * 3 / (1 + 2)')).toBe(8);
    for (const bad of ['', '1 +', '2 kg', '(1', '1 2', '-1']) expect(() => arithmetic(bad), bad).toThrow(/not arithmetic/);
  });
});

describe('KPI-20: the parts of the whole catalogue that cite nothing for some or all of their numbers', () => {
  /** On 2026-12-28, after LV-1. Take an id out when its part gets a source; never put one in. */
  const STILL_UNCITED: Record<string, readonly string[]> = {
    engines: ['rd276', 'rd0210', 'rd0213', 'rd180', 'gem63', 'rl10c1', 'be4', 'gem63xl', 'rl10c11', 'vinci', 'yf77', 'yf100', 'yf75d', 'le9',
      'srb3', 'le5b3', 's139', 'psomxl', 'vikas', 'l25', 'raptor2', 'raptor2-rvac'],
    stages: ['p3', 'ccb', 'centaur3', 'centaur5', 'ulpm', 'cz5s2', 'ps1', 'ps2', 'ps4', 'superheavy', 'ship'],
    strapons: ['p120c', 'psomg', 'psoma'],
    fairings: ['atlasv551', 'vulcan', 'longmarch2d', 'longmarch3be', 'h2a202', 'longmarch5', 'pslvxl'],
  };

  /** Sources in words, without an address: read by hand on 2026-12-28, each says where its figures come from. */
  const IN_WORDS: Record<string, readonly string[]> = {
    engines: ['rutherford-vac', 'srba3', 'rd107-8d74ps', 'rd108-8d75ps', 'rd107-8d74k', 'rd108-8d75k', 'rd0109', 'f1', 'j2'],
    stages: ['blokI-rd0124', 'core'],
    strapons: ['side'],
    fairings: ['soyuz21a', 'soyuz21a-crew', 'soyuz21b', 'electron'],
  };

  it('are no more than those left on 2026-12-28', () => {
    const lists = { engines: ENGINE_PARTS, stages: STAGE_BODIES, strapons: BOOSTER_BODIES, fairings: FAIRING_PARTS };
    const those = (has: (source: string) => boolean) => Object.fromEntries(Object.entries(lists).map(([list, parts]) => [list, parts.filter((p) => has(p.source)).map((p) => p.id)]));
    const now = those((source) => source.includes(UNCITED));
    for (const [list, ids] of Object.entries(now)) {
      expect(ids.filter((id) => !STILL_UNCITED[list].includes(id)), `${list} that lost their source`).toEqual([]);
      expect(STILL_UNCITED[list].filter((id) => !ids.includes(id)), `${list} that have a source now: take them off the list`).toEqual([]);
    }
    expect(those((source) => !source.includes(UNCITED) && !sourceItems(source).items.some((i) => i.kind === 'link')), 'sources in words: does each say where its figures come from?').toEqual(IN_WORDS);
  });
});
