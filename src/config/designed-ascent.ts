/**
 * Which missions fly an ascent designed for them, and what of a design the mission keeps (plan S20-LV, LV-3b).
 *
 * The search is src/physics/ascent-design.ts, flown in a worker. Its result is kept in the mission as plain guidance
 * figures with the mark `guidance.design`, so a saved mission flies again what it was saved with.
 */
import type { ConfigInput } from './validation';
import type { ExplicitGuidanceConfig, GuidanceParams, MissionConfig, SatelliteKind } from '../types';
import { missionSatellite } from '../data/satellites';
import { SIDEREAL_DAY } from '../physics/constants';

/**
 * The launch vehicles whose missions get an ascent of their own: those whose designs came nearer to published flights than the
 * vehicle's own guidance (S20-LV §11; Falcon 9 §14), and Electron, whose own guidance fell short of orbit near its rated load until the ascent plan.
 * Falcon Heavy, which the search can design as well, has no published flight to check it on.
 */
export const DESIGNED_VEHICLES: readonly string[] = ['ariane64', 'vegac', 'h2a202', 'h3', 'pslvxl', 'electron', 'falcon9'];

/** The crewed spacecraft whose flights the search knows (`PAYLOAD_PRACTICE`, src/data/insertion-practice.ts, which only the search loads). Any other crew flies the vehicle's own guidance. */
export const DESIGNED_CREW: Readonly<Record<string, SatelliteKind>> = { falcon9: 'crewDragon' };

/** What a design adds to a mission. */
export interface DesignSettings {
  guidance: Partial<GuidanceParams>;
  explicitGuidance: ExplicitGuidanceConfig;
}

/** A mission whose ascent is searched for: nothing set by hand, no flight its operator has published guidance for. */
export function designable(s: ConfigInput): boolean {
  return s.vehicleSpec === undefined && DESIGNED_VEHICLES.includes(s.vehicleId)
    && Object.keys(s.guidanceOverrides).length === 0 && s.dynamics?.explicitGuidance === undefined
    && !s.rendezvous && !s.orbit.suborbital && !s.orbit.backupCutoff && !s.orbit.aim && (!missionSatellite(s).crewed || DESIGNED_CREW[s.vehicleId] === missionSatellite(s).kind);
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

/** The settings that shape the pitch-over. */
const PITCH_OVER: readonly (keyof GuidanceParams)[] = ['pitchOverAltitude', 'kickAngle', 'kickDuration', 'maxTurnRate'];

/** A design with one figure set by hand. Its stored turn (`AscentDesign.turnPitch`) is that of its own pitch-over: another pitch-over flies without it. */
export function designSetByHand(overrides: Partial<GuidanceParams>, key: keyof GuidanceParams): Partial<GuidanceParams> {
  if (!overrides.design?.turnPitch || !PITCH_OVER.includes(key)) return overrides;
  const { turnPitch: _, ...design } = overrides.design;
  return { ...overrides, design };
}

/**
 * The launch time that puts a designed ascent in the plane the time set would have given the vehicle's own: a flight that
 * turns into its plane late comes out east of it (`AscentDesign.nodeShiftDeg`), by some degrees and so some minutes.
 */
export function designedLaunchTime(time: Date, { guidance }: DesignSettings): Date {
  return new Date(time.getTime() - (guidance.design?.nodeShiftDeg ?? 0) / 360 * SIDEREAL_DAY * 1000);
}

/** The figures a designed mission has beyond the vehicle's own guidance. */
export function designSettings(cfg: MissionConfig): DesignSettings {
  const { kickAngle, kickDuration, maxTurnRate, parkingAltitude, design } = cfg.guidance;
  return { guidance: { kickAngle, kickDuration, maxTurnRate, ...(parkingAltitude > 0 ? { parkingAltitude } : {}), design }, explicitGuidance: { ...cfg.dynamics!.explicitGuidance! } };
}
