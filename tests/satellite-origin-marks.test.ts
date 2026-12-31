/**
 * What the marks beside the satellite builder's numbers are made of (S20
 * Phase 5, rulings U2 to U4), below the screen: a source's text cut into words
 * and links, an estimate no template explains, and the numbers the
 * requirements page set, as a kept design may hold them.
 */
import { describe, expect, it } from 'vitest';
import { addressesOf } from '../src/ui/build/satellite-origins';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { SATELLITE_FIELDS, designFromTemplate, fieldOrigin, valueAt, withValue } from '../src/design/satellite-model';
import { satelliteDesignProblems } from '../src/config/satellite-design';

describe('a source\'s text on the page', () => {
  it('has its addresses cut out whole, without the stop or the bracket after them', () => {
    const urls = (s: string): string[] => addressesOf(s).filter((p) => p.url).map((p) => p.text);
    expect(urls('A sheet (https://example.org/a_b.pdf), p. 2; and http://example.com/x?y=1.')).toEqual(['https://example.org/a_b.pdf', 'http://example.com/x?y=1']);
    expect(urls('No address here.')).toEqual([]);
    expect(addressesOf('https://example.org/a')).toEqual([{ text: 'https://example.org/a', url: true }]);
  });

  it('loses nothing of any satellite\'s sources, and every address in them opens', () => {
    for (const tpl of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) for (const source of Object.values(tpl.sources)) {
      const parts = addressesOf(source);
      expect(parts.map((p) => p.text).join('')).toBe(source);
      for (const p of parts) {
        if (p.url) expect(() => new URL(p.text), `${tpl.id}: ${p.text}`).not.toThrow();
        else expect(p.text, tpl.id).not.toMatch(/https?:/);
      }
    }
  });
});

describe('an estimate no template explains', () => {
  it('is a box left empty where the orbit needs none, this page\'s choice where it does, and a usual value where there is one', () => {
    const empty = { leftEmpty: 0, chosen: 0 };
    for (const tpl of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
      const d = designFromTemplate(tpl.id, 'x', 'x');
      for (const { path } of SATELLITE_FIELDS) {
        const o = fieldOrigin(d, path);
        if (o.kind !== 'estimate' || tpl.why?.[path]) continue;
        if (valueAt(d, path) !== undefined) { expect(o.why, `${tpl.id} ${path}`).toBe('typical'); continue; }
        if (path === 'propulsion.insertionDv') expect(o.why, `${tpl.id} ${path}`).toBe('leftEmpty');
        // the node, where the orbit is not sun-synchronous and so has a box for it
        if (path !== 'orbit.raan' || d.orbit.sso) continue;
        const why = d.orbit.inclination === 0 ? 'leftEmpty' : 'chosen';
        expect(o.why, `${tpl.id} ${path}`).toBe(why);
        empty[why]++;
      }
    }
    // over the equator, and on an orbit with a node that this page puts at 0°
    expect(empty.leftEmpty).toBeGreaterThan(0);
    expect(empty.chosen).toBeGreaterThan(0);
  });
});

describe('the numbers the requirements page set', () => {
  const d = { ...designFromTemplate('sentinel2', 'x', 'x'), required: { 'power.arrayArea': 6.5, 'orbit.inclination': 98.1234 } };

  it('are its own while they stand, to the 0.001° a sun-synchronous inclination is kept to', () => {
    expect(fieldOrigin(d, 'power.arrayArea').kind).not.toBe('required');
    const set = withValue(d, 'power.arrayArea', 6.5);
    expect(fieldOrigin(set, 'power.arrayArea')).toEqual({ kind: 'required' });
    const at = (inclination: number, sso: boolean) => fieldOrigin({ ...d, orbit: { ...d.orbit, sso, inclination } }, 'orbit.inclination').kind;
    expect(at(98.123, true)).toBe('required');
    expect(at(98.123, false)).not.toBe('required');
  });

  it('open again with a kept design, and a list that is no list of numbers is refused', () => {
    expect(satelliteDesignProblems(d)).toEqual([]);
    for (const required of [[], 'x', { a: null }, { a: { b: 1 } }, Object.fromEntries(Array.from({ length: 61 }, (_, i) => [`p${i}`, i]))]) {
      expect(satelliteDesignProblems({ ...d, required }).length, JSON.stringify(required).slice(0, 40)).toBeGreaterThan(0);
    }
  });
});
