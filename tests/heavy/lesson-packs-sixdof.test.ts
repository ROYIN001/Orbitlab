/**
 * The six-DOF lessons of the Russian 24.05.06 pack (roadmap T03; the T03
 * research's S1–S3), flown as solved and as set, from the committed pack file
 * public/lessons/packs/ru-24-05-06.orbitlab-lesson.json. Each is a
 * Soyuz-2.1a to the station's plane in the window, the accepted six-DOF
 * reference (docs/SIXDOF-ACCEPTANCE.md): crewed in S1 and S2, uncrewed in S3,
 * whose failed flight must end in the vehicle's loss to be graded (with a crew
 * the escape system lands them, and a lesson without that end event is never
 * graded: a finding, recorded in the pack's source). Run by hand with the
 * other heavy suites (`npm run test:heavy`); tests/lesson-packs.test.ts flies
 * the point-mass lessons.
 *
 * S2's bound (1 500 m to the third stage's cut-off) is set after a worked
 * flight, as the research asks: the error with the star tracker on, plus
 * 25 %, rounded up. First 1 000 m: 773 m, plus 25 %, is 966 m. Measured on
 * 2026-10-01 at d9d00c3 before the bound was written: 2 951 m with the
 * tactical unit alone, 388 m with a navigation-grade unit alone, 4 740 m with
 * a MEMS unit and the star tracker, 3.2 m with GNSS. With the IMU's turn-on
 * bias held for the flight (edc4fd6, PHYSICS §2h; measured on 2026-10-17)
 * the star tracker gives 1 184 m, plus 25 % 1 480 m, rounded up to 1 500 m;
 * 3 357 m as set, 360 m with a navigation-grade unit alone, 13 018 m with a
 * MEMS unit and the star tracker, 3.1 m with GNSS.
 *
 * W-L changed the launch window (docs/development/reports/W-L-rerecord.md).
 * The same star-tracker answer passes at the 8669c5ce window and exceeds the
 * unchanged peak limit at the d7f6feb0 window (1 408 m and 1 558 m). On the
 * ascent planned on the whole burn (2026-12-25, docs/PHYSICS.md §5) it passed at
 * both (1 327 m and 1 442 m). Since Soyuz's core flies Starsem's own pitch and
 * its insertion is 13 km lower (2026-12-25, docs/VALIDATION.md §3) it passes with
 * more room (1 173 m and 1 214 m); 3 371 m as set, 361 m with a navigation-grade
 * unit alone, 9 034 m with a MEMS unit and the star tracker, 3.1 m with GNSS. Both
 * flights are graded below.
 */
import { describe, expect, it } from 'vitest';
import { Simulation } from '../../src/physics/simulation';
import { lessonConfig } from '../../src/lessons/config';
import { flightEnded, gradeLesson, type LessonAnswers } from '../../src/lessons/grader';
import { MEASURES } from '../../src/lessons/measures';
import { packPath, readPackText } from '../../src/lessons/packs';
import { isFlightLesson, type Lesson } from '../../src/lessons/types';
import type { MissionState } from '../../src/config/mission-file';
import packText from '../../public/lessons/packs/ru-24-05-06.orbitlab-lesson.json?raw';

const PACK = readPackText(packText, packPath('ru-24-05-06'))!;
const lesson = (id: string): Lesson => {
  const l = PACK.lessons.find((x) => x.id === id);
  if (!l || !isFlightLesson(l)) throw new Error(`no flight lesson ${id}`);
  return l;
};

function fly(l: Lesson, edit?: (s: MissionState) => void): Simulation {
  const sim = new Simulation(lessonConfig(l.mission, edit), { headless: true });
  let guard = 0;
  while (!flightEnded(l, sim) && !sim.done && sim.state.t < 8000 && guard++ < 20_000_000) sim.step(sim.suggestedDt());
  return sim;
}
const why = (l: Lesson, sim: Simulation, answers: LessonAnswers = {}) =>
  `${JSON.stringify(gradeLesson(l, sim, answers))}${sim.events.map((e) => `\n${e.t.toFixed(1)} ${e.key}`).join('')}`;
const navigation = (nav: object) => (s: MissionState) => { s.dynamics = { ...s.dynamics!, navigation: { ...s.dynamics!.navigation, ...nav } }; };

describe('pack ru-24-05-06, the six-DOF lessons', () => {
  it('S1 margins at max-Q: the crossover and phase margin read off the inspector pass, the gain margin holds 6 dB; a misread phase margin fails', { timeout: 900_000 }, () => {
    const l = lesson('ru-soyuz-margins');
    const sim = fly(l);
    // read off the Bode plot to the inspector's precision
    const read = { wc: Math.round(MEASURES['loop.wcAtMaxQ'].read(sim)! * 100) / 100, pm: Math.round(MEASURES['loop.pmAtMaxQ'].read(sim)!) };
    expect(gradeLesson(l, sim, read).verdict, why(l, sim, read)).toBe('pass');
    expect(MEASURES['loop.gmAtMaxQ'].read(sim)!).toBeGreaterThan(6);
    // the phase itself read at the crossover, not 180° plus it
    expect(gradeLesson(l, sim, { ...read, pm: read.pm - 180 }).verdict).toBe('fail');
    expect(gradeLesson(l, sim, { ...read, wc: read.wc * 1.5 }).verdict).toBe('fail');
  });

  it('S2 inertial navigation without GNSS holds 1 500 m with the star tracker, in the signed pack and at the previous pack time', { timeout: 1_800_000 }, () => {
    const l = lesson('ru-bins-astro');
    expect(l.mission.mission).toMatchObject({ launchTime: '2026-09-15T23:56:19.797Z', dynamics: { seed: 20260919 } });
    expect(l.criteria.find((c) => c.id === 'error')).toMatchObject({ measure: 'nav.positionError', max: 1500 });
    const asSet = fly(l);
    expect(gradeLesson(l, asSet).verdict, why(l, asSet)).toBe('fail');
    expect(MEASURES['nav.positionError'].read(asSet)!).toBeGreaterThan(1500);
    const star = fly(l, navigation({ starTracker: true }));
    const grade = gradeLesson(l, star);
    expect(grade, why(l, star)).toMatchObject({
      final: true, verdict: 'pass', lockBroken: [],
      criteria: [
        { id: 'gnss', state: 'pass' },
        { id: 'error', state: 'pass' },
        { id: 'flying', state: 'pass' },
      ],
    });
    const peak = grade.criteria.find((c) => c.id === 'error')!.value;
    expect(peak).toBeLessThan(1500);
    expect(peak).toBeCloseTo(1214.0117068968143, 2);
    const navGrade = fly(l, navigation({ grade: 'navigation' }));
    expect(gradeLesson(l, navGrade).verdict, why(l, navGrade)).toBe('pass');
    const mems = fly(l, navigation({ grade: 'mems', starTracker: true }));
    expect(gradeLesson(l, mems).verdict, why(l, mems)).toBe('fail');
    // GNSS back on breaks the lesson's own rule, whatever the error
    const gnss = fly(l, navigation({ gnss: true }));
    expect(gradeLesson(l, gnss).criteria.find((c) => c.id === 'gnss')!.state).toBe('fail');

    // Launch time is locked. Recreate the 8669c5ce lesson document for both flight and grading.
    const earlier = structuredClone(l);
    earlier.mission.mission.launchTime = '2026-09-15T23:58:27.984Z';
    const priorStar = fly(earlier, navigation({ starTracker: true }));
    const priorGrade = gradeLesson(earlier, priorStar);
    expect(priorGrade.verdict, why(earlier, priorStar)).toBe('pass');
    expect(priorGrade.criteria.find((c) => c.id === 'error')!.value).toBeCloseTo(1172.9719805105606, 2);
  });

  it('S3 a stuck rate gyro: with the FDIR on unit 1 is isolated and the uncrewed Soyuz reaches orbit; as set the vehicle breaks up and the lesson fails', { timeout: 900_000 }, () => {
    const l = lesson('ru-fdir-dus');
    const on = fly(l, (s) => { s.dynamics!.controlFaults!.fdir = true; });
    const g = gradeLesson(l, on);
    expect(g.verdict, why(l, on)).toBe('pass');
    expect(g.lockBroken).toEqual([]);
    const off = fly(l);
    expect(off.state.status, why(l, off)).toBe('failed');
    const lost = gradeLesson(l, off);
    expect(lost.final).toBe(true);
    expect(lost.verdict).toBe('fail');
  });
});
