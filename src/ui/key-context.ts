/**
 * AF-6 (M-LAUNCH-090): where a key is pressed. The app's modal dialogs (the
 * `Modal` class, `dialog.dialog`: Work, Profile, Data sources, Lifetime,
 * About, the camera plan, Help) own the keyboard while open; the non-modal
 * ones (the loop inspector, the Monte Carlo window) do not. Not `:modal`,
 * which Chrome 94 (D-40) does not know (src/render/webgl-renderer.ts `unseen`).
 */
export const modalOpen = (): boolean => !!document.querySelector('dialog.dialog[open]');

/** Where TORU's keys may act: in Engineer, on the launch, with no lessons page and no dialog over it. */
export interface ToruKeyContext { mode: string; section: string | null; lessonsPage: boolean; modalOpen: boolean }

export function toruKeysActive(c: ToruKeyContext): boolean {
  return c.mode === 'engineer' && c.section === 'launch' && !c.lessonsPage && !c.modalOpen;
}
