/**
 * The browser's part in the tests of the boxes that a student reads before a
 * launch, tests/turn-flown-ahead.test.ts and tests/fairing-in-the-list.test.ts:
 * as much of an element as those boxes use, and no more.
 */

export class Node {
  className = ''; value = ''; id = ''; type = ''; title = ''; disabled = false; hidden = false;
  readonly dataset: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly kids: (Node | string)[] = [];
  parent: Node | null = null;
  private readonly on: Record<string, (() => void)[]> = {};
  constructor(readonly tag: string) {}
  get classList() { const has = (): string[] => this.className.split(' ').filter(Boolean); return { contains: (c: string) => has().includes(c), add: (c: string) => { if (!has().includes(c)) this.className += ` ${c}`; }, remove: (c: string) => { this.className = has().filter((x) => x !== c).join(' '); } }; }
  get textContent(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); }
  set textContent(text: string) { this.replaceChildren(text); }
  get isConnected(): boolean { return this.tag === 'body' || !!this.parent?.isConnected; }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  addEventListener(what: string, run: () => void): void { (this.on[what] ??= []).push(run); }
  fire(what: string): void { for (const run of this.on[what] ?? []) run(); }
  focus(): void { /* nowhere to go */ }
  contains(n: Node | null): boolean { for (let at = n; at; at = at.parent) if (at === this) return true; return false; }
  private put(at: number, nodes: (Node | string)[]): void {
    for (const n of nodes.flatMap((x) => (x instanceof Node && x.tag === '#fragment' ? x.kids.splice(0) : [x]))) {
      if (n instanceof Node) { n.remove(); n.parent = this; }
      this.kids.splice(at++, 0, n);
    }
  }
  append(...nodes: (Node | string)[]): void { this.put(this.kids.length, nodes); }
  prepend(...nodes: (Node | string)[]): void { this.put(0, nodes); }
  remove(): void { if (this.parent) { this.parent.kids.splice(this.parent.kids.indexOf(this), 1); this.parent = null; } }
  replaceChildren(...nodes: (Node | string)[]): void { for (const k of this.kids.splice(0)) if (k instanceof Node) k.parent = null; this.append(...nodes); }
  replaceWith(n: Node): void { const p = this.parent!, at = p.kids.indexOf(this); this.remove(); p.put(at, [n]); }
  all(): Node[] { return this.kids.flatMap((k) => (k instanceof Node ? [k, ...k.all()] : [])); }
  /** `.class`, `[data-k="…"]` and a tag */
  querySelectorAll(sel: string): Node[] {
    const cls = /^\.([\w-]+)$/.exec(sel)?.[1], key = /^\[data-k="(.+)"\]$/.exec(sel)?.[1];
    return this.all().filter((n) => (cls ? n.classList.contains(cls) : key ? n.dataset.k === key : n.tag === sel));
  }
  querySelector(sel: string): Node | null { return this.querySelectorAll(sel)[0] ?? null; }
}
