// What the Clohessy-Wiltshire entries as printed give in JavaScript for n = 0 and for dt = Infinity, with no guard.
const show = (n, dt) => { const x = n * dt, c = Math.cos(x), s = Math.sin(x);
  return { '4-3c': 4 - 3 * c, 's/n': s / n, '2(1-c)/n': 2 * (1 - c) / n, '6(s-n dt)': 6 * (s - x), 'the entry printed as 1': 1, 'the entries printed as 0': 0, '3ns': 3 * n * s, 'c': c }; };
console.log('n = 0, dt = 10:', JSON.stringify(show(0, 10), (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)));
console.log('n = 1e-3, dt = Infinity:', JSON.stringify(show(1e-3, Infinity), (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)));
