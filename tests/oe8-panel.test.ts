/**
 * OE-8's panel (docs/development/plan/S20-3B-OE8.md, section 9, "The panel and the journey"): the three languages'
 * texts, the reasons a table is refused in each, the entry label in Sky, and the distance and speed formats. The rules
 * of the words are held by tests/oe8.test.ts (T7, T9, T10) on src/ui/orbit/oe8/verdict.ts.
 */
import { describe, expect, it } from 'vitest';
import { REASONS } from '../src/orbit/oe-determine-data';
import { distance, speedOf } from '../src/ui/orbit/oe8/plot';
import { text } from '../src/ui/orbit/oe8/text';
import { determineTitle } from '../src/ui/orbit/oe8/title';
import type { VerdictKey } from '../src/ui/orbit/oe8/verdict';

const LANGUAGES = ['en', 'ru', 'th'];
const VERDICTS: VerdictKey[] = ['ok', 'small', 'unsettled', 'notOrbit', 'model', 'few', 'input'];

describe('OE-8 panel', () => {
  it('names the tool in Sky in the three languages', () => {
    expect(Object.keys(determineTitle).sort()).toEqual(LANGUAGES);
    expect(Object.values(determineTitle).every(s => s.trim().length > 0)).toBe(true);
    expect(determineTitle.en).toBe('Orbit from observations');
  });

  it('has every text in each of the three languages, with the same keys and no empty string', () => {
    expect(Object.keys(text).sort()).toEqual(LANGUAGES);
    const keys = Object.keys(text.en).sort();
    expect(keys.length).toBeGreaterThan(40);
    for (const words of Object.values(text)) {
      expect(Object.keys(words).sort()).toEqual(keys);
      for (const [key, value] of Object.entries(words) as [string, unknown][]) {
        const strings = typeof value === 'string' ? [value] : Array.isArray(value) ? value : Object.values(value as object);
        // The three axes are the one text that is a list; the reasons are the one that is a map.
        if (key === 'axes') expect(strings, key).toHaveLength(3);
        expect(strings.every(s => typeof s === 'string' && s.trim().length > 0), key).toBe(true);
      }
      for (const key of VERDICTS) expect(typeof words[key], key).toBe('string');
      expect(words.parse).toContain('{line}');
    }
  });

  it('gives each reason a table or a set is refused for, in each language, and no other', () => {
    for (const words of Object.values(text)) {
      expect(Object.keys(words.reasons).sort()).toEqual([...REASONS].sort());
    }
  });

  it('says the misfit in the owner\'s words', () => {
    expect(text.en.misfit).toBe('The residuals are much larger than the given 1σ (RMS over 2): data and model disagree, so the uncertainty shown is too small.');
    expect(text.ru.misfit).toBe('Невязки намного больше заданной 1σ (СКЗ более 2): данные и модель расходятся, поэтому показанная неопределённость занижена.');
    expect(text.th.misfit).toBe('ค่าคงเหลือใหญ่กว่าความคลาดเคลื่อนที่ให้มามาก (RMS เกิน 2) ข้อมูลกับแบบจำลองไม่เข้ากัน ความไม่แน่นอนที่แสดงจึงน้อยกว่าความจริง');
  });

  it('prints a distance with three or four figures, in metres under a kilometre, and a dash for no number', () => {
    expect([0, .172, 3.74, 66.3, 91, 99.96, 100, 107, 999.4, 999.96, 1000, 1547, 7295, 123456, 999999, 1e6, 1234567, 12345678].map(distance)).toEqual([
      '0.00 m', '0.172 m', '3.74 m', '66.3 m', '91.0 m', '100 m', '100.0 m', '107.0 m', '999.4 m', '1000 m', '1.000 km', '1.547 km', '7.295 km',
      '123.5 km', '1000 km', '1000 km', '1235 km', '12346 km',
    ]);
    expect([NaN, Infinity].map(distance)).toEqual(['–', '–']);
  });

  it('prints a speed with three figures, in mm/s under 1 m/s, and a dash for no number', () => {
    expect([0, 0.000123, 0.0262, 0.5, 0.9994, 1, 1.39, 5.6, 12.345, 556].map(speedOf)).toEqual([
      '0.00 mm/s', '0.123 mm/s', '26.2 mm/s', '500 mm/s', '999 mm/s', '1.00 m/s', '1.39 m/s', '5.60 m/s', '12.3 m/s', '556 m/s',
    ]);
    expect([NaN, -Infinity].map(speedOf)).toEqual(['–', '–']);
  });
});
