/**
 * The estimated uncertainty of an element set's satellite (roadmap R04),
 * held to the studies it is taken from: Flohrer, Krag and Klinkrad (AMOS
 * 2008), Tables 1 and 2, at the epoch. The growth with age is the program's own
 * (S20 Phase 5); tests/set-scatter.test.ts holds it to Python.
 */
import { describe, expect, it } from 'vitest';
import json from './fixtures/gp/iss.json?raw';
import { alongPerDay, DRAG_SHARE, EPOCH_NAVIGATION, GROWTH, dragDisplacement, epochSigma, growthAt, uncertaintyAt } from '../src/orbit/uncertainty';
import { readElementFile } from '../src/orbit/omm';
import { skyFacts, skyObjects } from '../src/orbit/real-sky';
import { DEG } from '../src/physics/constants';

const km = 1e3;

describe('the error at the epoch: Flohrer et al. (2008)', () => {
  it('reads Table 2 by eccentricity, perigee and inclination', () => {
    // the ISS: circular, below 800 km, 51.6°
    expect(epochSigma(416 * km, 426 * km, 0.0007, 51.6 * DEG)).toEqual({ sigma: { radial: 107, along: 308, cross: 169 }, from: { table: 2, shape: 'circular', band: 'low', inclination: 1 } });
    // THEOS-2, sun-synchronous at 620 km
    expect(epochSigma(620 * km, 622 * km, 0.0001, 97.9 * DEG).sigma).toEqual({ radial: 115, along: 517, cross: 137 });
    // a GPS satellite
    expect(epochSigma(19870 * km, 20495 * km, 0.012, 54.8 * DEG).sigma).toEqual({ radial: 71, along: 228, cross: 95 });
    // Thaicom 8, geostationary
    expect(epochSigma(35780 * km, 35792 * km, 0.0002, 0.02 * DEG).sigma).toEqual({ radial: 357, along: 432, cross: 83 });
    // Molniya, and a transfer orbit to GEO
    expect(epochSigma(600 * km, 39750 * km, 0.72, 63.4 * DEG).sigma).toEqual({ radial: 494, along: 814, cross: 1337 });
    expect(epochSigma(250 * km, 35786 * km, 0.73, 28 * DEG).sigma).toEqual({ radial: 2252, along: 4270, cross: 1421 });
  });

  it('falls back on Table 1\'s regime where Table 2 has no entry', () => {
    // circular, above 25 000 km, 45°: MEO by Flohrer's regimes
    expect(epochSigma(30000 * km, 30100 * km, 0.001, 45 * DEG)).toEqual({ sigma: { radial: 73, along: 131, cross: 54 }, from: { table: 1, regime: 'MEO' } });
    // circular, geostationary height, 70°: GEO's
    expect(epochSigma(35780 * km, 35792 * km, 0.0002, 70 * DEG).from).toEqual({ table: 1, regime: 'GEO' });
  });
});

describe('the growth with age (S20 Phase 5, docs/development/reports/S20-P5-uncertainty.md)', () => {
  const [iss] = skyObjects(readElementFile(json).sets, 'stations');
  const epoch = iss.el.jdEpoch + iss.el.jdEpochFrac;

  it('adds, as squares, the usual growth of a low orbit in all three directions, either side of the epoch', () => {
    expect(GROWTH.low).toEqual({ radial: 38, along: 120, cross: 38 });
    // without drag, which adds to it (below)
    const [calm] = skyObjects([{ ...iss.el, bstar: 0 }], 'stations');
    const u0 = uncertaintyAt(calm, epoch), u2 = uncertaintyAt(calm, epoch + 2), ub = uncertaintyAt(calm, epoch - 2);
    expect(u0.sigma.radial).toBeCloseTo(107, 3);
    expect(u0.sigma.along).toBeCloseTo(308, 3);
    expect(u0.sigma.cross).toBeCloseTo(169, 3);
    expect(u0.total).toBeCloseTo(Math.hypot(107, 308, 169), 3);
    expect(u2.sigma.radial).toBeCloseTo(Math.hypot(107, 2 * 38), 2);
    expect(u2.sigma.along).toBeCloseTo(Math.hypot(308, 2 * 120), 2);
    expect(u2.sigma.cross).toBeCloseTo(Math.hypot(169, 2 * 38), 2);
    expect(ub.sigma.radial).toBeCloseTo(u2.sigma.radial, 3);
    expect(u2.age).toBeCloseTo(2, 9);
  });

  it('adds 0.23 of what the set\'s own drag carries it along the track', () => {
    // to first order, half the rate of the mean motion's rise times the time squared, as an arc
    const days = 2, a = 6378.135e3 + (skyFacts(iss).perigeeAlt + skyFacts(iss).apogeeAlt) / 2;
    const arc = iss.sat.t2cof * iss.sat.no_unkozai * (days * 1440) ** 2 * a;
    expect(dragDisplacement(iss, days) / arc).toBeCloseTo(1, 1);
    expect(DRAG_SHARE).toBe(0.23);
    expect(growthAt(iss, days)!.along).toBeCloseTo(Math.hypot(days * 120, 0.23 * dragDisplacement(iss, days)), 6);
    expect(uncertaintyAt(iss, epoch + days).sigma.along).toBeCloseTo(Math.hypot(308, growthAt(iss, days)!.along), 2);
  });

  it('starts navigation satellites from what precise orbits showed of them', () => {
    const gps = skyObjects([{ ...iss.el, satnum: 40294, noKozai: 2.0056 * 2 * Math.PI / 1440, ecco: 0.005, inclo: 55 * DEG, bstar: 0 }], 'gnss')[0];
    const u = uncertaintyAt(gps, epoch);
    expect(u.from).toBe('navigation');
    expect(u.sigma).toEqual(EPOCH_NAVIGATION);
    expect(uncertaintyAt(gps, epoch + 1).sigma.along).toBeCloseTo(Math.hypot(1707, 276), 3);
  });

  it('leaves 1.5 km a day, along the track alone, where no growth was measured: a geostationary and an eccentric orbit', () => {
    const geo = { ...iss.el, satnum: 41552, noKozai: 1.00272 * 2 * Math.PI / 1440, ecco: 0.0002, inclo: 0.02 * DEG, bstar: 0 };
    const molniya = { ...iss.el, satnum: 40296, noKozai: 2.006 * 2 * Math.PI / 1440, ecco: 0.74, inclo: 63.4 * DEG };
    for (const [el, at] of [[geo, { radial: 357, along: 432, cross: 83 }], [molniya, { radial: 494, along: 814, cross: 1337 }]] as const) {
      const [o] = skyObjects([el], 'imported');
      expect(growthAt(o, 3)).toBeNull();
      const u = uncertaintyAt({ ...o, scatter: [3, 3, 3] }, epoch + 3);
      expect(u.sigma).toEqual({ ...at, along: expect.closeTo(at.along + 3 * 1500, 2) });
      expect(u.growth).toBe('elsewhere');
      expect(alongPerDay({ ...o, scatter: [3, 3, 3] })).toBe(1500);
    }
    expect(uncertaintyAt(iss, epoch + 3).growth).toBe('usual');
  });

  it('gives a tool that takes one growth a day the first day\'s, with the object\'s own factor', () => {
    expect(alongPerDay(iss)).toBe(growthAt(iss, 1)!.along);
    const own = { ...iss, scatter: [1, 2, 1] as const }, at = (d: number) => uncertaintyAt(own, epoch + d).sigma.along;
    expect(alongPerDay(own)).toBe(2 * growthAt(iss, 1)!.along);
    expect(Math.hypot(at(0), alongPerDay(own)) / at(1)).toBeCloseTo(1, 6);
  });

  it('puts an object that comes down as wrong in height as its drag along the track says', () => {
    // 260 km up: its height is lost at a rate that is 4/3 of the arc over the angle flown
    const [low] = skyObjects([{ ...iss.el, noKozai: 16.05 * 2 * Math.PI / 1440, bstar: 1e-3 }], 'imported');
    for (const d of [1, 3, 7]) {
      const drag = 0.23 * dragDisplacement(low, d), angle = low.sat.no_unkozai * d * 1440;
      expect(growthAt(low, d)!.radial).toBeCloseTo(Math.hypot(38 * d, 4 * drag / (3 * angle)), 6);
      expect(growthAt(low, d)!.radial).toBeGreaterThan(2 * 38 * d);
    }
    expect(growthAt(iss, 0)!.radial).toBe(0);
  });

  it('never says more than not knowing where on its orbit it is', () => {
    const a = 6378.135e3 + (skyFacts(iss).perigeeAlt + skyFacts(iss).apogeeAlt) / 2;
    expect(uncertaintyAt(iss, epoch + 300).sigma.along).toBeCloseTo(Math.PI * a / Math.sqrt(3), 0);
    // nor, in height, more than its own height: an old set of an object coming down
    const [low] = skyObjects([{ ...iss.el, noKozai: 16.05 * 2 * Math.PI / 1440, bstar: 1e-3 }], 'imported'), up = skyFacts(low).perigeeAlt;
    expect(growthAt(low, 60)!.radial).toBeGreaterThan(up);
    expect(uncertaintyAt(low, epoch + 60).sigma.radial).toBe(up);
    expect(uncertaintyAt(low, epoch + 1).sigma.radial).toBeLessThan(up / 100);
  });

  it('says it as time along the track', () => {
    const u = uncertaintyAt(iss, epoch + 1);
    expect(u.timing).toBeCloseTo(u.sigma.along / 7660, 2);
  });
});
