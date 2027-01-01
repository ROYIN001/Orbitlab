/** The flight readiness review of src/design/readiness.ts in a worker (src/ui/build/readiness-job.ts), and a mission flown ahead to its end (src/ui/build/missions-ahead.ts). */
// the flight's data, registered as this worker's default (plan S20-WL, group (a)): the worker flies it, the page does not load it
import '../../physics/flight-data';
import { flyMissionAhead } from '../../config/mission-ahead';
import { vehicleById } from '../../data/vehicles';
import { assessReadiness } from '../../design/readiness-core';
import type { AheadReply, AheadRequest, ReadinessReply, ReadinessRequest } from './readiness-job';

const send = (reply: ReadinessReply | AheadReply): void => self.postMessage(reply);
self.onmessage = (event: MessageEvent<ReadinessRequest | AheadRequest>): void => {
  const { id } = event.data;
  try {
    if ('ahead' in event.data) { send({ id, type: 'ahead', end: flyMissionAhead(event.data.ahead) }); return; }
    const { vehicleId, spec, mission } = event.data;
    const vehicle = vehicleId !== undefined ? vehicleById(vehicleId) : spec!;
    send({ id, type: 'result', result: assessReadiness(vehicle, mission) });
  } catch (error) {
    send({ id, type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
