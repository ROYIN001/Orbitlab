const paths = {
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  next: 'm9 6 6 6-6 6',
  settings: 'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  path: 'M5 16C4 7 11 4 20 5m-6-3 6 3-4 5M2 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  play: 'M7 4 20 12 7 20Z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  check: 'm4 12 5 5L20 6',
  info: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v6M12 7v.5',
};

/** Draw the local SVG paths directly, including in the standalone dialog. */
export function lambertIcon(name: keyof typeof paths) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${name === 'play' || name === 'pause' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
