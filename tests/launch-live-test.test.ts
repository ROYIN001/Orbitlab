/**
 * What the test of the published site found on the Launch page (docs/development/reports/3B-OE-live-test.md): Next
 * window found the window the launch was already in, every other window listed for a Sun-synchronous orbit was on
 * the plane of the day before, and a Sun-synchronous target too high for one to exist was planned at 180° without a
 * word of why. And what their review found: the Build page asks for its launch time the same way, and the satellite
 * designer handed Launch a Sun-synchronous target where it says it flies the inclination typed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { firstWindow, windowsAfter, windowsFrom } from '../src/config/launch-windows';
import { missionVerdict, SetupPanel } from '../src/ui/panel';
import { assessMission, sunSyncCeiling } from '../src/config/verdict-core';
import { reviewLaunchTime } from '../src/design/review-model';
import { designTargetOrbit } from '../src/design/satellite-launch';
import { designFigures, designFromTemplate, satelliteChecks, ssoInclinationDeg, withSso, withValue } from '../src/design/satellite-model';
import { ORBIT_PRESETS, orbitById } from '../src/data/orbits';
import { SITES, siteById, type SiteExtra } from '../src/data/sites';
import { satelliteById } from '../src/data/satellites';
import { vehicleById } from '../src/data/vehicles';
import { launchWindows, planMission, resolveTarget } from '../src/physics/mission';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { DEG, MU_EARTH, RAD, R_EARTH } from '../src/physics/constants';
import { wrapPi } from '../src/physics/orbital';
import { setLang, t, type Lang } from '../src/i18n';
import type { OrbitSpec } from '../src/types';

const FROM = Date.UTC(2026, 8, 15), DECEMBER = Date.UTC(2026, 11, 23);
const DAY = 86_400e3;
const PLANES = ORBIT_PRESETS.filter((o) => o.raanMode !== 'free');

/** How far the plane reached from the site at `time` is from the target's, degrees. */
const planeError = (orbit: OrbitSpec, site: SiteExtra, time: Date): number => {
  const spec = vehicleById('falcon9');
  const plan = planMission({
    vehicleId: spec.id, satelliteId: 'cubesats', siteId: site.id, orbit, launchTime: time, guidance: guidanceForVehicle(spec),
    guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 500,
  }, site, spec);
  return Math.abs(wrapPi(plan.raanExpected - plan.target.raan!)) * RAD;
};

describe('the launch windows of the setup panel', () => {
  it('has orbits with a window to test, the station\'s and a Sun-synchronous one', () => {
    expect(PLANES.map((o) => o.raanMode)).toEqual(expect.arrayContaining(['iss', 'ltan']));
  });

  it.each(PLANES)('Next window moves on a day at every press, each window on its plane: $id', (orbit) => {
    // in September and at the end of December, when the Sun moves the least and the most in a day
    for (const site of SITES) for (const [k, from] of [FROM, FROM + 1.1 * DAY, DECEMBER, DECEMBER + 1.1 * DAY].entries()) {
      let at = windowsFrom(orbit, site, new Date(from), 1)[0].time;
      for (let press = 0; press < 5; press++) {
        const next = windowsAfter(orbit, site, at, 3);
        const where = `${site.id} ${k} ${press}`;
        expect(next, where).toHaveLength(3);
        for (const [j, w] of next.entries()) {
          const gap = (w.time.getTime() - (j ? next[j - 1].time : at).getTime()) / DAY;
          expect(gap, where).toBeGreaterThan(0.98);
          expect(gap, where).toBeLessThan(1.001);
          expect(planeError(orbit, site, w.time), where).toBeLessThan(0.01);
        }
        at = next[0].time;
      }
    }
  }, 30_000);

  it.each(PLANES)('a time written to the minute, as the field and the rows are, is in the window of that minute: $id', (orbit) => {
    for (const site of SITES) for (let k = 0; k < 4; k++) {
      const [w, next] = windowsFrom(orbit, site, new Date(DECEMBER + k * DAY), 2).map((x) => x.time.getTime());
      const typed = new Date(Math.floor(w / 60e3) * 60e3);
      expect(Math.abs(windowsAfter(orbit, site, typed, 1)[0].time.getTime() - next), `${site.id} ${k}`).toBeLessThan(1e3);
      expect(Math.abs(windowsFrom(orbit, site, typed, 1)[0].time.getTime() - w), `${site.id} ${k}`).toBeLessThan(1e3);
    }
  }, 30_000);

  it.each(PLANES)('from any time of the day the first window is on its plane, and the window a time is in is its window: $id', (orbit) => {
    for (const site of SITES) {
      const w = windowsFrom(orbit, site, new Date(FROM), 1)[0].time.getTime();
      const day = windowsAfter(orbit, site, new Date(w), 1)[0].time.getTime() - w;
      // at it, to the second as a link or a file may keep it, just before it and long before
      for (const s of [0, w % 1e3 / 1e3, 30, 60, 90, 300, 3600, 20 * 3600]) {
        expect(Math.abs(windowsFrom(orbit, site, new Date(w - s * 1e3), 1)[0].time.getTime() - w), `${site.id} -${s} s`).toBeLessThan(1e3);
      }
      // past it, the next day's: within the four minutes a Sun-synchronous window moves in a day, and after them
      for (const s of [10, 60, 120, 200, 300, 900, 3600]) {
        const next = windowsFrom(orbit, site, new Date(w + s * 1e3), 1)[0].time;
        expect(Math.abs(next.getTime() - w - day), `${site.id} +${s} s`).toBeLessThan(1e3);
      }
    }
  }, 30_000);

  it('gives none where any time will do', () => {
    expect(windowsFrom(orbitById('leo'), siteById('cape'), new Date(FROM), 1)).toEqual([]);
    expect(windowsAfter(orbitById('leo'), siteById('cape'), new Date(FROM), 3)).toEqual([]);
  });

  it.each(PLANES)('ends for a launch time that is no date: $id', (orbit) => {
    expect(windowsFrom(orbit, siteById('cape'), new Date(NaN), 3)).toEqual([]);
  });
});

describe('the first window after a time, as the Build page asks for it', () => {
  it.each(PLANES)('is on its plane from in and just after a window, and is `launchWindows`\' own anywhere else: $id', (orbit) => {
    for (const site of SITES) for (const from of [FROM, DECEMBER]) {
      const w = windowsFrom(orbit, site, new Date(from), 1)[0].time.getTime();
      const day = windowsAfter(orbit, site, new Date(w), 1)[0].time.getTime();
      for (const s of [-60, -30, 0, 30, 100, 200, 300]) {
        const t = reviewLaunchTime(orbit, site.id, new Date(w + s * 1e3));
        expect(planeError(orbit, site, t), `${site.id} ${s} s`).toBeLessThan(0.01);
        // a minute and more before the window it is that window, from half a minute before it the next day's
        expect(Math.min(Math.abs(t.getTime() - day), s === -60 ? Math.abs(t.getTime() - w) : Infinity), `${site.id} ${s} s`).toBeLessThan(1e3);
      }
      // no window that has gone: each quarter of a second of the four minutes after one
      for (let ms = 150e3; ms < 210e3; ms += 250) {
        const t = reviewLaunchTime(orbit, site.id, new Date(w + ms)).getTime();
        expect(Math.abs(t - day), `${site.id} ${ms} ms`).toBeLessThan(1e3);
      }
      for (const h of [1, 5, 12, 20]) {
        const at = new Date(w + h * 3600e3);
        expect(firstWindow(orbit, site, at)!.time.getTime(), `${site.id} ${h} h`).toBe(launchWindows(orbit, site, at, 1)[0].time.getTime());
      }
    }
  }, 30_000);

  it('is not the window three and a half minutes gone', () => {
    const at = reviewLaunchTime(orbitById('sso'), 'vandenberg', new Date('2026-12-27T06:55:00Z'));
    expect(Math.abs(at.getTime() - Date.parse('2026-12-28T06:52:04.752Z'))).toBeLessThan(1e3);
  });
});

describe('a Sun-synchronous target too high for one to exist', () => {
  beforeEach(() => vi.stubGlobal('document', { documentElement: { lang: 'en' } }));
  afterEach(() => { setLang('en'); vi.unstubAllGlobals(); });

  const high = (perigee: number, apogee = perigee, over: Partial<OrbitSpec> = {}): OrbitSpec => ({ ...orbitById('sso'), perigee, apogee, ...over });
  const verdict = (orbit: OrbitSpec, extra: { payloadMass?: number; failureMode?: 'engineOut' } = {}) => {
    const spec = vehicleById('falcon9'), site = siteById('vandenberg'), satellite = satelliteById('cubesats'), launchTime = new Date(FROM);
    const payloadMass = extra.payloadMass ?? 500;
    const plan = planMission({
      vehicleId: spec.id, satelliteId: satellite.id, siteId: site.id, orbit, launchTime, guidance: guidanceForVehicle(spec),
      guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: payloadMass,
    }, site, spec);
    return missionVerdict({ spec, site, orbit, satellite, payloadMass, plan, failureMode: extra.failureMode ?? 'none', siteReassigned: false,
      inclinationDeg: resolveTarget(orbit, site, launchTime).inclination * RAD });
  };

  it('ends where J2 alone puts it, within 20 km', () => {
    // node rate at 180°: 1.5 n J2 (R/a)², set equal to one turn a tropical year
    const sun = 360 / 365.2422 * DEG / 86400;
    const a = (1.5 * Math.sqrt(MU_EARTH) * 1.08263e-3 * R_EARTH ** 2 / sun) ** (2 / 7);
    expect(Math.abs(sunSyncCeiling() - (a - R_EARTH))).toBeLessThan(20e3);
  });

  it('says so, with the height it ends at, in every language', () => {
    const texts = new Set<string>();
    for (const lang of ['en', 'ru', 'th'] as Lang[]) {
      setLang(lang);
      const v = verdict(high(8000e3));
      const n = (x: number) => x.toLocaleString(lang);
      expect([v.level, v.cause, v.offWindow]).toEqual(['fail', 'noSunSync', false]);
      expect(v.text).toBe(t('setup.verdict.noSunSync', { pe: n(8000), ap: n(8000), max: n(5980) }));
      expect(v.text).not.toMatch(/[{}]/);
      texts.add(v.text);
    }
    expect(texts.size).toBe(3);
  });

  it('says it before a mass or a site that could be changed, and after an armed failure', () => {
    expect(verdict(high(8000e3), { payloadMass: 50_000 }).cause).toBe('noSunSync');
    const v = verdict(high(8000e3), { failureMode: 'engineOut' });
    expect(v.cause).toBe('noSunSync');
    expect(v.text.startsWith(t('setup.verdict.failureArmed', { mode: t('setup.fail.engineOut') }))).toBe(true);
  });

  it('says it only there: at the ends of the range, for a long orbit, and not for an inclination given in degrees', () => {
    const top = sunSyncCeiling();
    expect(verdict(high(600e3)).cause).not.toBe('noSunSync');
    expect(verdict(high(top - 5e3)).cause).not.toBe('noSunSync');
    expect(verdict(high(top + 5e3)).cause).toBe('noSunSync');
    // the same mean height, long: the node turns faster by 1/(1 − e²)², and there is one
    expect(verdict(high(top + 5e3 - 3000e3, top + 5e3 + 3000e3)).cause).not.toBe('noSunSync');
    expect(verdict(high(8000e3, 8000e3, { inclination: 120 })).cause).not.toBe('noSunSync');
    expect(verdict(high(8000e3, 8000e3, { inclination: 180 })).cause).not.toBe('noSunSync');
  });
});

describe('a Sun-synchronous design too high for one to exist', () => {
  const design = (h: number, inclination: number) =>
    withValue(withValue(withValue(designFromTemplate('earthObs', 'x', 'x'), 'orbit.apogee', h), 'orbit.perigee', h), 'orbit.inclination', inclination);

  it('is handed to Launch at the inclination typed, as the designer\'s own check says', () => {
    const d = design(8000e3, 100);
    expect(d.orbit).toMatchObject({ sso: true, perigee: 8000e3, inclination: 100 });
    expect(satelliteChecks(d, designFigures(d, 2461300.5)).some((c) => c.key === 'build.sat.warn.noSso')).toBe(true);
    // with no plane to hit, as with the switch off: 0° has no node, and the local time would not last
    expect(designTargetOrbit(d)).toEqual(designTargetOrbit(withSso(d, false)));
    expect(designTargetOrbit(d)).toMatchObject({ orbitId: 'custom', orbit: { inclination: 100, perigee: 8000e3, raanMode: 'free' } });
  });

  it('and one that can be Sun-synchronous stays so', () => {
    expect(designTargetOrbit(design(5900e3, 100)).orbit.inclination).toBe('sso');
  });

  it('ends at the height the verdict gives, for round and long orbits', () => {
    for (const pe of [500e3, 2000e3, 5000e3, 5950e3, 6000e3, 7000e3]) for (const ap of [6000e3, 7000e3, 9000e3, 14000e3]) {
      if (ap < pe) continue;
      const none = ssoInclinationDeg(pe, ap) === null;
      const spec = vehicleById('falcon9'), site = siteById('vandenberg'), orbit: OrbitSpec = { ...orbitById('sso'), perigee: pe, apogee: ap };
      const satellite = satelliteById('cubesats');
      const plan = planMission({ vehicleId: spec.id, satelliteId: satellite.id, siteId: site.id, orbit, launchTime: new Date(FROM), guidance: guidanceForVehicle(spec),
        guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 500 }, site, spec);
      const v = assessMission({ spec, site, orbit, satellite, payloadMass: 500, plan, failureMode: 'none', siteReassigned: false, inclinationDeg: 98 });
      expect(v.cause === 'noSunSync', `${pe / 1e3} × ${ap / 1e3} km`).toBe(none);
    }
  });
});

describe('the panel\'s own way to a window', () => {
  it('keeps a launch that is in its window where it is, and moves one that is not', () => {
    const panel = Object.create(SetupPanel.prototype) as { state: unknown; nextWindow(): Date | null };
    for (const orbit of PLANES) {
      const site = siteById('baikonur'), w = windowsFrom(orbit, site, new Date(FROM), 1)[0].time;
      panel.state = { orbit, siteId: site.id, launchTime: w, guidanceOverrides: {} };
      expect(Math.abs(panel.nextWindow()!.getTime() - w.getTime()), orbit.id).toBeLessThan(1e3);
      panel.state = { orbit, siteId: site.id, launchTime: new Date(w.getTime() - 5 * 3600e3), guidanceOverrides: {} };
      expect(Math.abs(panel.nextWindow()!.getTime() - w.getTime()), orbit.id).toBeLessThan(5e3);
    }
  });
});
