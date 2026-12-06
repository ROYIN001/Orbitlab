// Pre-check C, part C: the prelaunch clock as suggestedDt and stepPrelaunch advance it (arithmetic only, no flight):
// from T-10 s, ticks of `tick` s, the pending clamp `gap > 1e-4 && gap < dt` landing on ignition0 (T-2.5 s, liquid first
// stage) and liftoff (T+0), actions fired when due <= t + 1e-9. Prints the step end at which the liftoff action fires.
for (const tick of [0.1, 0.01]) {
  let t = -10;
  const pending = [-2.5, 0];
  let n = 0, lastEnd = NaN;
  while (pending.length && n < 1e6) {
    let dt = tick;
    const gap = pending[0] - t;
    if (gap > 1e-4 && gap < dt) dt = gap;
    t = t + dt; n++;
    while (pending.length && pending[0] <= t + 1e-9) { if (pending[0] === 0) lastEnd = t; pending.shift(); }
  }
  console.log(`tick ${tick}: liftoff action fires at the step end t = ${lastEnd.toExponential(4)} (${n} steps); release test s.t >= 0 ${lastEnd >= 0 ? 'passes there' : 'fails there: release one tick later'}`);
}
