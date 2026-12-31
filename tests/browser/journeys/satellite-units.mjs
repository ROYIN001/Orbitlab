/**
 * How the satellite pages write their numbers and what they say of the
 * drawing (S20 Phase 5, the owner's "go on mending" of 31 December 2026,
 * rulings U11 and U1).
 *
 * - NO NUMBER PARTS FROM ITS UNIT at a line's end, nor a Thai unit in its
 *   middle ("3.2 กิโล | วัตต์"), at any width of a phone: the texts, the
 *   captions under the diagrams ("40 586 | км") and the launch verdict
 *   ("7 430 | кг"). Where a line ends depends on what else is on the page, so
 *   each page is read at every few pixels from 320 to 460.
 * - ONE FORM: subscripts, not bare underscores (P_t, E_b), "15 лет" in the
 *   Russian life box, and one figure for the revolution in the caption and in
 *   the table.
 * - THE DRAWING'S WORDS follow the satellite: wings that turn are drawn along
 *   the flight, and say so; of Galileo, Sentinel-2 and THEOS-2 also that this
 *   design takes the body to turn about the line to the Earth (an assumption:
 *   Sentinel-2's real wing turns about one axis and leans), which it does not
 *   of GOES-16. GOES-16's
 *   one wing is not "two equal wings", and nobody says of SMAP's three panels
 *   that nobody counts them.
 * - The bench's title stands at the top of its head on a wide screen, not at the
 *   foot of an empty box.
 */
import { BENCH, EXPLORE, pick, satTools, toLevel } from '../satellite-page.mjs';

export const timeoutMs = 300_000;

const UNITS = {
  th: ['กิโลวัตต์', 'วัตต์-ชั่วโมง', 'วัตต์', 'กม.', 'ตร.ม.', 'กก.', 'ซม.', 'มม.', 'ม./วินาที', 'ม.', 'นาที', 'นิวตัน', 'เมกะบิต/วินาที', 'กิกะบิต/วินาที', 'กิโลบิต/วินาที', 'dBHz', 'dB', '%'],
  ru: ['кВт', 'Вт·ч', 'Вт', 'км', 'м²', 'кг', 'см', 'мм', 'м/с', 'м', 'мин', 'Н', 'Мбит/с', 'Гбит/с', 'кбит/с', 'дБ', '%'],
};
const WIDTHS = Array.from({ length: 21 }, (_, i) => 320 + 7 * i);

/** The page as it stands, at every width of a phone: what parts, and where. */
async function neverParts(t, app, lang, where) {
  const { page } = app, found = new Map();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    for (const text of await page.evaluate((u) => window.__sat.parted(u), UNITS[lang])) if (!found.has(text)) found.set(text, width);
  }
  t.check(found.size === 0, `${where} in ${lang}: ${found.size} numbers part from their units: ${[...found].slice(0, 5).map(([text, width]) => `"${text}" at ${width} px`).join(', ')}`);
}
const underscores = (page) => page.evaluate(() => window.__sat.texts().map((x) => x.text).filter((s) => /[A-Za-z]_[A-Za-z]/.test(s)).map((s) => s.slice(0, 60)));

export default async function satelliteUnits(t) {
  // Thai, on a phone
  const app = await t.open({ hash: '#/build/explore', lang: 'th', viewport: { width: 390, height: 844 }, touch: true });
  const { page } = app;
  if (!await toLevel(t, app, 'explore')) return;
  await satTools(app, 'th');
  for (const id of ['thaicom8', 'gistda-theos2', 'galileo']) {
    if (!await pick(t, app, id)) return;
    // the verdict that has numbers of its own in it
    if (id === 'galileo') {
      await page.selectOption(`${EXPLORE} [data-k="sx:flyVehicle"]`, 'soyuz21a');
      t.check(await t.until(() => page.evaluate((root) => /\d/.test(document.querySelector(`${root} .bsat-fly-verdict .status-text`)?.textContent ?? ''), EXPLORE), { timeoutMs: 20_000 }), 'Galileo on Soyuz-2.1a gets no verdict with a figure in it');
    }
    await neverParts(t, app, 'th', `Explore, ${id}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (!await pick(t, app, 'thaicom8')) return;
  const lap = (at) => page.evaluate((root) => [...new Set([...document.querySelectorAll(`${root} figcaption, ${root} .bsat-row`)].flatMap((n) => n.textContent.match(/1[,\s\u00a0\u202f]?43\d(?:\.\d+)?/g) ?? []))], at);
  const inTable = await lap(EXPLORE);
  if (!await toLevel(t, app, 'engineer')) return;
  const bare = [];
  for (const tab of ['power', 'attitude', 'radio']) {
    await page.click(`#bsb-tab-${tab}`);
    await page.waitForTimeout(200);
    if (tab === 'power') {
      const all = [...new Set([...inTable, ...await lap(BENCH)])];
      t.check(all.length === 1, `a revolution of Thaicom 8 is ${all.join(' and ')} minutes on the same pages`);
    }
    bare.push(...await underscores(page));
    await neverParts(t, app, 'th', `the bench's ${tab} tab, Thaicom 8`);
    await page.setViewportSize({ width: 390, height: 844 });
  }
  t.check(bare.length === 0, `names with a bare underscore: ${[...new Set(bare)].slice(0, 6).join(' | ')}`);
  app.checkErrors();
  await app.context.close();

  // Russian, on a phone
  const ru = await t.open({ hash: '#/build/explore', lang: 'ru', viewport: { width: 390, height: 844 }, touch: true });
  if (!await toLevel(t, ru, 'explore')) return;
  await satTools(ru, 'ru');
  if (!await pick(t, ru, 'gistda-theos2')) return;
  const life = await ru.page.evaluate((root) => window.__sat.squash(document.querySelector(`${root} [data-path="lifeYears"]`).closest('.bx-with-unit, label').textContent), EXPLORE);
  t.check(/(^|[^а-яё])лет($|[^а-яё])/i.test(life) && !/(^|\s)г\./.test(life), `the Russian life box is counted in "${life}", not in "лет"`);
  await ru.page.selectOption(`${EXPLORE} [data-k="sx:flyVehicle"]`, 'soyuz21a');
  await ru.page.waitForTimeout(500);
  await neverParts(t, ru, 'ru', 'Explore, gistda-theos2');
  await ru.page.setViewportSize({ width: 390, height: 844 });
  if (!await toLevel(t, ru, 'engineer')) return;
  await ru.page.click('#bsb-tab-radio');
  await ru.page.waitForTimeout(200);
  await neverParts(t, ru, 'ru', 'the bench\'s radio tab, gistda-theos2');
  ru.checkErrors();
  await ru.context.close();

  // English, on a wide screen: the head, and what the drawing says of itself
  const wide = await t.open({ hash: '#/build/explore', viewport: { width: 1440, height: 900 } });
  if (!await toLevel(t, wide, 'explore')) return;
  await satTools(wide, 'en');
  const says = async (id) => {
    if (!await toLevel(t, wide, 'explore') || !await pick(t, wide, id) || !await toLevel(t, wide, 'engineer')) return null;
    await wide.page.waitForTimeout(300);
    return wide.page.evaluate((root) => ({
      axes: window.__sat.squash(document.querySelector(`${root} .bsb-assumptions .axes`)?.textContent), all: window.__sat.squash(document.querySelector(`${root} .bsb-assumptions`)?.textContent),
      head: document.querySelector(`${root} .bsb-head`).getBoundingClientRect().top,
      title: document.querySelector(`${root} .bsb-head h1`)?.getBoundingClientRect().top ?? null, eyebrow: document.querySelector(`${root} .bsb-head .eyebrow`)?.getBoundingClientRect().top ?? null,
    }), BENCH);
  };
  const theos = await says('gistda-theos2'), goes = await says('goes16'), thai = await says('thaicom8');
  if (!t.check(theos && goes && thai, 'the bench does not say how it draws')) return;
  t.check(thai.axes && goes.axes === thai.axes && thai.axes !== theos.axes, `a wing about one axis is drawn along the flight and says the same axes as one that tracks: "${thai.axes}"`);
  t.check(/\bY\b/.test(thai.axes) && !/\+Y out of the page/i.test(thai.axes), `the axes sentence of a view along the flight: "${thai.axes}"`);
  t.check(!/two (equal )?wings/i.test(goes.all), `GOES-16 has one wing, and the drawing says "${/[^.]*two (equal )?wings[^.]*/i.exec(goes.all)?.[0]}"`);
  const body = /[^.]*\bturn[^.]*\bEarth\b[^.]*|[^.]*\bEarth\b[^.]*\bturn[^.]*/i;
  for (const id of ['gistda-theos2', 'galileo', 'sentinel2']) {
    const own = id === 'gistda-theos2' ? theos : await says(id);
    if (!t.check(own?.axes, `${id}: the bench does not say how it draws`)) continue;
    t.check(/\+Y\b/.test(own.axes) && !/\+Y out of the page/i.test(own.axes), `${id}'s wings turn, and the axes are those of a view from the side: "${own.axes}"`);
    t.check(/\btaken\b/i.test(body.exec(own.axes)?.[0] ?? ''), `${id}: the axes sentence does not say that the body is taken to turn about the line to the Earth too, as this design's assumption: "${own.axes}"`);
  }
  t.check(!body.test(thai.axes), `Thaicom 8's body does not turn, and the axes sentence says "${body.exec(thai.axes)?.[0]}"`);
  const smap = await says('smap');
  t.check(smap && !/nobody|no source/i.test(smap.all), `SMAP's sources count three panels, and the drawing says "${/[^.]*(nobody|no source)[^.]*/i.exec(smap?.all ?? '')?.[0]}"`);
  await wide.shot('bench-smap');
  await says('thaicom8');
  t.log(`the bench's head at ${thai.head.toFixed(0)} px, its first line at ${(thai.eyebrow ?? thai.title)?.toFixed(0)}, its title at ${thai.title?.toFixed(0)}`);
  t.check((thai.eyebrow ?? thai.title) - thai.head < 40, `the bench's title stands ${((thai.eyebrow ?? thai.title) - thai.head).toFixed(0)} px down its head at 1440 px`);
  await wide.shot('bench-head');
  wide.checkErrors();
}
