import { filesTitle } from './title';
import { runOrbitTool } from '../../../orbit/oe-tools-job';
import type { Catalogue, Results, Format, Prepared, ExchangeRequest } from '../../../orbit/oe-exchange';
import { downloadBlob, spreadsheetCsv } from '../../download';
import { labels } from './text';
import layout from './layout.html?raw';
import styles from './panel.css?inline';

type Host = Pick<typeof import('../../../i18n'), 't' | 'getLang'>;
type Reading = { files?: { catalogue: Catalogue; results: Results } };
type Key = keyof typeof labels;
const display = (s: string) => s.replace('T', ' ').replace(/\.000$/, '');
const active = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));

export function mount(root: HTMLElement, first: Reading, _capture: () => Reading, closed: AbortSignal, host: Host) {
  const { catalogue, results } = first.files!;
  const lang = { th: 0, en: 1, ru: 2 }[host.getLang()];
  const label = (k: Key) => labels[k][lang];
  // The template is packaged with the panel. File content and names are
  // assigned as text nodes, never interpolated into markup or file paths.
  root.innerHTML = layout;
  const style = document.createElement('style');
  style.textContent = styles;
  root.prepend(style);
  const el = <T extends HTMLElement = HTMLElement>(key: string) => root.querySelector<T>('[data-el="' + key + '"]')!;
  const kind = el<HTMLSelectElement>('kind'), model = el<HTMLSelectElement>('model');
  const index = el<HTMLInputElement>('index'), input = el<HTMLInputElement>('file');
  const include = el<HTMLInputElement>('include'), segments = el<HTMLSelectElement>('segment');
  const status = el('status'), preview = el('preview'), save = el('save');
  const formats = el('formats').querySelectorAll('button');
  const rows = results.orbit?.history.rows;
  root.querySelector('h2')!.textContent = filesTitle[host.getLang()];
  for (const n of root.querySelectorAll<HTMLElement>('[data-i]')) n.textContent = label(n.dataset.i as Key);
  for (const key of ['orbit', 'passes', 'over', 'near'] as const) {
    const option = new Option(label(key), key);
    option.disabled = !results[key];
    kind.add(option);
  }
  kind.selectedIndex = Array.from(kind.options).findIndex(opt => !opt.disabled);
  if (rows) {
    index.max = String(rows.length - 1);
    index.value = index.max;
    if (results.orbit?.deep) model.options[2].textContent = 'SDP4';
  }
  let reading = kind.selectedIndex === -1;
  let file: File | undefined, segment = 0, format: Format = 'oem';
  let job: AbortController | undefined;

  function clear() {
    job?.abort();
    job = undefined;
    save.onclick = null;
    el('result').hidden = el('source').hidden = el('group').hidden = true;
    for (const k of ['preview', 'filename', 'fileinfo', 'source', 'meta', 'notice']) el(k).replaceChildren();
  }
  closed.addEventListener('abort', () => { clear(); file = undefined; }, { once: true });

  function note(message: string, error = false) {
    status.hidden = false;
    status.textContent = message;
    status.classList.toggle('bad', error);
  }

  function show(r: Prepared, fmt: Format) {
    const b = document.createElement('b');
    b.textContent = label('source');
    el('source').replaceChildren(b, r.source);
    el('source').hidden = false;
    if (r.segments && r.segments > 1) {
      el('group').hidden = false;
      if (segments.length !== r.segments) {
        segments.replaceChildren();
        const options = document.createDocumentFragment();
        for (let i = 0; i < r.segments; i++) options.append(new Option((i + 1) + ' / ' + r.segments));
        segments.append(options);
      }
      segments.selectedIndex = segment;
    }
    el('icon').textContent = fmt.toUpperCase();
    el('filename').textContent = r.filename;
    el('fileinfo').textContent = r.details;
    for (const [k, value] of [['count', String(r.total)], ['start', display(r.first)], ['stop', display(r.last)]] as const) {
      if (k === 'stop' && r.first === r.last) continue;
      const item = document.createElement('span'), v = document.createElement('b');
      item.textContent = label(k);
      v.textContent = value;
      item.append(v);
      el('meta').append(item);
    }
    if (r.sample) {
      const table = document.createElement('table');
      for (const [i, row] of r.sample.entries()) {
        const tr = table.insertRow();
        for (const value of row) {
          const td = document.createElement(i ? 'td' : 'th');
          td.textContent = value;
          tr.append(td);
        }
      }
      preview.append(table);
    } else {
      for (const line of r.body.split(/\r?\n/, 30)) {
        const pos = line.indexOf(' = ');
        const key = document.createElement(line.startsWith('COMMENT') ? 'em' : 'i');
        key.textContent = pos > 0 ? line.slice(0, pos) : line;
        preview.append(key, pos > 0 ? line.slice(pos) : '', '\n');
      }
    }
    preview.scrollTop = preview.scrollLeft = 0;
    el('notice').textContent = label(reading ? 'subset' : fmt === 'csv' ? 'all' : 'digits');
    const blob = fmt === 'csv' ? new Blob([spreadsheetCsv(r.body)], { type: 'text/csv;charset=utf-8' })
      : new Blob([r.body], { type: 'text/plain;charset=utf-8' });
    el('size').textContent = (blob.size / 1000).toFixed(1) + ' kB';
    save.querySelector('span')!.textContent = label('save') + ' ' + fmt.toUpperCase();
    save.onclick = () => downloadBlob(blob, r.filename);
    status.hidden = true;
    el('result').hidden = false;
  }

  async function refresh() {
    clear();
    if (closed.aborted) return;
    const action = kind.value, orbit = !reading && action === 'orbit';
    const fmt = orbit ? format : 'csv';
    active(el('read'), reading);
    active(el('send'), !reading);
    el('controls').hidden = reading;
    el('importer').hidden = !reading;
    el('orbit').hidden = !orbit;
    el('event').hidden = orbit;
    el('hint').textContent = label(fmt);
    el('event').textContent = label('csv') + (rows ? '' : ' ' + label('missing'));
    formats.forEach(b => active(b, b.textContent!.toLowerCase() === fmt));
    el('pick').hidden = fmt !== 'opm';
    if (rows) {
      const time = display(rows[index.valueAsNumber].utc) + ' UTC';
      el('time').textContent = time;
      index.setAttribute('aria-valuetext', time);
    }
    el('picked').textContent = file?.name || '';
    el('clear').hidden = !file;
    const privateData = !!catalogue.upload && (catalogue.group === 'imported' || action === 'near');
    el('private').hidden = reading || !privateData;
    let request: ExchangeRequest['request'];
    if (reading) {
      if (!file) return note(label('empty'));
      if (file.size > 2 * 1024 * 1024) return note(label('limit'), true);
      request = { action: 'read', file, segment };
    } else {
      if (!action) return note(label('missing'));
      if (privateData && !include.checked) return note(label('consent'));
      const base = { catalogue: privateData ? catalogue : { ...catalogue, upload: undefined }, includeFile: include.checked };
      if (action === 'orbit' && results.orbit) {
        request = { ...base, action, result: results.orbit, model: model.selectedIndex, index: index.valueAsNumber, format: fmt };
      } else if (action === 'passes' && results.passes) request = { ...base, action, result: results.passes };
      else if (action === 'over' && results.over) request = { ...base, action, result: results.over };
      else if (action === 'near' && results.near) request = { ...base, action, result: results.near };
      else return note(label('missing'));
    }
    note(label('busy'));
    job = new AbortController();
    const { signal } = job;
    try {
      const reply = await runOrbitTool({ kind: 'exchange', request }, signal);
      if (signal.aborted) return;
      if ('error' in reply) {
        const { code, line } = reply.error;
        const key = code === 'not-an-odm' ? 'empty' : code === 'not-ascending' ? 'order'
          : code === 'id' || code === 'limit' || code === 'failed' ? code : 'bad';
        note(label(key) + (line ? '\n' + label('line') + ' ' + line + ' · ' + code : ''), true);
      } else show(reply, fmt);
    } catch { if (!signal.aborted) note(label('failed'), true); }
  }

  formats.forEach(b => { b.onclick = () => { format = b.textContent!.toLowerCase() as Format; void refresh(); }; });
  el('read').onclick = () => { reading = true; include.checked = false; void refresh(); };
  el('send').onclick = () => { reading = false; void refresh(); };
  kind.onchange = () => { include.checked = false; void refresh(); };
  model.onchange = include.onchange = index.oninput = refresh;
  segments.onchange = () => { segment = segments.selectedIndex; void refresh(); };
  function pick(value?: File) {
    file = value;
    segment = 0;
    input.value = '';
    void refresh();
  }
  input.onchange = () => { if (input.files?.length) pick(input.files[0]); };
  el('clear').onclick = () => pick();
  root.ondragover = e => e.preventDefault();
  root.ondrop = e => {
    e.preventDefault();
    if (reading && e.dataTransfer?.files.length) pick(e.dataTransfer.files[0]);
  };
  void refresh();
}
