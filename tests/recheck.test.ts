/**
 * The re-check against committed fixtures, the Node half of the
 * Node-against-Chromium test (roadmap T02; Phase 4 map §4.2). The Chromium
 * half is tests/browser/journeys/recheck.mjs: it loads the built app, calls
 * the `check_results` lesson tool through the harness's `app.mcp` on the same
 * files, and holds the answer to the same `expected.json` with the same table.
 *
 * The fixtures (tests/fixtures/recheck/, what each holds:
 * tests/recheck-fixture-build.ts) were written ONCE by
 * scripts/recheck-fixtures.ts in Node and are read here with `?raw` — never a
 * snapshot, never regenerated to make a test pass. The records in the results
 * file were flown live in Node; `expected.json` is Node's re-check of them.
 *
 * Acceptance, fixed before the first run: the same status and the same
 * verdict on every record and criterion that is not borderline, the grading
 * time reached and each re-checked value within this table of engine
 * tolerances. The table was FIXED ON 2026-09-30, BEFORE THE FIRST
 * NODE-AGAINST-CHROMIUM RUN (map §4.2's proposal, with the measures it does
 * not list derived in src/lessons/recheck.ts), and the journey carries the
 * same table (checked below). Each value is at most a hundredth of the
 * tightest tolerance a built-in lesson gives its measure
 * (tests/recheck-core.test.ts). A miss is recorded, never loosened.
 *
 *   | Measure                                                   | Engine tolerance |
 *   |-----------------------------------------------------------|------------------|
 *   | orbit.perigee, .apogee, .semiMajorAxis, .perigeeMiss      | 0.01 km          |
 *   | orbit.inclination, orbit.raanError                        | 1e-4 °           |
 *   | orbit.period                                              | 1e-3 min         |
 *   | orbit.speed                                               | 1e-5 km/s        |
 *   | orbit.eccentricity                                        | 2e-6             |
 *   | dvLeft, loss.gravity/.drag/.steering, burnDv, burnDv.raise| 0.01 m/s         |
 *   | insertionTime, maxQTime, abort.time; an event's time      | 0.01 s           |
 *   | maxQ                                                      | 1e-4 kPa         |
 *   | maxG                                                      | 1e-5 g           |
 *   | abort.maxG; the crewSafe hook's peak                      | 1e-4 g           |
 *   | payload                                                   | 0 kg             |
 *   | dock.hours                                                | 3e-6 h           |
 *   | stableOrbit hook (perigee)                                | 0.01 km          |
 *   | the grading time reached (flownTo)                        | 0.01 s           |
 *   | six-DOF only (not re-flown): nav.positionError 1e-3 m, loop.pm/gmAtMaxQ 1e-4, loop.wcAtMaxQ 1e-5 rad/s, step.overshoot 1e-3 % |
 *
 * DESIGN RECORDS (T01, T02 for designs; added 2026-10-01 with the design
 * lessons of the fixture, and FIXED THAT DAY BEFORE THE FIRST
 * NODE-AGAINST-CHROMIUM RUN OF A DESIGN RECORD): a design's figures are
 * worked out again from the design it kept at its date and level, each held
 * by how it is worked out (src/lessons/recheck.ts `DESIGN_ENGINE_TOLERANCE`,
 * where each derived value is argued):
 *
 *   | kind     | design measures                                       | tolerance                         |
 *   |----------|-------------------------------------------------------|-----------------------------------|
 *   | closed   | sat.mass, .powerMargin, .batteryDod,                  | 1e-9 relative, at least 1e-12     |
 *   |          | .linkMargin, .gsd, .swath, .wheelMargin, .torquerDipole |                                 |
 *   | drag     | sat.dvMargin (its own kind since 2026-12-04, below)   | 1e-4 relative, at least 1e-12     |
 *   | eclipse  | sat.eclipseMax                                        | 2e-4 min                          |
 *   | revisit  | sat.revisitMax                                        | 1e-7 d                            |
 *   | contact  | sat.dataPerDay                                        | 1e-6 relative, at least 1e-12     |
 *   | lifetime | sat.lifetime                                          | 0.1 % relative                    |
 *   | flag     | sat.disposal25y                                       | exact                             |
 *
 * A MISS RECORDED BY W-O, 2026-12-01 (the S20 track's re-baseline of the
 * Orbit propagator; the owner's signature of row 3 of
 * docs/development/reports/W-O-rerecord.md and "3.ก" of 2026-12-01,
 * docs/DECISIONS.md, "Decided 2026-12-01"): the imager's design record
 * (class-theos) now re-checks as `differs`. Its sat.dvMargin moves by 1.65e-9
 * relative against the closed kind's 1e-9, because the Δv kept for drag is
 * worked out from the density at the point the new propagator's frames give;
 * its sat.lifetime moves by 2.7e-7 relative, inside its 0.1 %. The figure on
 * the page (one decimal) is unchanged. Only that record's `sat.*` entries and
 * its status were re-recorded in expected.json; the results file and every
 * flight record are as written in 2026-10. The table is not loosened; whether
 * sat.dvMargin should have a tolerance of its own is a separate question,
 * after W-O.
 *
 * A MISS RECORDED BY PA-P, 2026-12-04 (the mean-element fix of the S20 audit
 * follow-up; the owner's signature of rows 39 and 40 of
 * docs/development/reports/PA-P-rerecord-2.md, measured on the frozen source
 * `8fbfc50`): the same record now differs on two criteria, and W-O's figures
 * above are no longer the fixture's. Its sat.lifetime, the mean-element
 * method's, re-checks as 19.468 yr against the 18.051 yr recorded in 2026-10:
 * +7.853 %, 79 times its 0.1 %, so that criterion is `differs` where it was
 * `match`. Its sat.dvMargin re-checks as 33.223 m/s against the recorded
 * 31.894: +4.168 %, because the Δv kept for drag reads the air where the
 * orbit is under J2, not on the mean ellipse (`differs`, as since W-O). The
 * record's status (`differs`), its verdict (pass) and the counts are
 * unchanged. Only those two criteria's re-checked value, tolerance and status
 * were re-recorded in expected.json; the results file, the scenario and every
 * other entry are as they were.
 *
 * THE TABLE CHANGED ON 2026-12-04, on the owner's signature (item 6 of
 * section 6 of that table; docs/DECISIONS.md of that day), in one row:
 * sat.dvMargin has a kind of its own, `drag`, held to 1e-4 relative where
 * the closed kind's 1e-9 held it, because the Δv kept for drag reads the air
 * at the place the Earth-orientation table gives, and that table is refreshed
 * at each deploy (src/lessons/recheck.ts argues the figure). The journey
 * carries the same row. In expected.json only that criterion's tolerance
 * changed with it (3.32e-8 → 3.32e-3 m/s); its status stays `differs`, the
 * recorded 31.894 m/s being 4.168 % from the re-checked 33.223.
 *
 * W-L re-recorded the three flights and two class-power records on the
 * head build with their original inputs and grading rules. The original
 * class-theos results stay frozen. Its re-check now differs on data per
 * day (160.725 to 160.177), lifetime (18.051 to 19.545 years) and Δv
 * margin (31.894 to 33.425 m/s). Its verdict stays pass. The tolerance
 * table is unchanged. These records omit the optional data stamp, so
 * dataDiffers is false (see astro-wl-data-record.test.ts for stamped records).
 *
 * OE-9 step 2 (S20 3B, 2026-12-22; the owner's approval in docs/DECISIONS.md
 * of that day) re-recorded the three design records' re-checked figures. The
 * sun-synchronous inclination is 0.023° higher, which moves the eclipse, so
 * both class-power records (a power margin of 10.000000 % to 10.000420 %)
 * now differ where they matched or were borderline; class-theos differs on
 * the same three criteria (lifetime 19.545 to 19.396 years). Every verdict
 * stays. The results file and the tolerance table are unchanged.
 *
 * S20-LV, LV-2 (2026-12-23; the owner's approval in docs/DECISIONS.md of that
 * day) gave Falcon 9 sourced engines and masses, so its two flights were built again by recheck-fixture-build.ts with
 * their original inputs and seeds, as W-L did (1698.04 to 1734.33, 95.214 to
 * 95.204; 19.638 to 20.494, 88.793 to 88.611). Every verdict stays; the
 * Soyuz flight, the design records and the tolerance table are as they were.
 *
 * The ascent plan (2026-12-24, docs/PHYSICS.md §5.1) and Falcon 9's new pitch-over changed the same two flights, which were built again the same
 * way (Δv left 1734.33 to 2193.62 m/s and the period 95.204 to 95.208 min; 20.494 to 11.367 m/s and 88.611 to 91.486 min). The second carries
 * 24 t where it carried 20: 20 t reaches the orbit now, and the record has to be a fail. Every verdict stays; all else is as it was.
 *
 * Soyuz-2.1a's programme read in its own frame (2026-12-25, docs/VALIDATION.md §10) moves one figure of expected.json, the peak load the
 * re-check of the abort expects: 17.427964687914454 to 17.427965188134696 g. The record still matches, and the results file is unchanged.
 *
 * S20 Phase 5 (2026-12-29) sizes the array on the hardest day of the year and
 * with the Sun as far as it is then (docs/PHYSICS.md §9.4), so
 * the first class-power record, 10 % when it was handed in, re-checked as a
 * fail at 6.53 %, and the last as 3.86 % where it was 7.25 %. A result kept
 * from before does the same in a classroom, and its record says which build
 * made it. The two records were built again by recheck-fixture-build.ts with
 * their original inputs, as W-L did, so that the file again holds a design at
 * the edge of its bound (borderline) and one that matches. The rebuild also
 * took in the inclination OE-9 had moved (97.516 to 97.54 degrees, above): the
 * battery and the eclipse of both records match again and no longer show that
 * drift. Every other record, the scenario and the tolerance table are as they
 * were.
 *
 * The propellant the FAA prints for Falcon 9 and its kick of 3.2° (2026-12-30, docs/VALIDATION.md §10) moved the same two flights, which were built
 * again the same way (Δv left 2193.62 to 2185.76 m/s and the period 95.208 to 95.205 min; 11.367 to 16.130 m/s and 91.486 to 91.176 min). Every verdict stays; all else is as it was.
 *
 * Both of the last two are in this file since the satellite designer took in Falcon 9's propellant (2027-01-01): the two Falcon 9 flights and the
 * two class-power records were built again together on the joined code and came out as each side had them, bit for bit, so only the file's checksum is new.
 *
 * Whether `Math.*` agrees bit for bit between Node 22 and Playwright's
 * Chromium is not established by anything else in the repository; the
 * journey is where it is measured, and its log prints the largest difference
 * of each measure.
 */
import { describe, expect, it } from 'vitest';
import scenarioText from './fixtures/recheck/scenario.orbitlab-lesson.json?raw';
import resultsText from './fixtures/recheck/results.orbitlab-results.json?raw';
import expectedText from './fixtures/recheck/expected.json?raw';
import journeyText from './browser/journeys/recheck.mjs?raw';
import { DESIGN_ENGINE_TOLERANCE, ENGINE_TOLERANCE, EVENT_TIME_TOLERANCE, HOOK_TOLERANCE, type CriterionCheck, type ResultsCheck } from '../src/lessons/recheck';
import { DESIGN_MEASURES } from '../src/lessons/design-lesson';
import { parseLessonFile } from '../src/lessons/lesson-file';
import { verifyResults, emptyProgress, type ResultsFile } from '../src/lessons/progress';
import { createLessonTools, type LessonToolsHost } from '../src/lessons/mcp-tools';
import { allLessons } from '../src/lessons/catalog';
import { CHECKER_APP, DESIGN_DATE, RESULTS_NAME, designLessons, scenarioLessons } from './recheck-fixture-build';

// TOLERANCE BEGIN — the table above, as data; the journey carries the same text
const TOLERANCE = {
  "orbit.perigee": 0.01, "orbit.apogee": 0.01, "orbit.semiMajorAxis": 0.01, "orbit.perigeeMiss": 0.01,
  "orbit.inclination": 1e-4, "orbit.raanError": 1e-4,
  "orbit.period": 1e-3, "orbit.speed": 1e-5, "orbit.eccentricity": 2e-6,
  "maxQ": 1e-4, "maxQTime": 0.01, "maxG": 1e-5,
  "dvLeft": 0.01, "loss.gravity": 0.01, "loss.drag": 0.01, "loss.steering": 0.01, "burnDv": 0.01, "burnDv.raise": 0.01,
  "payload": 0,
  "insertionTime": 0.01, "abort.time": 0.01, "abort.maxG": 1e-4,
  "nav.positionError": 1e-3, "loop.pmAtMaxQ": 1e-4, "loop.gmAtMaxQ": 1e-4, "loop.wcAtMaxQ": 1e-5, "step.overshoot": 1e-3,
  "dock.hours": 3e-6,
  "event": 0.01, "hook.crewSafe": 1e-4, "hook.stableOrbit": 0.01, "hook.dispersedRun": 0,
  "flownTo": 0.01
};
// TOLERANCE END

// DESIGN TOLERANCE BEGIN — the design table above, as data; the journey carries the same text
const DESIGN_TOLERANCE = {
  "kinds": {
    "closed": { "rel": 1e-9, "abs": 1e-12 }, "drag": { "rel": 1e-4, "abs": 1e-12 }, "eclipse": { "abs": 2e-4 }, "revisit": { "abs": 1e-7 },
    "contact": { "rel": 1e-6, "abs": 1e-12 }, "lifetime": { "rel": 1e-3 }, "flag": { "abs": 0 }
  },
  "measures": {
    "sat.mass": "closed", "sat.eclipseMax": "eclipse", "sat.powerMargin": "closed", "sat.batteryDod": "closed", "sat.dvMargin": "drag",
    "sat.linkMargin": "closed", "sat.dataPerDay": "contact", "sat.gsd": "closed", "sat.swath": "closed", "sat.revisitMax": "revisit",
    "sat.lifetime": "lifetime", "sat.wheelMargin": "closed", "sat.disposal25y": "flag", "sat.torquerDipole": "closed"
  }
};
// DESIGN TOLERANCE END

const scenario = JSON.parse(scenarioText) as unknown;
const results = JSON.parse(resultsText) as ResultsFile;
const expected = JSON.parse(expectedText) as ResultsCheck;
const T = TOLERANCE as Record<string, number>;

const D = DESIGN_TOLERANCE as { kinds: Record<string, { rel?: number; abs?: number }>; measures: Record<string, string> };

/**
 * The tolerance a criterion's re-checked value is held to, from the tables
 * (a design measure's from its kind, relative to the larger of the two
 * values `a`, `b`); null for a state alone.
 */
function tolOf(c: CriterionCheck, a?: number | null, b?: number | null): number | null {
  if (c.measure && c.measure in D.measures) {
    const k = D.kinds[D.measures[c.measure]];
    return Math.max(k.abs ?? 0, (k.rel ?? 0) * Math.max(Math.abs(a ?? 0), Math.abs(b ?? 0)));
  }
  if (c.measure) return T[c.measure];
  if (c.kind === 'event') return T.event;
  if (c.kind === 'hook' && c.hook) return T[`hook.${c.hook}`] ?? 0;
  return null;
}

const near = (a: number | null | undefined, b: number | null | undefined, tol: number): boolean =>
  (a ?? null) === null ? (b ?? null) === null : (b ?? null) !== null && Math.abs(a! - b!) <= tol;

/**
 * Every way `actual` misses `expected` under the acceptance above. The
 * journey has the same function (compare the two when changing either).
 */
function misses(actual: ResultsCheck, want: ResultsCheck): string[] {
  const out: string[] = [];
  if (actual.records.length !== want.records.length) return [`${actual.records.length} records, expected ${want.records.length}`];
  want.records.forEach((w, i) => {
    const a = actual.records[i];
    const at = `${w.lessonId}/${w.which.join('+')}`;
    if (a.lessonId !== w.lessonId || a.which.join() !== w.which.join()) { out.push(`${at}: record ${i} is ${a.lessonId}/${a.which.join('+')}`); return; }
    const border = w.status === 'borderline';
    if (!border && a.status !== w.status) out.push(`${at}: status ${a.status}, expected ${w.status}`);
    if (!border && a.recheckedVerdict !== w.recheckedVerdict) out.push(`${at}: verdict ${a.recheckedVerdict}, expected ${w.recheckedVerdict}`);
    if (!near(a.flownTo, w.flownTo, T.flownTo)) out.push(`${at}: flown to ${a.flownTo}, expected ${w.flownTo}`);
    w.criteria.forEach((wc, j) => {
      const ac = a.criteria[j];
      if (!ac || ac.id !== wc.id) { out.push(`${at}.${wc.id}: missing`); return; }
      if (wc.status !== 'borderline' && ac.status !== wc.status) out.push(`${at}.${wc.id}: ${ac.status}, expected ${wc.status}`);
      for (const side of ['value', 'expected'] as const) {
        const a = ac.rechecked?.[side], w = wc.rechecked?.[side];
        const tol = tolOf(wc, a, w);
        if (tol === null) return;
        if (!near(a, w, tol)) out.push(`${at}.${wc.id}: ${side} ${a}, expected ${w} ± ${tol}`);
      }
    });
  });
  return out;
}

/** A page with nothing open: the lesson tools' host as the check needs it. */
const host = (): LessonToolsHost => ({
  catalogue: () => allLessons(), progress: () => emptyProgress(), startLesson: () => ({ ok: false, reason: 'no' }),
  activeLesson: () => null, assessmentResult: () => null,
});

describe('the re-check fixtures (T02)', () => {
  it('are what they say: a scenario that reads, a results file whose checksum holds, six records', async () => {
    const parsed = parseLessonFile(scenario, new Set());
    expect(parsed.issues).toEqual([]);
    expect(parsed.lessons.map((l) => l.id)).toEqual(['class-leo', 'class-abort', 'class-power', 'class-theos']);
    // the flights written by the authoring page's own writer from the build-time definition; the designs read by the reader
    expect(parsed.lessons).toEqual([...scenarioLessons(), ...designLessons()]);
    // a file with a design lesson is version 3 (T01)
    expect((scenario as { version: number }).version).toBe(3);
    expect(await verifyResults(results)).toBe(true);
    expect(expected.app).toBe(CHECKER_APP);
    expect(expected.files).toEqual([{ index: 0, name: RESULTS_NAME, readable: true, student: 'Student A (fixture)', exportedAt: '2026-10-06T08:00:00.000Z', checksum: true }]);
    expect(expected.records.map((r) => [r.lessonId, r.which.join('+'), r.kind, r.status, r.recordedVerdict, r.recheckedVerdict, r.missing.length, r.sameBuild])).toEqual([
      ['class-leo', 'passed', 'flight', 'borderline', 'pass', 'pass', 0, false],
      ['class-leo', 'last', 'flight', 'match', 'fail', 'fail', 0, false],
      ['class-abort', 'passed+last', 'flight', 'match', 'pass', 'pass', 0, false],
      ['class-power', 'passed', 'design', 'borderline', 'pass', 'pass', 0, false],
      ['class-power', 'last', 'design', 'match', 'fail', 'fail', 0, false],
      ['class-theos', 'passed+last', 'design', 'differs', 'pass', 'pass', 0, false],
    ]);
    // the borderline is the typed period, 0.0004 min inside its band's edge; the abort was journaled
    expect(expected.records[0].criteria.find((c) => c.id === 'c3')).toMatchObject({ status: 'borderline' });
    expect(results.progress.lessons['class-abort'].last!.actions).toHaveLength(1);
    // the design's: the power margin, 2e-9 % over its 10 % bound, is within the engines' tolerance of it; each design record
    // worked out at its own date and level
    expect(expected.records[3].criteria.find((c) => c.id === 'margin')).toMatchObject({ status: 'borderline', recorded: { state: 'pass' }, rechecked: { state: 'pass' } });
    for (const r of expected.records.slice(3)) expect([r.designDate, r.level, r.flownTo]).toEqual([DESIGN_DATE, 'moderate', null]);
    // the lifetime was flown, and came down within the 25 years: the imager's record has every measure of its lesson
    expect(Object.keys(results.progress.lessons['class-theos'].last!.figures!)).toEqual(expect.arrayContaining(['sat.lifetime', 'sat.disposal25y', 'sat.dataPerDay']));
  });

  it('carries one engine tolerance table: this header\'s, the journey\'s and the checker\'s', () => {
    const journey = /TOLERANCE BEGIN[^\n]*\n\s*const TOLERANCE = (\{[\s\S]*?\});\s*\n\s*\/\/ TOLERANCE END/.exec(journeyText);
    expect(journey).not.toBeNull();
    expect(JSON.parse(journey![1])).toEqual(TOLERANCE);
    for (const [m, tol] of Object.entries(ENGINE_TOLERANCE)) expect(T[m], m).toBe(tol);
    expect(T.event).toBe(EVENT_TIME_TOLERANCE);
    for (const [h, tol] of Object.entries(HOOK_TOLERANCE)) expect(T[`hook.${h}`], h).toBe(tol);
    const journeyDesign = /DESIGN TOLERANCE BEGIN[^\n]*\n\s*const DESIGN_TOLERANCE = (\{[\s\S]*?\});\s*\n\s*\/\/ DESIGN TOLERANCE END/.exec(journeyText);
    expect(journeyDesign).not.toBeNull();
    expect(JSON.parse(journeyDesign![1])).toEqual(DESIGN_TOLERANCE);
    expect(D.kinds).toEqual(DESIGN_ENGINE_TOLERANCE);
    expect(D.measures).toEqual(Object.fromEntries(Object.entries(DESIGN_MEASURES).map(([m, d]) => [m, d.kind])));
  });

  it('checks the same in Node through the check_results lesson tool, within the table and bit for bit', async () => {
    const tool = createLessonTools(host()).find((x) => x.name === 'check_results')!;
    expect(tool.annotations.readOnlyHint).toBe(true);
    const out = JSON.parse(JSON.stringify(await tool.execute({ results: [results], lessons: scenario, names: [RESULTS_NAME] }))) as ResultsCheck & { counts: Record<string, number>; lessonFileIssues: string[] };
    // Preserve all three discrepancies on the untouched class-theos record.
    expect(out.records[5].criteria.filter((c) => c.status === 'differs').map((c) => c.id)).toEqual(['life', 'data', 'dv']);
    expect(out.records.every((r) => r.dataDiffers === false)).toBe(true);
    expect(out.counts).toEqual({ match: 3, borderline: 2, differs: 1, cannotRefly: 0 });
    expect(out.lessonFileIssues).toEqual([]);
    expect(misses(out, expected)).toEqual([]);
    // Node against the Node that wrote the fixture: nothing may move at all
    const { app: _a, counts: _c, lessonFileIssues: _i, ...rest } = out;
    const { app: _b, ...want } = expected;
    expect({ ...rest, records: rest.records.map((r) => ({ ...r, sameBuild: false })) }).toEqual(want);
  }, 120_000);

  it('says what it cannot do without the instructor\'s lesson file, and refuses what is not a file', async () => {
    const tool = createLessonTools(host()).find((x) => x.name === 'check_results')!;
    const out = await tool.execute({ results: [results] }) as ResultsCheck;
    expect(out.records.map((r) => [r.kind, r.status, r.reason])).toEqual([
      ...Array(3).fill(['flight', 'cannotRefly', 'noLesson']), ...Array(3).fill(['design', 'cannotRefly', 'noLesson']),
    ]);
    await expect(Promise.resolve().then(() => tool.execute({ results: [] }))).rejects.toThrow(/results/);
    await expect(Promise.resolve().then(() => tool.execute({ results: [results], lessons: { format: 'nope' } }))).rejects.toThrow(/lesson files/);
    // a lesson file the page opened earlier stands in for the one not given
    const withCustom = { ...host(), catalogue: () => allLessons([...scenarioLessons(), ...designLessons()]) };
    const again = await createLessonTools(withCustom).find((x) => x.name === 'check_results')!.execute({ results: [results] }) as ResultsCheck;
    expect(again.records.map((r) => r.status)).toEqual(['borderline', 'match', 'match', 'borderline', 'match', 'differs']);
  }, 120_000);
});
