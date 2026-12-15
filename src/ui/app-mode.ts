import { workspaceStorage } from '../workspace/storage';
/**
 * Which face of the application is showing.
 *
 * One app, one scene, one simulation: a mode only decides how much of the
 * interface is on screen and who is driving. `home` is the landing page over
 * the live scene, `watch` is the lean-back launch viewer for someone with no
 * background in spaceflight, `explore` is the mission builder in its learning
 * layout and `engineer` is the full workspace (every guidance parameter, the
 * telemetry panel, 6-DOF controls).
 *
 * Since roadmap S01 the app has two axes (docs/ROADMAP-PART2-3.md): a
 * **section** — launch, orbit or build — and a **level** inside it — watch,
 * explore or engineer, the three non-home modes above. The launch simulator is
 * the launch section; the orbit section is its playground (O01 on), and the
 * build section is being built level by level (Phase 3). A route is
 * a section and a level, or the landing page, which belongs to no section.
 *
 * The route is carried in the URL hash (`#/launch/watch`), so every face can
 * be linked to and the browser's back button moves between them, and the last
 * section and level are remembered for the next visit. The addresses from
 * before the sections (`#/watch`, `#/explore`, `#/engineer`) still open —
 * as the launch section, and the address is rewritten to the new form.
 */
export type AppMode = 'home' | 'watch' | 'explore' | 'engineer';
export const APP_MODES: readonly AppMode[] = ['home', 'watch', 'explore', 'engineer'];

/** S01: the parts of the program; `structure`, the Structure & Assembly section (owner, 2026-11-09). */
export type AppSection = 'launch' | 'orbit' | 'build' | 'structure';
export const APP_SECTIONS: readonly AppSection[] = ['launch', 'orbit', 'build', 'structure'];

/** S01: the levels every section offers — the modes other than the landing page. */
export type AppLevel = Exclude<AppMode, 'home'>;
export const APP_LEVELS: readonly AppLevel[] = ['watch', 'explore', 'engineer'];

/**
 * A page inside a level with an address of its own (roadmap D07): the
 * requirements page at the Build section's Engineer level,
 * `#/build/engineer/requirements`, beside the satellite bench rather than a
 * seventh tab on it (six already fill a phone's width). Each page belongs to
 * one section and level (`APP_PAGES`), or to every level of its section (the
 * Structure section's models, `#/structure/explore/edusat`, and each model's
 * further activities, `#/structure/explore/edusat/assemble`: a page's name
 * may have two parts); any other rest of a hash is not a route.
 */
export type AppPage = 'requirements' | 'soyuz-st31' | 'soyuz-st31/assemble' | 'edusat' | 'edusat/assemble' | 'edusat/experiment' | 'cubesat' | 'cubesat/assemble' | 'cubesat/experiment';
export const APP_PAGES: Readonly<Record<AppPage, { section: AppSection; mode: AppLevel | null }>> = {
  requirements: { section: 'build', mode: 'engineer' },
  // the Structure section's models and their activities, at any level (null): the level is the depth the model is read at.
  // The section's own list of them is src/ui/structure/models/index.ts (`modelPages`); tests/structure-tree.test.ts holds the two equal.
  'soyuz-st31': { section: 'structure', mode: null },
  'soyuz-st31/assemble': { section: 'structure', mode: null },
  edusat: { section: 'structure', mode: null },
  'edusat/assemble': { section: 'structure', mode: null },
  'edusat/experiment': { section: 'structure', mode: null },
  cubesat: { section: 'structure', mode: null },
  'cubesat/assemble': { section: 'structure', mode: null },
  'cubesat/experiment': { section: 'structure', mode: null },
};

/** Where the app is: the landing page, or one level of one section (and a page inside it). */
export type AppRoute = { section: null; mode: 'home' } | { section: AppSection; mode: AppLevel; page?: AppPage };
export const HOME_ROUTE: AppRoute = { section: null, mode: 'home' };

/** The level a section opens at when nothing says otherwise. */
export const DEFAULT_LEVEL: AppLevel = 'explore';

export const MODE_STORAGE_KEY = 'orbitlab.mode';
export const SECTION_STORAGE_KEY = 'orbitlab.section';
export interface ModeStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

const isMode = (value: string | null | undefined): value is AppMode => APP_MODES.includes(value as AppMode);
const isLevel = (value: string | null | undefined): value is AppLevel => APP_LEVELS.includes(value as AppLevel);
const isSection = (value: string | null | undefined): value is AppSection => APP_SECTIONS.includes(value as AppSection);

export function route(section: AppSection, mode: AppLevel, page?: AppPage): AppRoute {
  return page ? { section, mode, page } : { section, mode };
}

const pageOf = (r: AppRoute): AppPage | null => (r.section === null ? null : r.page ?? null);

export function sameRoute(a: AppRoute, b: AppRoute): boolean {
  return a.section === b.section && a.mode === b.mode && pageOf(a) === pageOf(b);
}

const isPageOf = (name: string, section: AppSection, mode: AppLevel): name is AppPage =>
  Object.hasOwn(APP_PAGES, name) && APP_PAGES[name as AppPage].section === section
  && (APP_PAGES[name as AppPage].mode === null || APP_PAGES[name as AppPage].mode === mode);

/**
 * The route a location hash names, or null for any other hash.
 *
 * `#/<section>/<level>` and `#/home` are the canonical forms. Also accepted,
 * and rewritten by the caller to the canonical form (`hashForRoute`):
 * a missing slash (`#launch/watch`), any letter case, the pre-S01 addresses
 * `#/watch`, `#/explore` and `#/engineer` (the launch section), and a
 * section alone (`#/orbit`), which opens at `level` — the caller's last
 * level, else `DEFAULT_LEVEL`. A third part names a page of that level
 * (`APP_PAGES`, D07's `#/build/engineer/requirements`). Anything else — including the in-page anchors
 * the narrow layout uses (`#setup`, `#viewport`, `#telemetry`) — is not a
 * route and must leave the route alone.
 */
export function routeFromHash(hash: string, level: AppLevel = DEFAULT_LEVEL): AppRoute | null {
  const parts = hash.replace(/^#\/?/, '').toLowerCase().split('/');
  if (parts.length === 1) {
    const [name] = parts;
    if (name === 'home') return HOME_ROUTE;
    if (isLevel(name)) return route('launch', name); // the pre-S01 addresses
    if (isSection(name)) return route(name, level);
    return null;
  }
  if (parts.length === 2) {
    const [section, mode] = parts;
    if (isSection(section) && isLevel(mode)) return route(section, mode);
  }
  // D07: a page with an address of its own inside its level, `#/build/engineer/requirements`; a page's name may have
  // two parts (the Structure section's `edusat/assemble`)
  if (parts.length === 3 || parts.length === 4) {
    const [section, mode] = parts, page = parts.slice(2).join('/');
    if (isSection(section) && isLevel(mode) && isPageOf(page, section, mode)) return route(section, mode, page);
  }
  return null;
}

export function hashForRoute(r: AppRoute): string {
  return r.section === null ? '#/home' : `#/${r.section}/${r.mode}${r.page ? `/${r.page}` : ''}`;
}

/**
 * The route to open with: the hash wins, then the last section and level.
 *
 * The launch viewer is not restored: it needs a mission picked before it
 * shows anything, so a returning viewer lands on the home page, which leads
 * to it in one press, rather than on an empty viewer. The watch level of the
 * other sections has no such state, and is restored like any other.
 */
export function initialRoute(hash: string, store?: ModeStore): AppRoute {
  const stored = loadRoute(store);
  const fromHash = routeFromHash(hash, stored?.section ? stored.mode as AppLevel : DEFAULT_LEVEL);
  if (fromHash) return fromHash;
  if (!stored || stored.section === null) return HOME_ROUTE;
  if (stored.section === 'launch' && stored.mode === 'watch') return HOME_ROUTE;
  return stored;
}

/**
 * The route last shown, or null. A store written before S01 holds a mode
 * only, which was always the launch simulator's.
 */
export function loadRoute(store?: ModeStore): AppRoute | null {
  try {
    const s = store ?? workspaceStorage();
    const mode = s.getItem(MODE_STORAGE_KEY);
    if (!isMode(mode)) return null;
    if (mode === 'home') return HOME_ROUTE;
    const section = s.getItem(SECTION_STORAGE_KEY);
    return route(isSection(section) ? section : 'launch', mode);
  } catch { return null; }
}

export function saveRoute(r: AppRoute, store?: ModeStore): void {
  try {
    const s = store ?? workspaceStorage();
    s.setItem(MODE_STORAGE_KEY, r.mode);
    // the landing page belongs to no section: the last one is kept for the section links
    if (r.section !== null) s.setItem(SECTION_STORAGE_KEY, r.section);
  } catch { /* preference is optional */ }
}

/**
 * The launch simulator's own mode for a route. Another section covers the
 * launch scene the way the landing page does — nothing of the launch
 * workspace is on screen or takes keys — so to the launch simulator it is
 * the landing page.
 */
export function launchMode(r: AppRoute): AppMode {
  return r.section === 'launch' ? r.mode : 'home';
}

/** The mission builder's layout for a workspace mode. */
export function experienceForMode(mode: AppMode): 'learning' | 'advanced' | null {
  return mode === 'engineer' ? 'advanced' : mode === 'explore' ? 'learning' : null;
}
