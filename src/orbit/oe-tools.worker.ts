import { frameViews, type ViewRequest } from './oe-tools';
import { simulate, type PropagationRequest } from './oe-propagation';

self.onmessage = ({ data }: MessageEvent<ViewRequest | PropagationRequest>) => {
  if (data.kind === 'numerical') {
    self.postMessage(simulate(data, progress => self.postMessage({ progress })));
  } else if (data.kind === 'frames') {
    self.postMessage(frameViews(data));
  } else throw new Error('Unknown Orbit tool');
};
