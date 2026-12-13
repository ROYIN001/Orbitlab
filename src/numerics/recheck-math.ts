import { sin, cos } from './trig';
import { asin, acos, atan, atan2 } from './inverse';
import { exp, log } from './log-exp';
import { pow } from './pow';

/**
 * T02 compares the raw simulation time and remaining Δv across engines.
 * Use the same binary64 operations as the reference runtime (Node 22.23.3)
 * in both engines. Inherit constants and ordinary operations such as sqrt.
 */
export const recheckMath: Math = Object.freeze(Object.assign(Object.create(Math), {
  sin, cos, asin, acos, atan, atan2, exp, log, pow,
}));
