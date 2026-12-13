import { expect, it } from 'vitest';
import { flightMath, mathCache, withFlightMath } from '../src/astro/base/flight-math';
import { recheckMath } from '../src/numerics/recheck-math';
import { BUILTIN_LESSONS } from '../src/lessons/catalog';
import { reflyRecord } from '../src/lessons/recheck';
import { windComponents } from '../src/physics/measured-wind';

it('isolates cached arithmetic and restores the host after nested and failed rechecks', () => {
  const ordinary = Math;
  const originalSin = Math.sin;
  const get = mathCache(() => new Map<string, number>());
  const outside = get();
  outside.set('value', 1);
  expect(flightMath).toBe(ordinary);
  expect(() => withFlightMath(recheckMath, () => {
    expect(flightMath).toBe(recheckMath);
    expect(globalThis.Math.sin).toBe(originalSin);
    expect(get().size).toBe(0);
    get().set('value', 2);
    withFlightMath(ordinary, () => expect(get()).toBe(outside));
    expect(get().get('value')).toBe(2);
    throw new Error('test failure');
  })).toThrow('test failure');
  expect(flightMath).toBe(ordinary);
  expect(get().get('value')).toBe(1);
  withFlightMath(recheckMath, () => expect(get().get('value')).toBe(2));
});

it('uses the scoped binding in imported calculations without patching Math', () => {
  const wind = { speed: 5, from: 30 };
  const outside = windComponents(wind);
  const local = Object.assign(Object.create(Math), { sin: () => 0.25 });
  expect(withFlightMath(local, () => windComponents(wind).east)).toBe(-1.25);
  expect(windComponents(wind)).toEqual(outside);
});

it('selects the portable functions for the whole replay even inside another scope', () => {
  const lesson = BUILTIN_LESSONS.find(l => l.id === 'orbit-first')!;
  const outside: Math = Object.assign(Object.create(Math), {
    sin() { throw new Error('the recheck used the surrounding arithmetic'); },
  });
  withFlightMath(outside, () => {
    const result = reflyRecord(lesson, {
      at: '2026-12-13T00:00:00Z', mission: lesson.mission, verdict: 'open',
      t: 0, criteria: [], answers: {}, hintsShown: 0,
    });
    if ('reason' in result) throw new Error(result.reason);
    expect(result.steps).toBeGreaterThan(0);
    expect(flightMath).toBe(outside);
  });
  expect(flightMath).toBe(Math);
});
