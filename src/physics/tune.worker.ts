// the flight's data, registered as this worker's default (plan S20-WL, group (a)): the worker flies it, the page does not load it
import './flight-data';
import { designSettings } from '../config/designed-ascent';
import { designAscent } from './ascent-design';
import { autotune } from './autotune';
import type { MissionConfig } from '../types';
import type { DesignReply, DesignRequest, TuneReply } from './tune-job';

const send = (reply: TuneReply | DesignReply): void => self.postMessage(reply);
self.onmessage = (event: MessageEvent<MissionConfig | DesignRequest>): void => {
  try {
    if ('design' in event.data) {
      const { config } = designAscent(event.data.design, flights => send({ type: 'progress', progress: flights }));
      send({ type: 'result', result: config && designSettings(config) });
      return;
    }
    const result = autotune(event.data, undefined, undefined, undefined,
      progress => send({ type: 'progress', progress }));
    send({ type: 'result', result });
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
