import type { TransferRequest } from './oe-lambert';
import { experiment } from './oe-flight';
import { exchange, type ExchangeRequest } from './oe-exchange';
import { frameViews, type ViewRequest } from './oe-tools';
import { simulate, type PropagationRequest } from './oe-propagation';

self.onmessage = ({ data }: MessageEvent<ViewRequest | PropagationRequest | ExchangeRequest | TransferRequest>) => {
  if (data.kind === 'lambert') {
    self.postMessage(experiment(data, progress => self.postMessage({ progress })));
  } else if (data.kind === 'exchange') {
    void exchange(data.request)
      .then(reply => self.postMessage(reply))
      .catch(() => self.postMessage({ error: { code: 'failed', line: 0 } }));
  } else if (data.kind === 'numerical') {
    self.postMessage(simulate(data, progress => self.postMessage({ progress })));
  } else if (data.kind === 'frames') {
    self.postMessage(frameViews(data));
  } else throw new Error('Unknown Orbit tool');
};
