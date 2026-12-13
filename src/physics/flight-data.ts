/**
 * The data the flight flies (plan S20-WL, Task 2, item 5; answers 19.ข and 23.ข), apart from src/physics/flight-earth.ts
 * so that the page never loads it: the app's one Earth-orientation table (src/orbit/eop-table.ts) and the measured,
 * then forecast, solar indices built once from the bundled daily history (src/data/solar-daily.json) and the
 * space-weather snapshot (public/data/space-weather.json), 'expected' side. In tests these are the committed files;
 * on the site, the files the deploy refreshed before it built.
 *
 * Importing this module registers FLIGHT_DATA as the flights' default (`setDefaultEarthData`). It is imported where a
 * flight is flown: the flying workers, the page's own flights by a dynamic import, the test setup files and
 * tests/recheck-fixture-build.ts (Task 3, group (a)); never by a module the page's start load reaches.
 */
import { setDefaultEarthData, eopLastDay, type EarthData } from './flight-earth';
import { EOP_AS_OF, EOP_TABLE } from '../orbit/eop-table';
import { measuredActivity, type SolarDaily } from '../orbit/solar-series';
import type { SpaceWeather } from '../provider/space-weather';
import SOLAR from '../data/solar-daily.json';
import SPACE_WEATHER from '../../public/data/space-weather.json';

const measured = measuredActivity(SOLAR as SolarDaily, SPACE_WEATHER.data as unknown as SpaceWeather, 'expected');

/** The flight's data: the table, the day's indices, and what a result records of them. */
export const FLIGHT_DATA: EarthData = {
  eop: EOP_TABLE,
  activity: measured.series,
  record: {
    eopAsOf: EOP_AS_OF,
    eopLastDay: eopLastDay(EOP_TABLE),
    activityLastMeasured: measured.measuredTo,
    spaceWeatherAsOf: SPACE_WEATHER.asOf,
  },
};

setDefaultEarthData(FLIGHT_DATA);
