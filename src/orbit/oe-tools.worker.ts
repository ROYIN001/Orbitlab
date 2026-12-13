import { frameViews, type ViewRequest } from './oe-tools';

self.onmessage = ({ data }: MessageEvent<ViewRequest>) => {
  if (data.kind !== 'frames') throw new Error('Unknown Orbit tool');
  self.postMessage(frameViews(data));
};
