// which hand-made changes of an element set the app's SGP4 refuses at another epoch (for the row on sets left out)
import fs from 'node:fs';
const { parseTle, satrecFrom, sgp4 } = await import('./mod6.mjs');
const S = JSON.parse(fs.readFileSync('pair-states.json', 'utf8')).station; const el = parseTle(...S.lines[3]).elements;
for (const [what, ch] of [['as read', {}], ['ecco 1.2', { ecco: 1.2 }], ['ecco -0.1', { ecco: -0.1 }], ['noKozai 0', { noKozai: 0 }], ['noKozai NaN', { noKozai: NaN }], ['bstar 1', { bstar: 1 }], ['inclo NaN', { inclo: NaN }], ['mo Infinity', { mo: Infinity }]]) {
  let out; try { const rec = satrecFrom({ ...el, ...ch }); const r = [0, 0, 0], v = [0, 0, 0]; const e = sgp4(rec, 12000, r, v); out = `error ${e}, init error ${rec.error}, r ${r.map((x) => x.toFixed(1))}`; } catch (x) { out = 'throws ' + x.message; }
  console.log(what.padEnd(12), out);
}
