/** What the page needs of OE-9's lifetime from a history before its worker is loaded: the reasons a history is refused for. */
import type { DragOfHistory } from './drag-history';

type Refusal = Extract<DragOfHistory, { ok: false }>['reason'];
/** Every reason, once: the type refuses a name that is none, and one left out. */
const ALL = { few: 0, eccentric: 0, raised: 0, noise: 0, changed: 0, latest: 0, range: 0 } satisfies Record<Refusal, 0>;
export const HISTORY_REFUSALS = Object.keys(ALL) as Refusal[];
