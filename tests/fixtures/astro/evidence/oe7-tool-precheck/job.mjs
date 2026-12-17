// OE-7 tool pre-check: the measuring device. The app's own engines on main, called in the order Task 4's job
// calls them: SGP4 at the instant, TEME to GCRF, the arc and its transition matrices (Task 1), the covariance
// carried in the axes (Task 2). It takes the first covariance as 36 numbers, so that any completion can be tried.
//   import { engines, carry } from './job.mjs';  const m = await engines(process.env.REPO);
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';

export async function engines(repoPath) {
  const repo = path.resolve(repoPath), here = path.resolve('.');
  const from = (file) => JSON.stringify(path.join(repo, file));
  fs.writeFileSync(path.join(here, 'entry.ts'), [
    `export { transitionMatrices } from ${from('src/astro/tools/transition')};`,
    `export { carryCovariance, curveOf } from ${from('src/astro/tools/covariance')};`,
    `export { eopAt, jd2 } from ${from('src/astro/base/time')};`,
    `export { temeToGcrfState } from ${from('src/astro/propagate/core')};`,
    `export { ECSS_LEVELS } from ${from('src/astro/base/activity')};`,
    `export { parseTle } from ${from('src/orbit/tle')};`,
    `export { sgp4, satrecFrom, minutesSinceEpoch } from ${from('src/orbit/sgp4')};`, ''].join('\n'));
  execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(here, 'entry.ts'), '--format', 'esm', '--file', path.join(here, 'engines.mjs')], { cwd: repo, stdio: ['ignore', 'ignore', 'inherit'] });
  return { ...(await import(path.join(here, 'engines.mjs'))), repo };
}

/** The SGP4 state of an element set at a Julian date, TEME, m and m/s. */
export function temeOf(m, el, jd) {
  const sat = m.satrecFrom(el), r = [], v = [];
  if (m.sgp4(sat, m.minutesSinceEpoch(sat, jd), r, v)) throw Error('SGP4');
  return { r: { x: r[0] * 1e3, y: r[1] * 1e3, z: r[2] * 1e3 }, v: { x: v[0] * 1e3, y: v[1] * 1e3, z: v[2] * 1e3 } };
}

/** Rows { t, linear: [radial, along-track, cross-track sigma, m], size } of `first` carried from the set's state at `jd`. */
export function carry(m, { el, jd, hours, degree, sun, moon, drag, radiation, ratio, first }) {
  const epoch = m.jd2(jd), orientation = (utc) => m.eopAt(null, utc);
  const start = m.temeToGcrfState(temeOf(m, el, jd), epoch, orientation);
  const interval = hours <= 6 ? 300 : hours <= 24 ? 600 : hours <= 72 ? 1800 : 3600;
  const times = Array.from({ length: 1 + hours * 3600 / interval }, (_, i) => interval * i);
  const run = m.transitionMatrices(start.r, start.v, epoch, {
    times, forces: { field: { degree, order: degree === 20 ? 20 : 0 }, sun, moon, radiation, drag: drag ? { model: 'msis', activity: m.ECSS_LEVELS.moderate } : null },
    body: { mass: 1, dragArea: ratio, srpArea: ratio, cd: 2.2, cr: 1.3 }, tolerance: hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  });
  if (!run || run.states.length !== times.length) throw Error('Incomplete propagation');
  return run.states.map((state, i) => {
    const carried = m.carryCovariance(first, run.matrices[i], state, start);
    return { t: times[i], linear: carried.sigmas.slice(0, 3), size: m.curveOf(carried.covariance, state, 3.986004415e14).size };
  });
}

/** The newest element set of one of the three stored histories, or MOLNIYA 2-14 of the SGP4 verification file. */
export function setOf(m, name) {
  const stored = JSON.parse(fs.readFileSync(path.join(m.repo, 'tests/fixtures/astro/tools/history/orekit-history.json'), 'utf8'));
  const lines = name === 'molniya'
    ? ['1 08195U 75081A   06176.33215444  .00000099  00000-0  11873-3 0   813', '2 08195  64.1586 279.0717 6877146 264.7651  20.2257  2.00491383225656']
    : stored.histories.find((h) => h.name === name).lines.at(-1);
  const read = m.parseTle(lines[0], lines[1].slice(0, 69));
  if (read.problems.length) throw Error(name + ' not read');
  return read.elements ?? read.set ?? read.el;
}
