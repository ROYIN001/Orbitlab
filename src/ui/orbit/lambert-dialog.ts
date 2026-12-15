import { Modal } from '../dialogs';
import { getLang, t } from '../../i18n';
import { lambertTitle } from './oe5/title';

let attempt = 0;
export function openLambert() {
  const d = document.createElement('dialog');
  d.className = 'dialog oe5';
  const modal = new Modal(d), lang = getLang(), title = lambertTitle[lang];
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
  const url = String(new URL('./oe5/panel.ts', import.meta.url));
  async function load() {
    body.textContent = t('data.loading');
    const address = attempt ? url + '?retry=' + attempt : url;
    try {
      const panel = await Promise.race([
        import(/* @vite-ignore */ address) as Promise<typeof import('./oe5/panel')>,
        new Promise<never>((_, reject) => { timer = setTimeout(reject, 30000); }),
      ]);
      if (d.open) panel.mount(body, lang, closed.signal, title);
    } catch {
      ++attempt;
      const retry = document.createElement('button');
      retry.textContent = t('sky.retry');
      retry.onclick = load;
      if (d.open) body.replaceChildren(t('data.failed', { reason: title }) + ' ', retry);
    } finally { clearTimeout(timer); }
  }
  void load();
}
