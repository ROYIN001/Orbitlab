/** Why online data could not be had, in the page's language (live test of 2026-12-23: the reason stayed in English). */
import { describe, expect, it } from 'vitest';
import { reasonText } from '../src/ui/online-reason';

const REASONS = [
  'no answer within 8 s', 'celestrak.org answered 403', 'celestrak.org answered 403; not asked again before 2026-12-23T22:00:00.000Z',
  'Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed', 'stations: not a list of element sets',
];

describe('the reason online data could not be had', () => {
  it('stays as the provider says it in English', () => {
    expect(REASONS.map((r) => reasonText(r, 'en'))).toEqual(REASONS);
  });

  it('is said in Thai and in Russian, keeping the source, the code, the seconds and the time', () => {
    expect(REASONS.map((r) => reasonText(r, 'th'))).toEqual([
      'ไม่ได้รับคำตอบภายใน 8 วินาที', 'celestrak.org ตอบกลับด้วยรหัส 403', expect.stringMatching(/^celestrak\.org ตอบกลับด้วยรหัส 403 ขอใหม่ได้หลัง 23 ธ\.ค\. 2569.* 22:00 UTC$/),
      'ติดต่อแหล่งข้อมูลไม่ได้', 'ติดต่อแหล่งข้อมูลไม่ได้', 'ติดต่อแหล่งข้อมูลไม่ได้', 'อ่านคำตอบไม่ได้',
    ]);
    expect(REASONS.map((r) => reasonText(r, 'ru'))).toEqual([
      'нет ответа за 8 с', 'celestrak.org ответил кодом 403', expect.stringMatching(/^celestrak\.org ответил кодом 403, новый запрос не раньше 23 дек\. 2026.* 22:00 UTC$/),
      'нет связи с источником', 'нет связи с источником', 'нет связи с источником', 'ответ не удалось прочитать',
    ]);
  });
});
