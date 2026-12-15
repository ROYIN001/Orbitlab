import { Modal } from '../dialogs';
import { getLang, t } from '../../i18n';
import { lambertTitle } from './oe5/title';
import { relativeTitle } from './oe6/title';

export function openLambert() {
  openExperiment('oe5', lambertTitle, String(new URL('./oe5/panel.ts', import.meta.url)));
}
export function openRelative() {
  openExperiment('oe6', relativeTitle, String(new URL('./oe6/panel.ts', import.meta.url)));
}

const attempts = { oe5: 0, oe6: 0 };
function openExperiment(key: keyof typeof attempts, titles: typeof lambertTitle, url: string) {
  const d = document.createElement('dialog');
  d.className = 'dialog ' + key;
  const modal = new Modal(d), lang = getLang(), title = titles[lang];
  d.setAttribute('aria-label', title);
  const closed = new AbortController();
  const body = d.querySelector<HTMLElement>('.dialog-body')!;
  document.body.append(d);
  modal.open();
  let timer: ReturnType<typeof setTimeout>;
  d.addEventListener('close', () => {
    clearTimeout(timer);
    closed.abort();
    d.remove();
  }, { once: true });
  async function load() {
    // The retry button disappears while the replacement chunk loads.
    if (body.contains(document.activeElement)) d.querySelector<HTMLButtonElement>('.dialog-close')?.focus();
    body.textContent = t('data.loading');
    const attempt = attempts[key];
    const address = attempt ? url + '?retry=' + attempt : url;
    try {
      const panel = await Promise.race([
        import(/* @vite-ignore */ address) as Promise<typeof import('./oe5/panel') | typeof import('./oe6/panel')>,
        new Promise<never>((_, reject) => { timer = setTimeout(reject, 30000); }),
      ]);
      if (d.open) panel.mount(body, lang, closed.signal, title);
    } catch {
      ++attempts[key];
      const retry = document.createElement('button');
      retry.textContent = t('sky.retry');
      retry.onclick = load;
      if (d.open) body.replaceChildren(t('data.failed', { reason: title }) + ' ', retry);
    } finally { clearTimeout(timer); }
  }
  void load();
}
