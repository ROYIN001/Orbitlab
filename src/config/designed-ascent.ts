/**
 * Which missions fly an ascent designed for them, and what of a design the mission keeps (plan S20-LV, LV-3b).
 *
 * The search is src/physics/ascent-design.ts, flown in a worker. Its result is kept in the mission as plain guidance
 * figures with the mark `guidance.design`, so a saved mission flies again what it was saved with.
 */
import type { ConfigInput } from './validation';
import type { ExplicitGuidanceConfig, GuidanceParams, MissionConfig } from '../types';
import { missionSatellite } from '../data/satellites';

/** The launch vehicles whose designed ascents were flown over the fleet's missions (S20-LV §2, step 7). */
export const DESIGNED_VEHICLES: readonly string[] = ['falcon9', 'falconheavy', 'ariane64', 'vegac', 'h2a202', 'h3', 'pslvxl', 'electron'];

/**
 * Missions of those vehicles that keep the vehicle's own guidance, by the target's apogee, m. On Telstar 19 VANTAGE, one of
 * the 11 closed flights, Falcon 9's designed parking orbit stood at the target's perigee, 245 km, where the real one was level
 * near 165 km: 26 % off in height against 13 % on its own guidance (S20-LV §9).
 */
const HELD_BACK_ABOVE: Readonly<Record<string, number>> = { falcon9: 2000e3 };

/** What a design adds to a mission. */
export interface DesignSettings {
  guidance: Partial<GuidanceParams>;
  explicitGuidance: ExplicitGuidanceConfig;
}

/** A mission whose ascent is searched for: nothing set by hand, no flight its operator has published guidance for. */
export function designable(s: ConfigInput): boolean {
  return s.vehicleSpec === undefined && DESIGNED_VEHICLES.includes(s.vehicleId) && !(s.orbit.apogee > (HELD_BACK_ABOVE[s.vehicleId] ?? Infinity))
    && Object.keys(s.guidanceOverrides).length === 0 && s.dynamics?.explicitGuidance === undefined
    && !s.rendezvous && !s.orbit.suborbital && !s.orbit.backupCutoff && !s.orbit.aim && !missionSatellite(s).crewed;
}

/** The cycles a designed ascent's explicit guidance has, s (src/physics/ascent-design.ts). */
const DESIGN_CYCLES: readonly number[] = [1, 4];

/** The guidance back to the vehicle's own: a design's explicit law goes with it, one chosen by hand stays. */
export function clearGuidance(s: Pick<ConfigInput, 'guidanceOverrides' | 'dynamics'>): void {
  const law = s.dynamics?.explicitGuidance;
  if (s.guidanceOverrides.design && s.dynamics && law?.law === 'peg' && DESIGN_CYCLES.includes(law.cycleS ?? 0)) {
    const { explicitGuidance: _, ...rest } = s.dynamics;
    s.dynamics = rest;
  }
  s.guidanceOverrides = {};
}

/** The figures a designed mission has beyond the vehicle's own guidance. */
export function designSettings(cfg: MissionConfig): DesignSettings {
  const { kickAngle, kickDuration, maxTurnRate, parkingAltitude, design } = cfg.guidance;
  return { guidance: { kickAngle, kickDuration, maxTurnRate, ...(design!.direct ? { parkingAltitude } : {}), design }, explicitGuidance: { ...cfg.dynamics!.explicitGuidance! } };
}
