import { compareRelative, type RelativeRequest } from './oe-relative';
import { finiteTransfer, type FiniteRequest } from './oe-finite';
import { searchRendezvous, type RendezvousRequest } from './oe-rendezvous';
import type { TransferRequest } from './oe-lambert';
import { experiment } from './oe-flight';
import { exchange, type ExchangeRequest } from './oe-exchange';
import { frameViews, type ViewRequest } from './oe-tools';
import { simulate, type PropagationRequest } from './oe-propagation';
import { carryUncertainty, type UncertaintyRequest } from './oe-uncertainty';
import { determineOrbit, exampleObservations, type DetermineRequest, type ExampleRequest } from './oe-determine';
import { lifeFromHistory, type HistoryLifeRequest } from './oe-history-life';

type Request = RelativeRequest | ViewRequest | PropagationRequest | ExchangeRequest | TransferRequest | RendezvousRequest | FiniteRequest | UncertaintyRequest | DetermineRequest | ExampleRequest | HistoryLifeRequest;
const progress = (progress: number) => self.postMessage({ progress });
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.kind === 'rendezvous') {
    self.postMessage(searchRendezvous(data, progress));
  } else if (data.kind === 'finite') {
    self.postMessage(finiteTransfer(data, progress));
  } else if (data.kind === 'relative') {
    self.postMessage(compareRelative(data));
  } else if (data.kind === 'lambert') {
    self.postMessage(experiment(data, progress));
  } else if (data.kind === 'exchange') {
    void exchange(data.request)
      .then(reply => self.postMessage(reply))
      .catch(() => self.postMessage({ error: { code: 'failed', line: 0 } }));
  } else if (data.kind === 'determine') {
    self.postMessage(determineOrbit(data));
  } else if (data.kind === 'observations') {
    self.postMessage(exampleObservations(data));
  } else if (data.kind === 'uncertainty') {
    self.postMessage(carryUncertainty(data, progress));
  } else if (data.kind === 'history-life') {
    self.postMessage(lifeFromHistory(data, progress));
  } else if (data.kind === 'numerical') {
    self.postMessage(simulate(data, progress));
  } else if (data.kind === 'frames') {
    self.postMessage(frameViews(data));
  } else throw new Error('Unknown Orbit tool');
};
