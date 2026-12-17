// OE-7 Task 3, the review round: epoch parts that are finite and of absurd size. Does historyOf return, and with what?
//   node edge.mjs      (after run_gate.mjs, which writes the bundle mod6.mjs)
const { historyOf, parseTle } = await import('./mod6.mjs');
const mol = ['1 08195U 75081A   06176.33215444  .00000099  00000-0  11873-3 0   813', '2 08195  64.1586 279.0717 6877146 264.7651  20.2257  2.00491383225656'];
const iss = ['1 25544U 98067A   26269.39984368  .00031849  00000+0  59036-3 0  9995', '2 25544  51.6292 159.1757 0007020 184.2024 175.8906 15.48664613587440'];
for (const [name, l] of [['molniya', mol], ['iss', iss]]) {
  const el = parseTle(l[0], l[1]).elements;
  for (const [tag, a, b] of [['newest +1e308/-1e308, other ordinary', { jdEpoch: 1e308, jdEpochFrac: -1e308 }, {}],
    ['both absurd, opposite', { jdEpoch: 1e308, jdEpochFrac: 1e308 }, { jdEpoch: -1e308, jdEpochFrac: -1e308 }],
    ['parts +1e308 and -1e308 against -1e308 and +1e308', { jdEpoch: 1e308, jdEpochFrac: -1e308 }, { jdEpoch: -1e308, jdEpochFrac: 1e308 }],
    ['newest ordinary, other -1e308, +1e308', {}, { jdEpoch: -1e308, jdEpochFrac: 1e308 }],
    ['other 1e308 + 1e308', {}, { jdEpoch: 1e308, jdEpochFrac: 1e308 }]]) {
    const sets = [{ ...el, ...b }, { ...el, jdEpochFrac: el.jdEpochFrac + 1 }, { ...el, jdEpochFrac: el.jdEpochFrac + 2, ...a }];
    const t0 = Date.now(); const h = historyOf(sets);
    console.log(name, '|', tag, '|', JSON.stringify({ newest: h.newest, state: !!h.state, used: h.used, ages: h.ages, left: h.left }), Date.now() - t0, 'ms');
  }
}
{ const el = parseTle(mol[0], mol[1]).elements; const J = el.jdEpoch;
console.log('--- the reviewer\'s case: a negative age through epoch parts of 1e308 (far in days) ---');
for (const far of [1e6, 1e8, 1e12]) {
  const sets = [{ ...el, jdEpoch: J + far, elnum: 0 }, { ...el, jdEpoch: J + far + 1, elnum: 1 }, { ...el, jdEpoch: 1e308, jdEpochFrac: -1e308, elnum: 2 }, { ...el, elnum: 9 }];
  const t0 = Date.now(); const h = historyOf(sets); console.log(far, JSON.stringify({ newest: h.newest, used: h.used, left: h.left }), Date.now() - t0, 'ms');
}
}
