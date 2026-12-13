/** The Sky clock is a single UTC Julian date. Never derive it from a rounded readout. */
import { framesAt, type State } from '../astro/base/frames';
import { jd2, TT_MINUS_TAI, type Eop } from '../astro/base/time';
import { isoOf } from '../astro/tools/calendar';
import { stateViews, timeViews, toGcrf } from '../astro/tools/views';

export interface ViewRequest {
  kind: 'frames';
  jd: number;
  teme: State;
  eop: Eop;
}
export const SCALES = ['utc', 'ut1', 'tai', 'tt'] as const;

export function frameViews({ jd, teme, eop }: ViewRequest) {
  const utc = jd2(jd);
  const rotation = framesAt(utc, eop);
  const state = stateViews(toGcrf('teme', teme, rotation), rotation);
  const times = timeViews(utc, eop.dut1);
  const clocks = SCALES.map((key) => isoOf(times[key], 6));
  const offsets = [0, times.dut1, times.taiMinusUtc, times.taiMinusUtc + TT_MINUS_TAI];
  return { state, clocks, offsets };
}
export type ViewResult = ReturnType<typeof frameViews>;
