import type { GuidanceParams, FailureConfig, VehicleSpec, DynamicsConfig } from '../types';

/**
 * Library defaults. Each vehicle overrides the pitch program it needs through
 * `guidanceDefaults` in `src/data/vehicles.ts`; the simulation merges those into
 * every parameter still sitting at the value below, so a caller that only knows
 * `DEFAULT_GUIDANCE` still flies each launcher with its own program.
 *
 * The baseline itself is deliberately gentle (2.5° kick, 0.4°/s pitch program):
 * a slow turn is survivable for a low thrust-to-weight vehicle, whereas the old
 * 6° / 0.7°/s baseline flew several of them into the ground.
 */
export const DEFAULT_GUIDANCE: GuidanceParams = {
  pitchOverAltitude: 200,
  kickAngle: 2.5,
  kickDuration: 8,
  gravityTurnEnd: 65e3,
  parkingAltitude: 0,
  maxTimeToGo: 1500,
  maxTurnRate: 0.4,
  loftAltitude: 0,
  pitchMax: 30,
  pitchMin: -15,
  slewRate: 3,
  maxAccel: 0,
};

export const DEFAULT_FAILURE: FailureConfig = { mode: 'none', time: 60, stage: 0 };

/**
 * The fields that give way a vehicle's stored pitch programme: an operator's own
 * pitch-over (the vertical rise, the kick and the turn's rate limit), and an
 * acceleration limit, which throttles the vehicle off the thrust the programme
 * was computed for. A programme flown at a fixed pitch against time by a
 * throttled stack goes flat and low into dense air (Soyuz-2.1a held to 18 m/s²
 * met 45 kPa on it, against 37 kPa unthrottled); a pitch-over turns with the
 * velocity it actually has.
 */
export const PROGRAMME_FIELDS = ['pitchOverAltitude', 'kickAngle', 'kickDuration', 'maxTurnRate', 'maxAccel'] as const;

/**
 * Whether `g` replaces the vehicle's stored pitch programme with a pitch-over
 * of the operator's own: any of `PROGRAMME_FIELDS` set to something other than
 * the vehicle's value. A programme flies none of those fields, so an edit to
 * one would otherwise change nothing (`GuidanceParams.pitchProgram`).
 */
export function programmeOverridden(g: GuidanceParams, spec: VehicleSpec, model?: DynamicsConfig['model'], payloadKg?: number): boolean {
  if (!g.pitchProgram) return false;
  const own = guidanceForVehicle(spec, DEFAULT_GUIDANCE, model, payloadKg);
  return PROGRAMME_FIELDS.some((k) => g[k] !== own[k]);
}

/**
 * `g` as it flies on `flown`, the vehicle as it flies its payload
 * (`payloadVehicle`, src/data/vehicles.ts): each value `g` holds at `base`'s
 * own takes `flown`'s in its place — Progress's stored programme for the
 * vehicle's own that a caller took from `guidanceForVehicle(base)`. A value
 * the operator changed is kept.
 */
export function profiledGuidance(g: GuidanceParams, base: VehicleSpec, flown: VehicleSpec, model?: DynamicsConfig['model'], payloadKg?: number): GuidanceParams {
  if (flown === base) return g;
  return carried(g, guidanceForVehicle(base, DEFAULT_GUIDANCE, model, payloadKg), guidanceForVehicle(flown, DEFAULT_GUIDANCE, model, payloadKg));
}

/**
 * `g`, resolved for a rigid flight, as a point mass flies the same mission:
 * the vehicle's own programme for the rigid body (`guidanceDefaultsSixDof`)
 * gives way to its own for the point mass, and an operator's value is kept. An
 * operator's kick keeps its share of the vehicle's: a body swings into its
 * kick and a point mass is on it at once, so Angara-A5's 7 degrees is the
 * point mass's 3.5, and flown as 7 there breaks the rocket up. It takes the
 * time a kick of that size takes, unless the operator set one. A stored
 * programme that the operator's values put aside in the rigid flight is put
 * aside here too, where those values may be the point mass's own.
 */
export function pointMassGuidance(g: GuidanceParams, spec: VehicleSpec, payloadKg?: number): GuidanceParams {
  const rigid = guidanceForVehicle(spec, DEFAULT_GUIDANCE, 'sixDof', payloadKg), own = guidanceForVehicle(spec, DEFAULT_GUIDANCE, 'pointMass', payloadKg);
  const out = carried(programmeOverridden(g, spec, 'sixDof', payloadKg) ? { ...g, pitchProgram: undefined } : g, rigid, own);
  if (g.kickAngle === rigid.kickAngle || rigid.kickAngle <= 0) return out;
  const kickAngle = g.kickAngle * own.kickAngle / rigid.kickAngle;
  return { ...out, kickAngle, ...(g.kickDuration === kickDurationFor(rigid, g.kickAngle) && { kickDuration: kickDurationFor(own, kickAngle) }) };
}

/** `g` with each value it holds at `own`'s replaced by `next`'s. */
function carried(g: GuidanceParams, own: GuidanceParams, next: GuidanceParams): GuidanceParams {
  const from = own as unknown as Record<string, unknown>, to = next as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = { ...g };
  const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) if (!same(to[k], from[k]) && same(out[k], from[k])) out[k] = to[k];
  return out as unknown as GuidanceParams;
}

/**
 * The guidance a vehicle is actually flown with when nobody has touched the
 * controls: the library baseline with the vehicle's own program on top.
 *
 * A user interface that shows guidance numbers should show *these* — showing
 * `DEFAULT_GUIDANCE` while `Simulation` flies the vehicle's program is how the
 * panel came to display a 2.5° kick for a Falcon 9 that then flew 1.5°. Passing the
 * result back in a `MissionConfig` (with `guidanceResolved: true`, or simply
 * because every value now differs from the library default) flies exactly what
 * was displayed.
 *
 * `payloadKg` is what the flight carries: a vehicle that turns by its payload
 * (`VehicleSpec.turnRateByPayload`) needs it, and flies the one rate of its
 * `guidanceDefaults` without it.
 */
export function guidanceForVehicle(spec: VehicleSpec, base: GuidanceParams = DEFAULT_GUIDANCE,
  model?: DynamicsConfig['model'], payloadKg?: number): GuidanceParams {
  // A physical attitude controller needs a flyable pitch programme rather
  // than the legacy instantaneous-direction trajectory (`guidanceDefaultsSixDof`).
  const rigid = model === 'sixDof' ? spec.guidanceDefaultsSixDof ?? {} : {};
  const maxTurnRate = payloadKg === undefined ? undefined : turnRateFor(spec, payloadKg);
  return { ...base, ...(spec.guidanceDefaults ?? {}), ...rigid, ...(maxTurnRate !== undefined && { maxTurnRate }) };
}

/** The turn's rate with `payloadKg` on top, deg/s to a hundredth (`VehicleSpec.turnRateByPayload`); undefined for a vehicle with one rate for all. */
export function turnRateFor(spec: Pick<VehicleSpec, 'turnRateByPayload'>, payloadKg: number): number | undefined {
  const points = spec.turnRateByPayload;
  if (!points?.length) return undefined;
  const next = points.findIndex(([kg]) => kg >= payloadKg);
  if (next <= 0) return points[next < 0 ? points.length - 1 : 0][1];
  const [m0, r0] = points[next - 1], [m1, r1] = points[next];
  return Math.round((r0 + (r1 - r0) * (payloadKg - m0) / (m1 - m0)) * 100) / 100;
}

/** How long a kick takes on `own`: its own kick as long as it has, another angle that long or a second a degree, whichever is longer. A duration that is its own wide kick's goes with that kick. */
export function kickDurationFor(own: Pick<GuidanceParams, 'kickAngle' | 'kickDuration'>, kickAngle: number): number {
  if (kickAngle === own.kickAngle) return own.kickDuration;
  return Math.max(own.kickDuration === own.kickAngle ? DEFAULT_GUIDANCE.kickDuration : own.kickDuration, kickAngle);
}

/** An operator's own values on a vehicle's guidance: a kick set without its duration takes the one it needs. */
export function withOverrides(own: GuidanceParams, overrides: Partial<GuidanceParams>): GuidanceParams {
  const { kickAngle, kickDuration } = overrides;
  return { ...own, ...(kickAngle !== undefined && kickDuration === undefined && { kickDuration: kickDurationFor(own, kickAngle) }), ...overrides };
}

/** An operator's stored values with another kick angle: a stored duration that is only what the old kick took (the auto-tuner stores every value) goes with that kick. */
export function withKickAngle(own: GuidanceParams, overrides: Partial<GuidanceParams>, kickAngle: number): Partial<GuidanceParams> {
  const { kickDuration, ...rest } = overrides, typed = kickDuration !== undefined && kickDuration !== kickDurationFor(own, overrides.kickAngle ?? own.kickAngle);
  return { ...rest, ...(typed && { kickDuration }), kickAngle };
}
