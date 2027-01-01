/**
 * What a payload's own engine can do where it has to finish the way
 * (src/config/own-engine.ts), by hand and against the sequencer's own numbers
 * (S20 Phase 5, docs/development/plan/S20-P5-satellite.md §7).
 */
import { describe, expect, it } from 'vitest';
import { MOST_BURNS, MOST_CORRECTIONS, MOST_TRIMS, UNSPLIT_DV, ownEngineWay } from '../src/config/own-engine';
import { MAX_REPLANS } from '../src/physics/sim/constants';
import BURNS from '../src/physics/sim/burns.ts?raw';

const LOW = { perigee: 200e3, apogee: 600e3 }, ROUND = { perigee: 600e3, apogee: 600e3 };

describe('the payload\'s own engine, by the burn sequencer\'s limits', () => {
  it('has the sequencer\'s own numbers', () => {
    expect(MOST_BURNS).toBe(MAX_REPLANS + 1);
    // the sequencer writes this one out: a shape burn is split only while more than this is left
    expect(BURNS).toContain(`else if (dv > ${UNSPLIT_DV} && s.t - s.burnStartTime > (b.maxDuration ?? this.maxBurnDurationFor(b, el))`);
    // and how often it makes an aimed burn again (plan §7.6)
    expect(BURNS).toContain(`if (this.rigidApexCorrections >= ${MOST_TRIMS}) { this.failRigidOrbitPrediction(); return; }`);
    expect(BURNS).toContain(`const MAX_FINAL_CORRECTIONS = ${MOST_CORRECTIONS};`);
  });

  it('counts burns of 0.12 of a revolution, the last of them up to 40 m/s whole', () => {
    // 600 km round: 2π √(6978.137³ / 398600.4418) = 5801.2 s, so 696.1 s a burn; 1000 kg with 10 N is 0.01 m/s², 6.96 m/s a burn
    // and a little more as the tank empties. Of 110 m/s, 70 in 215746 (1 - e^(-70 / 2157.5)) = 6888 s: ten burns, the tenth not whole, and the last 40
    const way = ownEngineWay(LOW, ROUND, 110, 1000, { thrust: 10, isp: 220 });
    expect(way.burns).toBe(11);
    // m v_e / F (1 - e^(-Δv / v_e)) with v_e = 9.80665 × 220 = 2157.5 m/s
    expect(way.burning).toBeCloseTo(215746.3 * (1 - Math.exp(-110 / 2157.463)), 0);
    expect(way.takes / 5801.2).toBeCloseTo(10, 3);
  });

  it('makes one burn of what fits in one, and none of nothing', () => {
    expect(ownEngineWay(LOW, ROUND, 110, 1000, { thrust: 1000, isp: 300 }).burns).toBe(1);
    expect(ownEngineWay(LOW, ROUND, 39, 1000, { thrust: 1, isp: 220 }).burns).toBe(1);
    expect(ownEngineWay(LOW, ROUND, 0, 1000, { thrust: 1, isp: 220 })).toEqual({ burns: 0, burning: 0, takes: 0 });
  });

  it('lets no burn last over an hour, however long the revolution', () => {
    // Galileo's 4 N and 733 kg, 235 s: 200 of 240 m/s in 422300 (1 - e^(-200 / 2304.6)) = 35100 s, ten burns, and the last 40: ten revolutions of 14.08 h
    const orbit = { perigee: 23222e3, apogee: 23222e3 };
    const way = ownEngineWay({ perigee: 200e3, apogee: 23222e3 }, orbit, 240, 733, { thrust: 4, isp: 235 });
    expect(way.burns).toBe(11);
    expect(way.takes / 3600).toBeCloseTo(140.8, 0);
  });
});
