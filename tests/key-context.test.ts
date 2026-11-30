/** AF-6 (M-LAUNCH-090): TORU's keys act only in Engineer, on the launch, with no lessons page and no dialog. */
import { describe, expect, it } from 'vitest';
import { toruKeysActive } from '../src/ui/key-context';

describe('where TORU takes its keys (AF-6, M-LAUNCH-090)', () => {
  const base = { mode: 'engineer', section: 'launch', lessonsPage: false, modalOpen: false };
  it('only in Engineer, in the launch section, with no lessons page and no modal open', () => {
    expect(toruKeysActive(base)).toBe(true);
    for (const mode of ['home', 'watch', 'explore']) expect(toruKeysActive({ ...base, mode }), mode).toBe(false);
    for (const section of ['orbit', 'build', 'structure']) expect(toruKeysActive({ ...base, section }), section).toBe(false);
    expect(toruKeysActive({ ...base, lessonsPage: true })).toBe(false);
    expect(toruKeysActive({ ...base, modalOpen: true })).toBe(false);
  });
});
