/**
 * Work out how much each object's own element sets scattered over the last
 * month (S20 Phase 5, topic 7) and write it to public/data/set-scatter.json:
 *
 *   GITHUB_TOKEN=… npm run scatter        after `npm run snapshots`
 *
 * No history of element sets is kept anywhere on purpose. Every build of the
 * site stays for 90 days as the workflow artifact `pages-dist`, with the
 * catalogue of its moment in data/satellites.json; this reads that one file
 * out of the builds of the last weeks (by HTTP ranges, not the whole build),
 * adds the catalogue now in public/data/, and lets src/orbit/set-scatter.ts
 * compare each object's sets. Only the factors are written. CelesTrak is not
 * asked for anything. The weeks before the last month are read as well, for a
 * time in which few new sets came (3 to 23 November 2026).
 *
 * Without a token, with too few builds or factors (`FEWEST_FACTORS`), or when
 * GitHub cannot be read, the file already there stays and the run goes on,
 * with a warning; the app gives an object without a factor, or with one of
 * other months, the usual growth. tests/verification/refresh-scatter.test.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { readZipEntry } from './zip-entry.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** The snapshots' folder: the repo's own, or another for the test. */
const DATA = process.env.SCATTER_DATA ?? `${root}public/data`;
const FILE = 'data/satellites.json', OUT = `${DATA}/set-scatter.json`;
/** Builds looked back over, days (each object wants 30 days of sets up to its own last); the last of them at most one in five hours, those before at most one a day; and the fewest that say anything. */
const DAYS = 64, RECENT = 34, APART = 5 * 3600e3, APART_BEFORE = 22 * 3600e3, FEWEST = 20;
const repo = process.env.GITHUB_REPOSITORY ?? 'ROYIN001/Orbitlab';

/** A warning on the run's page, on one line whatever the message holds. */
const warn = (text: string): void => console.log(`::warning::setScatter: ${text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}`);

type OmmRecord = Record<string, unknown> & { NORAD_CAT_ID: number; EPOCH: string };
interface Artifact { id: number; created_at: string; expired: boolean; workflow_run: { head_branch: string; head_repository_id: number; repository_id: number } | null }

async function api(path: string, token: string, redirect: 'follow' | 'manual' = 'follow'): Promise<Response> {
  const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    redirect, signal: AbortSignal.timeout(60_000),
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'orbitlab-build' },
  });
  if (!res.ok && res.status !== 302) throw new Error(`GitHub answered ${res.status} for ${path}`);
  return res;
}

/** The builds of main in the last weeks, newest first, thinned. */
async function builds(token: string, now: number): Promise<Artifact[]> {
  const out: Artifact[] = [];
  let next = Infinity;
  for (let page = 1; page <= 20; page++) {
    const { artifacts } = await (await api(`actions/artifacts?name=pages-dist&per_page=100&page=${page}`, token)).json() as { artifacts: Artifact[] };
    for (const a of [...artifacts].sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at))) {
      const at = Date.parse(a.created_at), apart = at < now - RECENT * 864e5 ? APART_BEFORE : APART;
      // a pull request from a fork can bring an artifact of this name, from a branch of its own called main
      if (a.expired || !a.workflow_run || a.workflow_run.head_branch !== 'main' || a.workflow_run.head_repository_id !== a.workflow_run.repository_id || at < now - DAYS * 864e5 || at > next - apart) continue;
      out.push(a); next = at;
    }
    if (artifacts.length < 100 || Date.parse(artifacts.at(-1)!.created_at) < now - DAYS * 864e5) break;
  }
  return out;
}

const recordsOf = (json: string): OmmRecord[] =>
  (JSON.parse(json) as { data: { groups: { sets: OmmRecord[] }[] } }).data.groups.flatMap((g) => g.sets);

async function run(): Promise<string> {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  if (!token) throw new Error('no GITHUB_TOKEN to read earlier builds with');
  const histories = new Map<number, Map<string, OmmRecord>>();
  const add = (sets: OmmRecord[]): void => {
    for (const r of sets) {
      let h = histories.get(r.NORAD_CAT_ID);
      if (!h) histories.set(r.NORAD_CAT_ID, h = new Map());
      h.set(r.EPOCH, r);
    }
  };
  const list = await builds(token, Date.now());
  const got: OmmRecord[][] = [];
  let failed = '';
  // four at a time
  await Promise.all([0, 1, 2, 3].map(async (k) => {
    for (let i = k; i < list.length; i += 4) {
      try {
        const url = (await api(`actions/artifacts/${list[i].id}/zip`, token, 'manual')).headers.get('location');
        if (!url) throw new Error('no address for the build');
        got[i] = recordsOf(await readZipEntry(url, FILE));
      } catch (error) { failed = error instanceof Error ? error.message : String(error); }
    }
  }));
  const read = got.filter(Boolean).length, short = `${read} of ${list.length} earlier builds could be read${failed && ` (${failed})`}`;
  if (read < FEWEST) throw new Error(`only ${short}`);
  if (read < list.length) warn(`only ${short}`);
  // oldest first: of two sets of one epoch the later build's stands
  for (const sets of got.reverse()) if (sets) add(sets);
  add(recordsOf(readFileSync(`${DATA}/satellites.json`, 'utf8')));

  const server = await createServer({ root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } });
  try {
    const { elementsFromRecord } = await server.ssrLoadModule('/src/orbit/omm.ts') as typeof import('../src/orbit/omm.ts');
    const { HISTORY_DAYS, scatterTable } = await server.ssrLoadModule('/src/orbit/set-scatter.ts') as typeof import('../src/orbit/set-scatter.ts');
    const { FEWEST_FACTORS, validSetScatter } = await server.ssrLoadModule('/src/provider/set-scatter.ts') as typeof import('../src/provider/set-scatter.ts');
    const epochs = [...histories.values()].flatMap((h) => [...h.keys()]).sort();
    const factors = scatterTable(new Map([...histories].map(([num, h]) => [num, [...h.values()].map((r) => elementsFromRecord(r))])));
    const count = Object.keys(factors).length;
    if (count < FEWEST_FACTORS) throw new Error(`factors for only ${count} of ${histories.size} objects`);
    if (count < histories.size / 2) warn(`factors for only ${count} of ${histories.size} objects`);
    // a set can be dated ahead of its build; the factors are not to be taken for another month's by it
    const data = { to: new Date(Math.min(Date.parse(`${epochs.at(-1)!.slice(0, 19)}Z`), Date.now())).toISOString(), days: HISTORY_DAYS, factors };
    if (!validSetScatter(data)) throw new Error('the factors do not pass their own check');
    const snapshot = {
      format: 'orbitlab.snapshot', version: 1, dataset: 'setScatter', asOf: data.to, fetched: new Date().toISOString(),
      source: { name: 'Orbitlab, from CelesTrak\'s element sets', url: 'https://celestrak.org/NORAD/elements/' }, data,
    };
    writeFileSync(OUT, `${JSON.stringify(snapshot)}\n`);
    return `${count} of ${histories.size} objects, from ${epochs.length} element sets in ${read} builds, to ${data.to}`;
  } finally {
    await server.close();
  }
}

try {
  console.log(`setScatter: ${await run()}`);
} catch (error) {
  warn(`kept the snapshot already in public/data/ (${error instanceof Error ? error.message : String(error)})`);
}
