// Cases for OE-8 Task 2's gate: five sites, six orbits, five satellites each (two at 0.05 to 2.05 deg, two at 2 to 82 deg, one at 89.5 to 89.99 deg; eccentric orbits near perigee on every other site), none of them in a fixture.
import fs from 'node:fs';
import { framesAt, itrfToGcrfState, EARTH_ROTATION_RATE, ecefFromGeodetic, enuBasis, EGM2008_20 } from './base.mjs';
let seed = 2026121877; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const GM = 3.986004415e14, RAD = 6378136.3, J2 = -Math.sqrt(5) * EGM2008_20.c[3];
const field = { gm: GM, j2: J2, radius: RAD };
const sites = [['Svalbard', 78.2, 15.4, 500], ['Hobart', -42.9, 147.3, 60], ['Kourou', 5.2, -52.8, 15], ['Mauna Kea', 19.8, -155.5, 4200], ['Dead Sea', 31.5, 35.5, -420]];
const orbits = [['low 250 km', 6628136.3, 0.0005], ['sun-synchronous', 7078136.3, 0.0012], ['GTO near perigee', 24400e3, 0.73], ['HEO e 0.85', 45000e3, 0.85], ['lunar distance', 384400e3, 0.05], ['MEO', 12000e3, 0.2]];
const V = (o) => [o.x, o.y, o.z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a); return a.map((x) => x / n); };
const cases = [];
for (const [sname, lat, lon, h] of sites) {
  const utc = { a: 2461392.5 + Math.floor(200 * rnd()), b: rnd() };   // 2026-12-18 and a fraction of a day
  const f = framesAt(utc, { dut1: 0.07, xp: 1e-6, yp: 1.5e-6 });
  const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
  const itrf = ecefFromGeodetic(la, lo, h);
  const st = itrfToGcrfState(f, { r: itrf, v: { x: 0, y: 0, z: 0 } });
  const T = (x) => { const m = f.gcrfToItrf; return [m[0] * x.x + m[3] * x.y + m[6] * x.z, m[1] * x.x + m[4] * x.y + m[7] * x.z, m[2] * x.x + m[5] * x.y + m[8] * x.z]; };
  const enu = enuBasis(la, lo);
  const R = V(st.r), Vs = V(st.v);
  // the pole of PEF in GCRF: third row of gcrfToPef; the site's acceleration is -w^2 times R off that axis
  const p = f.gcrfToPef, pole = [p[6], p[7], p[8]], w = EARTH_ROTATION_RATE;
  const along = dot(R, pole), A = R.map((x, i) => -w * w * (x - along * pole[i]));
  const site = { r: R, v: Vs, a: A, east: T(enu.east), north: T(enu.north), up: T(enu.up) };
  for (const [oname, a, e] of orbits) {
    for (let k = 0; k < 5; k++) {
      const el = (k === 4 ? 89.5 + 0.49 * rnd() : k < 2 ? 0.05 + 2 * rnd() : 2 + 80 * rnd()) * Math.PI / 180, az = 2 * Math.PI * rnd();
      const dir = [0, 1, 2].map((i) => Math.cos(el) * Math.sin(az) * site.east[i] + Math.cos(el) * Math.cos(az) * site.north[i] + Math.sin(el) * site.up[i]);
      const rp = a * (1 - e), ra = a * (1 + e);
      let rad = e > 0.5 && k % 2 === 0 ? rp * (1 + 0.02 * rnd()) : rp + (ra - rp) * rnd();
      const b = dot(R, dir), c = dot(R, R) - rad * rad;
      if (b * b - c < 0) continue;
      const rho = -b + Math.sqrt(b * b - c);
      if (!(rho > 0)) continue;
      const r = R.map((x, i) => x + rho * dir[i]);
      const speed = Math.sqrt(GM * (2 / rad - 1 / a)), hh = Math.sqrt(GM * a * (1 - e * e));
      const cg = Math.min(1, hh / (rad * speed)), sg = Math.sqrt(1 - cg * cg) * (rnd() < 0.5 ? -1 : 1);
      const rhat = unit(r), tdir = unit(cross(cross(rhat, unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5])), rhat));
      const vel = rhat.map((x, i) => speed * (sg * x + cg * tdir[i]));
      cases.push({ site: sname, orbit: oname, el: el * 180 / Math.PI, sat: { r, v: vel }, site_: site });
    }
  }
}
fs.writeFileSync('cases.json', JSON.stringify({ field, cases }));
console.log(cases.length, 'cases');
