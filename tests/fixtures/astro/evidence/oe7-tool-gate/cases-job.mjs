// OE-7 Task 4's gate: the job's held-out requests, fixed before the module. Element sets the tests do not use: sets of
// the SGP4 verification file other than MOLNIYA 2-14, an older set of the station's history; and the histories with
// windows and orders the tests do not ask.
import fs from 'node:fs'; import path from 'node:path';
export function requests(m, repo) {
  const ver = fs.readFileSync(path.join(repo, 'tests/fixtures/sgp4/SGP4-VER.TLE'), 'utf8').split(/\r?\n/);
  const el = (lines) => { const read = m.parseTle(lines[0].slice(0, 69), lines[1].slice(0, 69)); if (read.problems.length) throw Error('not read: ' + lines[0]); return read.elements; };
  const verSet = (number) => { const i = ver.findIndex((l) => l.startsWith('1 ' + number)); return el([ver[i], ver[i + 1]]); };
  const stored = JSON.parse(fs.readFileSync(path.join(repo, 'tests/fixtures/astro/tools/history/orekit-history.json'), 'utf8'));
  const sets = (name) => stored.histories.find((h) => h.name === name).lines.map(el);
  const typed = (label, e, days, hours, degree, on, ratio, figures) => ({ label, kind: 'uncertainty', el: e, jd: e.jdEpoch + e.jdEpochFrac + days, table: null, hours, degree,
    sun: on.includes('sun'), moon: on.includes('moon'), drag: on.includes('drag'), radiation: on.includes('radiation'), ratio, first: { sigmas: figures.slice(0, 3), growth: figures[3] } });
  const history = (label, list, windowDays, hours, degree, on, ratio) => ({ label, kind: 'uncertainty', el: list[0], jd: NaN, table: null, hours, degree,
    sun: on.includes('sun'), moon: on.includes('moon'), drag: on.includes('drag'), radiation: on.includes('radiation'), ratio, first: { sets: list, windowDays } });
  const station = sets('station'), sunSync = sets('sun-synchronous'), navigation = sets('navigation');
  const turned = [station[7], station[14], station[2], station[11], station[0], station[9], station[4], station[13], station[1], station[6], station[12], station[3], station[10], station[5], station[8]];
  return [
    typed('00005, e 0.19, 24 h, degree 2', verSet('00005'), 0.4, 24, 2, [], 0.01, [85, 640, 120, 900]),
    typed('28057, sun-synchronous, 6 h, every force', verSet('28057'), 0.1, 6, 20, ['sun', 'moon', 'drag', 'radiation'], 0.05, [12, 45, 20, 60]),
    typed('28129, navigation, 24 h, degree 4, Sun and Moon', verSet('28129'), 1.2, 24, 4, ['sun', 'moon'], 0.005, [300, 1200, 450, 15]),
    typed('24208, stationary, 72 h, central', verSet('24208'), 0.5, 72, 0, [], 0.02, [900, 2500, 700, 400]),
    typed('09880, Molniya 1-36, 24 h, degree 2, Moon', verSet('09880'), 0.2, 24, 2, ['moon'], 0.01, [150, 420, 60, 2500]),
    typed('06251, low with drag, 6 h, degree 2', verSet('06251'), 0.05, 6, 2, ['drag'], 0.02, [400, 300, 90, 1]),
    typed('station, an older set, 24 h, degree 20, drag', station[5], 0.25, 24, 20, ['drag'], 0.01, [55, 5000, 230, 0.5]),
    typed('23599, transfer e 0.71, 24 h, central', verSet('23599'), 0.3, 24, 0, [], 0.01, [200, 900, 300, 120]),
    typed('28129, navigation, 168 h, degree 2', verSet('28129'), 0, 168, 2, [], 0.01, [107, 308, 169, 1500]),
    history('sun-synchronous history, 14 days, 24 h, degree 2', sunSync, 14, 24, 2, [], 0.01),
    history('navigation history, every set, 72 h, degree 4, Sun and Moon', navigation, null, 72, 4, ['sun', 'moon'], 0.01),
    history('station history in another order, 30 days, 6 h, degree 20, drag', turned, 30, 6, 20, ['drag'], 0.02),
    history('sun-synchronous, the newest and two earlier', [sunSync[14], sunSync[12], sunSync[13]], null, 6, 0, [], 0.01),
  ];
}
