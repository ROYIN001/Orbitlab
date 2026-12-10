// W-L measurement 4h: point the Orbit tools' last calls of the old base at the base's equivalents, in a
// scratch tree (never in the repository's own src/). Usage, from anywhere:
//   node apply.mjs <scratch-tree> <groups>     groups: comma list of eo, gmst, sun, power (or all)
// It copies wl-base.ts.txt beside it to <tree>/src/orbit/wl-base.ts, then edits import lines only, so each
// caller's old name now means the base's function. Every edit must match exactly once, or it stops.
//   eo    src/orbit/earth-orientation.ts: eopAt, earthAngle, temeToItrf on the base's eopAt, gmst1982, polarMotion
//         (callers: orbit/passes.ts, orbit/overflights.ts, orbit/real-sky.ts)
//   gmst  gmst → gmst1982(UT1 = UTC) in orbit/coverage.ts, orbit/kepler.ts, orbit/maneuvers.ts, ui/orbit/ground-track.ts
//   sun   sunDirectionEci → the base's sunState in TEME of date, in orbit/passes.ts, orbit/eclipse.ts,
//         orbit/coverage.ts, ui/orbit/ground-track.ts
//   power the Sun's distance of orbit/power.ts's solarFlux from the base's sunState
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [tree, groupsArg] = process.argv.slice(2);
if (!tree || !groupsArg) throw new Error('usage: node apply.mjs <tree> <eo,gmst,sun,power|all>');
const groups = new Set(groupsArg === 'all' ? ['eo', 'gmst', 'sun', 'power'] : groupsArg.split(','));
const here = dirname(fileURLToPath(import.meta.url));
copyFileSync(join(here, 'wl-base.ts.txt'), join(tree, 'src/orbit/wl-base.ts'));

function edit(rel, from, to) {
  const p = join(tree, rel);
  const s = readFileSync(p, 'utf8');
  const n = s.split(from).length - 1;
  if (n !== 1) throw new Error(`${rel}: expected one match of ${JSON.stringify(from)}, found ${n}`);
  writeFileSync(p, s.replace(from, to));
  console.log(`edited ${rel}`);
}

if (groups.has('eo')) {
  const rel = 'src/orbit/earth-orientation.ts';
  edit(rel, "import { gmst } from '../physics/orbital';",
    "import { eopAt as baseEopAt } from '../astro/base/time';\nimport { earthAngleBase, temeToItrfBase } from './wl-base';");
  edit(rel, "import { v3, type Vec3 } from '../physics/vec3';", "import { type Vec3 } from '../physics/vec3';");
  // everything from eopAt's doc comment to the end of the file, replaced by the same three functions on the base
  const p = join(tree, rel), s = readFileSync(p, 'utf8');
  const at = s.indexOf('/** UT1 − UTC and the pole at a Julian date (UTC). */');
  if (at < 0) throw new Error(`${rel}: eopAt not found`);
  writeFileSync(p, s.slice(0, at) + `/** UT1 − UTC and the pole at a Julian date (UTC): the base's eopAt (W-L 4h scratch). */
export function eopAt(jd: number, e: EarthOrientation | null = current): Eop {
  void fromJd; void ARCSEC;
  const b = baseEopAt(e, { a: jd, b: 0 }); // the instant as one number, as today's function reads it
  return { dut1: b.dut1, xp: b.xp, yp: b.yp };
}

export function earthAngle(jd: number, e: EarthOrientation | null = current): number {
  return earthAngleBase(jd, eopAt(jd, e).dut1);
}

export function temeToItrf(r: Vec3, jd: number, e: EarthOrientation | null = current): Vec3 {
  return temeToItrfBase(r, jd, eopAt(jd, e));
}
`);
  console.log(`edited ${rel} (tail)`);
}
if (groups.has('gmst')) {
  edit('src/orbit/kepler.ts', 'elementsFromState, gmst, meanFromTrue,', 'elementsFromState, meanFromTrue,');
  edit('src/orbit/kepler.ts', "import { cross, scale, sub, type Vec3 } from '../physics/vec3';",
    "import { cross, scale, sub, type Vec3 } from '../physics/vec3';\nimport { gmstBase as gmst } from './wl-base';");
  edit('src/orbit/maneuvers.ts', "import { gmst, meanFromTrue, stateFromElements, wrap2pi } from '../physics/orbital';",
    "import { meanFromTrue, stateFromElements, wrap2pi } from '../physics/orbital';\nimport { gmstBase as gmst } from './wl-base';");
}
if (groups.has('gmst') || groups.has('sun')) {
  const g = groups.has('gmst'), s = groups.has('sun');
  const names = (gm, sun) => [gm, sun].filter(Boolean).join(', ');
  const cov = `import { ${names(g ? '' : 'gmst', s ? '' : 'sunDirectionEci')} } from '../physics/orbital';`.replace('{  }', '{}');
  edit('src/orbit/coverage.ts', "import { gmst, sunDirectionEci } from '../physics/orbital';",
    (g && s ? '' : cov + '\n') + `import { ${names(g ? 'gmstBase as gmst' : '', s ? 'sunDirectionTeme as sunDirectionEci' : '')} } from './wl-base';`);
  const gt = `import { ${names(g ? '' : 'gmst', s ? '' : 'sunDirectionEci')} } from '../../physics/orbital';`;
  edit('src/ui/orbit/ground-track.ts', "import { gmst, sunDirectionEci } from '../../physics/orbital';",
    (g && s ? '' : gt + '\n') + `import { ${names(g ? 'gmstBase as gmst' : '', s ? 'sunDirectionTeme as sunDirectionEci' : '')} } from '../../orbit/wl-base';`);
}
if (groups.has('sun')) {
  edit('src/orbit/passes.ts', "import { sunDirectionEci } from '../physics/orbital';", "import { sunDirectionTeme as sunDirectionEci } from './wl-base';");
  edit('src/orbit/eclipse.ts', "import { planeNormal, sunDirectionEci } from '../physics/orbital';",
    "import { planeNormal } from '../physics/orbital';\nimport { sunDirectionTeme as sunDirectionEci } from './wl-base';");
}
if (groups.has('power')) {
  edit('src/orbit/power.ts', "import { AU, sunPosition } from '../physics/ephemeris-series';",
    "import { AU } from '../physics/ephemeris-series';\nimport { sunDistanceBase } from './wl-base';");
  edit('src/orbit/power.ts', `  const s = sunPosition(jd);
  const r = Math.hypot(s[0], s[1], s[2]);`, '  const r = sunDistanceBase(jd);');
}
