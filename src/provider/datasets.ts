/**
 * The datasets the app can load (roadmap S04), each with its bundled
 * snapshot and, for online mode, where it comes from and how the answers
 * become the dataset: space weather (S04; R05's density model reads it), the
 * satellite catalogue (R02) and the Earth's orientation (P2.5, snapshot only:
 * its source cannot be read from a browser) and how much each object's element
 * sets scattered (S20 Phase 5, snapshot only: the build works it out);
 * launches (Launch Library 2) will join them.
 *
 * Online sources, as checked on 2026-09-26: NOAA SWPC, CelesTrak's GP JSON
 * and Launch Library 2 all answer `access-control-allow-origin: *`, so a
 * static page can read them directly. Space-Track is never a source: its user
 * agreement forbids redistribution, so its data only ever come in as a file
 * the user imports.
 */
import { SWPC_F107_URL, SWPC_FORECAST_URL, SWPC_KP_URL, SWPC_MONTHLY_URL, parseSwpc, validSpaceWeather, type SpaceWeather } from './space-weather';
import { SATELLITES_MIN_INTERVAL_MS, SATELLITE_URLS, mergeCelestrakGp, parseCelestrakGp, validSatelliteCatalog, type SatelliteCatalog } from './satellites';
import { validEarthOrientation, type EarthOrientation } from './earth-orientation';
import { validSetScatter, type SetScatter } from './set-scatter';

export interface DatasetSource {
  /** who publishes it */
  name: string;
  /** where a person can see it */
  url: string;
}

export interface DatasetDef<T> {
  id: string;
  /** the bundled snapshot, relative to the app's base (under `public/`) */
  snapshot: string;
  source: DatasetSource;
  /**
   * online: the URLs to fetch, and how their JSON answers, in that order,
   * become the dataset and its "data as of"; null for a dataset whose source a
   * browser cannot read, which comes from its snapshot in either mode
   */
  online: {
    urls: readonly string[];
    parse(answers: unknown[]): { data: T; asOf: string };
    /**
     * P2.5: the dataset from the answers that came, with the snapshot's part
     * for each that failed (null) — which parts those are; absent: one failed
     * answer is the whole snapshot
     */
    merge?(answers: readonly unknown[], snapshot: T): { data: T; asOf: string; parts: string[] };
  } | null;
  /** the dataset's data, from whichever side it came: checked, never trusted */
  valid(data: unknown): data is T;
  /**
   * online: ask the source no more often than this, ms — its answers (or its
   * refusal) are kept and used again until then (R02: CelesTrak's rule)
   */
  minIntervalMs?: number;
}

export interface DatasetTypes {
  spaceWeather: SpaceWeather;
  satellites: SatelliteCatalog;
  earthOrientation: EarthOrientation;
  setScatter: SetScatter;
}
export type DatasetId = keyof DatasetTypes;

export const DATASETS: { readonly [K in DatasetId]: DatasetDef<DatasetTypes[K]> } = {
  spaceWeather: {
    id: 'spaceWeather',
    snapshot: 'data/space-weather.json',
    source: { name: 'NOAA Space Weather Prediction Center', url: 'https://www.swpc.noaa.gov/' },
    online: {
      urls: [SWPC_F107_URL, SWPC_KP_URL, SWPC_MONTHLY_URL, SWPC_FORECAST_URL],
      parse: ([f107, kp, monthly, forecast]) => parseSwpc(f107, kp, monthly, forecast),
    },
    valid: validSpaceWeather,
  },
  satellites: {
    id: 'satellites',
    snapshot: 'data/satellites.json',
    source: { name: 'CelesTrak', url: 'https://celestrak.org/NORAD/elements/' },
    online: { urls: SATELLITE_URLS, parse: parseCelestrakGp, merge: mergeCelestrakGp },
    valid: validSatelliteCatalog,
    minIntervalMs: SATELLITES_MIN_INTERVAL_MS,
  },
  earthOrientation: {
    id: 'earthOrientation',
    snapshot: 'data/earth-orientation.json',
    source: { name: 'IERS Earth Orientation Center, Bulletin A (finals2000A)', url: 'https://datacenter.iers.org/' },
    // the IERS sends no cross-origin header: the scheduled build refreshes the snapshot instead
    online: null,
    valid: validEarthOrientation,
  },
  setScatter: {
    id: 'setScatter',
    snapshot: 'data/set-scatter.json',
    source: { name: 'Orbitlab, from CelesTrak\'s element sets', url: 'https://celestrak.org/NORAD/elements/' },
    // worked out by the scheduled build from the sets of its earlier builds
    online: null,
    valid: validSetScatter,
  },
};

export const DATASET_IDS = Object.keys(DATASETS) as DatasetId[];

/** Hosts the online datasets are fetched from: the service worker keeps their answers for when the network goes (S04). */
export const DATA_HOSTS: readonly string[] = [...new Set(DATASET_IDS.flatMap((id) => DATASETS[id].online?.urls.map((u) => new URL(u).hostname) ?? []))];
