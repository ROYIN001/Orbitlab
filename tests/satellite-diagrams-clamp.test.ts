/**
 * The eclipse diagram's fractions are held to [0, 1] by its own `clamp01` (src/design/satellite-diagrams.ts), whose form,
 * `Math.min(1, Math.max(0, v))`, gives +0 for −0. `render/noise.ts`'s `clamp01`, `(x < 0 ? 0 : x > 1 ? 1 : x)`, gives −0
 * for −0, and `design/` may not import from `render/` (M-PHYSICS-015; plan S20-WL, Task 2, item 1): this holds the
 * design's behaviour, so the two are not merged unseen.
 */
import { describe, expect, it } from 'vitest';
import { SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { designDateJd, designFigures, designFromTemplate, type SatelliteFigures } from '../src/design/satellite-model';
import { eclipseDiagram } from '../src/design/satellite-diagrams';

const JD = designDateJd('2026-10-04')!;
const base = designFigures(designFromTemplate(SATELLITE_TEMPLATES[0].id, 'd1', 'Test'), JD);
/** The template's figures with both of the eclipse's fractions set to x. */
const withFraction = (x: number): SatelliteFigures => ({
  ...base,
  eclipse: { ...base.eclipse, nowFraction: { ...base.eclipse.nowFraction, value: x }, worstFraction: { ...base.eclipse.worstFraction, value: x } },
});

describe('R3.3 eclipse diagram: the fractions held to [0, 1]', () => {
  it('gives +0 for −0 and for a negative fraction, 1 above 1, the fraction itself between, and NaN for NaN', () => {
    for (const [x, want] of [[-0, 0], [-0.25, 0], [0, 0], [0.4, 0.4], [1, 1], [1.5, 1], [Infinity, 1], [-Infinity, 0], [NaN, NaN]] as const) {
      const e = eclipseDiagram(withFraction(x));
      expect(Object.is(e.shadow, want), `shadow at ${x}: ${e.shadow}`).toBe(true);
      expect(Object.is(e.worstShadow, want), `worst shadow at ${x}: ${e.worstShadow}`).toBe(true);
    }
  });
});
