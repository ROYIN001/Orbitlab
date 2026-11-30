/**
 * AF-5 (M-LAUNCH-089, WCAG 2.5.3 "label in name"): which elements with a
 * tooltip (`data-i18n-title`) take their accessible name from it. Only those
 * that show no word of their own: an icon button, the warp select, the brand
 * mark. A button that shows a word of the dictionary (`data-i18n` on itself or
 * inside it) is named by that word, so a voice-control user can say what they
 * see; its tooltip becomes its description. One with a name of its own
 * (`data-i18n-aria-label`, `aria-labelledby`) keeps it.
 */
export interface TitledElement {
  hasAttribute(name: string): boolean;
  querySelector(selector: string): unknown;
}

export function namedByTitle(el: TitledElement): boolean {
  return !el.hasAttribute('data-i18n-aria-label') && !el.hasAttribute('aria-labelledby')
    && !el.hasAttribute('data-i18n') && !el.querySelector('[data-i18n]');
}
