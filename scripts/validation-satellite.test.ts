import { it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { designFigures, designFromTemplate, satelliteChecks } from '../src/design/satellite-model';
import { designOrbit } from '../src/design/satellite-handoff';
import { designMissionDocument, designTargetOrbit } from '../src/design/satellite-launch';
import { parseMissionDocument } from '../src/config/mission-file';
import { defaultMissionState, missionConfigFromState } from '../src/lessons/config';
import { siteById } from '../src/data/sites';
import { vehicleById } from '../src/data/vehicles';
import { Simulation } from '../src/physics/simulation';
import { FlightRecorder } from '../src/replay/recorder';
import { DEG } from '../src/physics/constants';
import { julianDate, wrapPi } from '../src/physics/orbital';
import { nodeLocalTime } from '../src/orbit/kepler';
import { resolveTarget } from '../src/physics/mission';

// Run through scripts/validation-vitest.config.ts. The historical Stage 1
// measurements remain in docs/stage1-2026-10-02/satellite-evidence.json.
const outputDirectory = resolve(process.env.ORBITLAB_AUDIT_DIR ?? 'tests/browser/artifacts/validation');

it('records template budgets and the two D06 flights through payload separation', () => {
  const jd = 2461314.5; // 2026-10-01 00:00 UTC, matching docs/VALIDATION.md §9.
  const budgets = ['comsat', 'weather', 'science'].map((id) => {
    const design = designFromTemplate(id, `stage1-${id}`, id);
    const fig = designFigures(design, jd, { level: 'moderate' });
    return {
      template: id,
      inputs: { design, jd, activity: 'ECSS moderate' },
      outputs: { region: fig.orbit.region, dv: fig.dv, warnings: satelliteChecks(design, fig) },
      scientificAcceptance: 'A negative margin records a shortfall against the design requirements.',
    };
  });

  const cases = [
    { template: 'napa2', vehicle: 'electron', site: 'mahia' },
    { template: 'theos2', vehicle: 'vegac', site: 'kourou' },
  ];
  const flights = cases.map((c) => {
    const design = designFromTemplate(c.template, `stage1-${c.template}`, c.template);
    const from = new Date(Date.UTC(2026, 9, 1, 12));
    const doc = designMissionDocument(design, {
      vehicle: vehicleById(c.vehicle), siteId: c.site, from,
    });
    const parsed = parseMissionDocument(JSON.parse(JSON.stringify(doc)), defaultMissionState());
    expect(parsed.usable).toBe(true);
    expect(parsed.issues).toEqual([]);
    const cfg = missionConfigFromState(parsed.state);
    const sim = new Simulation(cfg, { headless: true });
    const rec = new FlightRecorder();
    rec.start(sim);
    let guard = 0;
    // Match tests/d06-satellite-launch.test.ts. Guidance can finish before the scheduled separation.
    while ((!sim.done || (sim.state.status === 'orbit' && !sim.state.payloadSeparated))
      && sim.state.t < 4 * 3600 && guard++ < 200_000) rec.advance(5, 1e9);
    if (rec.clock < sim.state.t) rec.advance(sim.state.t - rec.clock, 1e9);
    const last = rec.frames.at(-1)!;
    const separationTime = sim.events.find((e) => e.key === 'evt.payloadSep')?.t;
    const launchJd = julianDate(cfg.launchTime);
    const want = designOrbit(design.orbit, launchJd);
    const got = last.elements;
    const nodeError = wrapPi(got.raan - want.raan) / DEG;
    return {
      template: c.template,
      inputs: {
        design, from: from.toISOString(), vehicle: c.vehicle, site: c.site, mission: doc,
        launchTime: cfg.launchTime.toISOString(), launchJd,
        headless: true, recorderAdvanceSeconds: 5,
      },
      outputs: {
        status: sim.state.status,
        payloadSeparated: last.payloadSeparated,
        separationTime,
        recordedThrough: last.t,
        desired: {
          perigeeKm: design.orbit.perigee / 1e3,
          apogeeKm: design.orbit.apogee / 1e3,
          inclinationDegrees: want.i / DEG,
          nodeDegrees: want.raan / DEG,
          trueLocalTimeHours: design.orbit.ltan,
        },
        actual: {
          perigeeKm: got.periapsisAlt / 1e3,
          apogeeKm: got.apoapsisAlt / 1e3,
          inclinationDegrees: got.i / DEG,
          nodeDegrees: got.raan / DEG,
          trueLocalTimeHours: nodeLocalTime(got.raan, launchJd),
          massKg: last.mass,
        },
        errors: {
          perigeeKm: (got.periapsisAlt - design.orbit.perigee) / 1e3,
          apogeeKm: (got.apoapsisAlt - design.orbit.apogee) / 1e3,
          inclinationDegrees: (got.i - want.i) / DEG,
          uncorrectedNodeDegrees: nodeError,
        },
        existingTestBound: { apsidesKm: 30, inclinationDegrees: 0.3, nodeDegrees: 0.3 },
        uncorrectedNodeWithin03Degrees: Math.abs(nodeError) <= 0.3,
      },
      scientificAcceptance: 'D06 compares the flown node directly with the design at launch using true solar time.',
    };
  });

  // Compare the planners at identical instants, independently of the launch window and the flown errors.
  const napa = designFromTemplate('napa2', 'stage1-napa2', 'napa2');
  const target = designTargetOrbit(napa).orbit;
  const site = siteById('mahia');
  const compareNodes = (date: Date) => {
    const jd = julianDate(date);
    const designNode = designOrbit(napa.orbit, jd).raan;
    const launchNode = resolveTarget(target, site, date).raan;
    if (launchNode === null) throw new Error('NAPA-2 has no target node');
    return {
      input: { date: date.toISOString(), jd, ltanHours: napa.orbit.ltan },
      output: {
        designTrueSunNodeDegrees: designNode / DEG,
        launchTrueSunNodeDegrees: launchNode / DEG,
        launchMinusDesignDegrees: wrapPi(launchNode - designNode) / DEG,
        launchNodeAsTrueTimeHours: nodeLocalTime(launchNode, jd),
      },
    };
  };
  const directNode = compareNodes(new Date('2026-10-01T12:00:00Z'));
  const annual = Array.from({ length: 365 }, (_, day) => {
    const { input, output } = compareNodes(new Date(Date.UTC(2026, 0, 1 + day, 12)));
    return { date: input.date, minutes: output.launchMinusDesignDegrees * 4 };
  });
  const evidence = {
    head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    recordedAt: new Date().toISOString(),
    node: process.version,
    method: 'Current template budgets and D06 recorder flights. Build and Launch use true solar time.',
    budgets, flights, directNode,
    annualLaunchMinusDesignDailySamples: {
      min: annual.reduce((a, b) => a.minutes < b.minutes ? a : b),
      max: annual.reduce((a, b) => a.minutes > b.minutes ? a : b),
    },
  };
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(join(outputDirectory, 'satellite-evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  for (const { template, outputs } of flights) {
    expect(outputs.payloadSeparated, template).toBe(true);
    expect(outputs.recordedThrough, template).toBeGreaterThanOrEqual(outputs.separationTime ?? Infinity);
    expect(Number.isFinite(outputs.errors.uncorrectedNodeDegrees), template).toBe(true);
  }
}, 240_000);
