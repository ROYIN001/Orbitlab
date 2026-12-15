import { cubeAdapter } from '../src/ui/structure/models/cubesat';
import { describe, expect, it } from 'vitest';
import { EMPTY_ASSEMBLY, checkAssembly, install, remove, restart, specProblems, undo } from '../src/structure/assembly';
import { CUBE_ASSEMBLY, CUBE_ORDER, CUBE_REFERENCE, CUBE_RELATIONS, cubeFigures, cubePreview, type CubeSatDesign } from '../src/structure/cubesat';
import { checkReceipt, type HandoffReceipt } from '../src/structure/handoff';
import { relationProblems } from '../src/structure/model';
import { chargeAt } from '../src/structure/power-balance';
import { structureHandoff, type StructureAppHost } from '../src/structure-host/handoff';
import { handoffOrbit, heldFromHandoff, playgroundLifetimeCraft } from '../src/orbit/playground-model';
import type { OrbitHandoff } from '../src/orbit/handoff';

const reference = [
  ['small', 'radio', 1.69, 5, 8, 4.7592592592592595, 0],
  ['large', 'radio', 1.99, 5, 24, 20.75925925925926, 0],
  ['small', 'camera', 1.96, 16, 8, 0, 9.846666666666668],
  ['large', 'camera', 2.26, 16, 24, 5.059259259259259, 0],
] as const;

describe('CubeSat 3U, nine assemblies', () => {
  const spec = CUBE_ASSEMBLY;
  it('requires the right position, supports, electrical connections and orientation', () => {
    expect(specProblems(spec)).toEqual([]);
    expect(relationProblems(spec.units.map((u) => u.id), CUBE_RELATIONS, CUBE_ORDER, spec)).toEqual([]);
    const frame = install(spec, EMPTY_ASSEMBLY, 'frame', { slot: 'frame', orientation: 0 }).state;
    const mount = install(spec, frame, 'mounting-panel', { slot: 'mounting-panel', orientation: 0 }).state;
    const tryAt = (slot: string, orientation = 0) => install(spec, mount, 'battery', { slot, orientation });
    expect(tryAt('battery')).toMatchObject({ ok: false, refusal: { code: 'missing', missing: ['eps'] } });
    expect(tryAt('computer')).toMatchObject({ ok: false, refusal: { code: 'wrongSlot' } });
    const powered = install(spec, mount, 'eps', { slot: 'eps', orientation: 0 }).state;
    expect(install(spec, powered, 'battery', { slot: 'battery', orientation: 1 })).toMatchObject({ ok: false, refusal: { code: 'wrongOrientation' } });
    const done = spec.slots.reduce((s, slot) => install(spec, s, slot.reference, { slot: slot.id, orientation: 0 }).state, EMPTY_ASSEMBLY);
    expect(checkAssembly(spec, done)).toEqual({ complete: true, placed: 9, total: 9, issues: [] });
    expect(remove(spec, done, 'frame')).toMatchObject({ ok: false, refusal: { code: 'holds' } });
    expect(remove(spec, done, 'payload').ok).toBe(true);
    expect(undo(restart(done)).state).toEqual(done);
  });

  for (const [battery, payload, kg, watts, capacity, minimum, unserved] of reference) {
    const design: CubeSatDesign = { battery, payload };
    const f = cubeFigures(design);
    it(`${battery} / ${payload} counts each part once and agrees with minute-by-minute integration`, () => {
      expect(f.parts).toHaveLength(9);
      expect(f.parts.map((p) => p.id)).toEqual(spec.units.map((u) => u.id));
      expect(f.massKg).toBeCloseTo(kg, 12);
      expect(f.demand).toBe(watts);
      expect(f.batteryWh).toBe(capacity);
      expect(f.power.minChargeWh).toBeCloseTo(minimum, 10);
      expect(f.power.finalChargeWh).toBeCloseTo(minimum, 10);
      expect(f.unmetWh).toBeCloseTo(unserved, 10);
      // Independent, fixed-minute reference. Saturation in the first hour must waste excess sunlight.
      let wh: number = capacity;
      for (let minute = 0; minute <= 190; minute++) {
        expect(chargeAt(f.power, minute * 60)).toBeCloseTo(wh, 10);
        const net = (minute % 95 < 60 ? 18 : 0) - watts;
        wh = Math.max(0, Math.min(capacity, wh + (net < 0 ? net / 0.9 : net * 0.9) / 60));
      }
      if (!unserved) expect(f.power.shortfalls).toEqual([]);
      else {
        expect(f.power.shortfalls).toHaveLength(2);
        const [one, two] = f.power.shortfalls;
        expect([one.start, one.end, two.end]).toEqual([87 * 60, 95 * 60, 190 * 60]);
        expect(two.start / 60).toBeCloseTo(161.075, 10);
      }
    });

    it(`${battery} / ${payload} arrives as a mean circular orbit and an unpowered lifetime input`, () => {
      const deliveries: OrbitHandoff[] = [];
      const read = (h: OrbitHandoff): HandoffReceipt => ({ ...heldFromHandoff(h, handoffOrbit(h), null, null), replaced: 0 });
      const host: StructureAppHost = {
        toOrbit: (h, level) => { expect(level).toBe('engineer'); deliveries.push(h); return read(h); },
        heldOrbit: (h) => deliveries.at(-1) === h ? read(h) : null,
        forgetOrbit: (h) => { if (deliveries.at(-1) === h) deliveries.pop(); },
        toLaunch: () => { throw Error('unexpected launch'); },
        launchMission: () => { throw Error('unexpected launch read'); },
        restoreLaunch: () => { throw Error('unexpected mission write'); },
      };
      const env = structureHandoff(host, () => new Date('2026-11-09T14:00:00Z'));
      const preview = cubePreview('CubeSat 3U', f);
      expect(preview).toMatchObject({ perigee: 500000, apogee: 500000, inclination: 51.6, sso: false });
      expect(env.sendCube(preview, 'engineer').ok).toBe(true);
      const h = deliveries[0];
      expect(env.heldOrbit('edusat')).toBeNull();
      env.forgetOrbit('edusat');
      expect(h.elements).toBe('mean');
      expect(h.origin.mission).toBeNull();
      expect(h.spacecraft).toMatchObject({ area: 0.035, cd: 2.2, cr: 1.3, kind: 'cubesats', propulsion: null });
      expect(h.spacecraft.mass).toBeCloseTo(kg, 12);
      expect(checkReceipt(preview, env.heldOrbit('cubesat')!).ok).toBe(true);
      expect(env.heldOrbit('cubesat')!.analysisMass).toBeCloseTo(kg, 12);
      expect(playgroundLifetimeCraft(h, null).mass).toBeCloseTo(kg, 12);
      expect(env.sendCube({ ...preview, massKg: NaN }, 'engineer').ok).toBe(false);
      expect(deliveries).toHaveLength(1);
      env.forgetOrbit('cubesat');
      expect(env.heldOrbit('cubesat')).toBeNull();
      expect(deliveries).toHaveLength(0);
    });
  }

  it('ties pivots and anchors to the same part in each configuration and keeps inspection reversible', () => {
    const a = cubeAdapter();
    for (const [battery, payload] of reference) {
      const design = { battery, payload };
      a.configure({ design, deployed: false });
      expect(a.configure({ design: { ...design }, deployed: false })).toBe(false);
      const parts = cubeFigures(design).parts;
      const separated = new Set<string>();
      for (const [i, p] of parts.entries()) {
        expect(a.unitOfItem(i)).toBe(p.id);
        const turn = a.slotPose(p.id, p.id, 1);
        expect(turn.turns?.[0].pivot).toEqual(p.position);
        if (p.id !== 'frame') expect(a.slotAnchor(p.id)).toEqual(p.position);
        const apart = a.explorePose(p.id, { explode: 1, open: 1 });
        expect(apart).toEqual(a.explorePose(p.id, { explode: 1, open: 0 }));
        const centre = p.position.map((x, k) => x + apart.move![k]);
        expect(centre.every(Number.isFinite)).toBe(true);
        separated.add(centre.join());
        const slide = a.explorePose(p.id, { explode: 0, open: 1 });
        expect(Math.abs(slide.move![0])).toBe(p.id.startsWith('solar-') ? 0.11 : 0);
        const back = a.explorePose(p.id, { explode: 0, open: 0 });
        expect(back.move!.every((x) => x === 0)).toBe(true);
      }
      expect(separated.size).toBe(9);
    }
    expect(a.search('  ', 'engineer', 12)).toEqual([]);
  });

  it('keeps reference values independent of every returned list', () => {
    const f = cubeFigures(CUBE_REFERENCE);
    f.parts[0].massKg = 200;
    f.parts[1].position[0] = 100;
    expect(cubeFigures(CUBE_REFERENCE).massKg).toBeCloseTo(1.69, 12);
    expect(cubeFigures(CUBE_REFERENCE).parts[1].position[0]).toBe(0);
  });
});
