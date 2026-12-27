import type { Simulation } from '../src/physics/simulation';
import { dot, norm, scale, type Vec3 } from '../src/physics/vec3';

/** Pitch of a direction above the local horizon at `r`, deg. */
export const pitchAbove = (d: Vec3, r: Vec3): number => Math.asin(Math.max(-1, Math.min(1, dot(d, scale(r, 1 / norm(r)))))) * 180 / Math.PI;

/** How near a separation a swing is counted to it, s, and how long before and after it the nose is compared with itself. */
const NEAR = 30, SPAN = 45;
/** The last seconds before the cut-off are not counted: the climb rate is brought to nothing there. */
const END = 15;

export interface NoseSwing { separation: string; at: number; deg: number }

/**
 * The nose of an ascent, watched twice a second: how far it falls and rises again around each separation. That is the
 * nose's pitch above the horizon at its lowest, below both the highest of the 45 s before and the highest of the 45 s
 * after. A nose that turns down once and stays, as every ascent's does, counts nothing.
 */
export class NoseWatch {
  private readonly pitch: [number, number][] = [];
  private end = Infinity;

  constructor(private readonly sim: Simulation) {}

  sample(): void {
    const s = this.sim.state, last = this.pitch[this.pitch.length - 1];
    if (s.t < 0 || this.end < Infinity || (last && s.t - last[0] < 0.5)) return;
    if (s.t > 60 && s.status !== 'ascent') { this.end = s.t; return; }
    this.pitch.push([s.t, pitchAbove(s.dir, s.r)]);
  }

  /** The largest swing near each separation of the ascent. */
  swings(): NoseSwing[] {
    const last = Math.min(this.end, this.pitch[this.pitch.length - 1]?.[0] ?? 0) - END, out: NoseSwing[] = [];
    for (const e of this.sim.events) {
      if ((e.key !== 'evt.boosterSep' && e.key !== 'evt.stageSep') || e.t > last) continue;
      let deg = 0;
      for (const [t, p] of this.pitch) {
        if (t < e.t - NEAR || t > Math.min(e.t + NEAR, last)) continue;
        let before = -90, after = -90;
        for (const [u, q] of this.pitch) {
          if (u <= t && t - u <= SPAN) before = Math.max(before, q);
          if (u >= t && u - t <= SPAN) after = Math.max(after, q);
        }
        deg = Math.max(deg, Math.min(before, after) - p);
      }
      out.push({ separation: e.key, at: e.t, deg });
    }
    return out;
  }
}
