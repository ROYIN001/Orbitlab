// the prototype's matrix, the reference's matrix and the reference's own extrapolated differences, pair by pair
import { ORBITS, REF, scaled, statesOf, readOut } from './lib.mjs';
import { variational } from './var-lib.mjs';
const D = readOut('drag_check.json');
for (const key of Object.keys(D)) {
  const [name, level] = key.split(' ');
  const o = ORBITS.find((x) => x.name === name), L = REF[name].levels[level];
  const p = variational(o, level, statesOf(o, level)[0], o.spanDays * 86400).Phi;
  console.log(`${key}: prototype against the reference's matrix ${scaled(p, L.stm).toExponential(1)}; prototype against the reference's differences ${scaled(p, D[key]).toExponential(1)}; the reference's matrix against its own differences ${scaled(L.stm, D[key]).toExponential(1)}`);
}
