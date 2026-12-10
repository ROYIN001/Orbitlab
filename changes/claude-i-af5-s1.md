## CHANGELOG

- Accessibility (AF-5, M-LAUNCH-089): the Cinematic, Live, Abort and Setup buttons are now named by the word they show, in all three languages, so voice control can press them by that word (WCAG 2.5.3); their tooltip becomes their description. Setup keeps its name where the layout hides its word.

## PROGRESS

| AF-5 (M-LAUNCH-089, outside waves) | Merged, waiting for publish (PR #284, CI run 46311522029 on `46d3e09f`) | `src/ui/accessible-name.ts` `namedByTitle()`; `src/main.ts` copies the tooltip onto `aria-label` only for icon-only elements (brand, frames, glow, fullscreen, prev, play, skip, warp select); `#btn-setup` takes `aria-labelledby` on its word, hidden at 1180 px and narrower. Unit: `tests/accessible-names.test.ts` 5 cases over `index.html` and the dictionaries, 3 failing under today's rule. New journey `af5-button-names`: 15 failures before the fix, passed with it (41.5 s); `r2-flight-shell` passed. Accessible names change: shown to the owner. Typecheck, build, budget clean; no ceiling changed | [report](reports/AF-5-button-names.md) |
