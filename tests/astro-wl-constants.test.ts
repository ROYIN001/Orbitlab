/**
 * The literal guard of W-L (plan S20-WL, Task 2, item 1; Task 1's case `astro-wl: constants`): the Earth's constants
 * that M-PHYSICS-015 makes single, and those a new copy would silently fork, may not gain a numeric literal in src/.
 *
 * For each value of the set, every numeric literal in src/ with that value is counted file by file, matched by value
 * (so `6_378_137`, `6378137` and `6.378137e6` are one), and each file's count must be at most the allowlist's. The
 * allowlist was built from the base commit's tree (ef375870), one entry per file with its count and the reason the
 * literal is there; W-L's item 1 and its deletions only lower the counts, and a file not in the list may hold none.
 * Each count is lowered to the tree's own as the code lowers it (an entry at 0 is removed): after Task 2, item 1 every
 * other entry equals today's count.
 * Units and epochs (86400, 2451545.0, 101325) are not in the set: they are not M-PHYSICS-015's.
 *
 * Literals are read with the repository's pinned TypeScript scanner, as tests/i18n.test.ts reads its dictionaries:
 * comments, strings and the text of template literals are not code, a template's substitutions are, and a slash
 * where an expression starts is a regular expression.
 */
import { describe, expect, it } from 'vitest';
import { createScanner, SyntaxKind } from 'typescript/unstable/ast';

const SRC = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** The set: the value, and the name it has where it is defined. */
const SET: readonly { value: number; name: string }[] = [
  { value: 6371e3, name: 'R_EARTH_MEAN' },
  { value: 9.80665, name: 'G0' },
  { value: 6378137, name: 'R_EARTH, WGS84_A' },
  { value: 3.986004418e14, name: 'MU_EARTH' },
  { value: 1.08262668e-3, name: 'J2_EARTH' },
  { value: 7.2921159e-5, name: 'OMEGA_EARTH' },
  { value: 1.32712440018e20, name: 'MU_SUN' },
  { value: 4.902800066e12, name: 'MU_MOON' },
];

interface Allowed { value: number; file: string; count: number; reason: string }

/** The base commit's literals of the set, file by file, each with its reason (ef375870). */
const ALLOWLIST: readonly Allowed[] = [
  // the definitions
  { value: 6371e3, file: 'src/physics/constants.ts', count: 1, reason: 'the definition of R_EARTH_MEAN' },
  { value: 9.80665, file: 'src/physics/constants.ts', count: 1, reason: 'the definition of G0' },
  { value: 6378137, file: 'src/physics/constants.ts', count: 1, reason: 'the definition of R_EARTH' },
  { value: 3.986004418e14, file: 'src/physics/constants.ts', count: 1, reason: 'the definition of MU_EARTH' },
  { value: 1.08262668e-3, file: 'src/physics/constants.ts', count: 1, reason: 'the definition of J2_EARTH' },
  { value: 7.2921159e-5, file: 'src/physics/constants.ts', count: 1, reason: 'the definition of OMEGA_EARTH' },
  { value: 6378137, file: 'src/astro/base/geodesy.ts', count: 1, reason: 'the base\'s WGS84_A: src/astro may not import src/physics (tests/architecture.test.ts)' },
  { value: 1.32712440018e20, file: 'src/physics/lunar/ephemeris.ts', count: 1, reason: 'the definition of MU_SUN' },
  { value: 4.902800066e12, file: 'src/physics/lunar/ephemeris.ts', count: 1, reason: 'the definition of MU_MOON' },
  // what Task 2, item 1 made single: src/orbit/sensors.ts and src/orbit/overflights.ts (6371e3), src/physics/atmosphere.ts
  // (9.80665) and src/orbit/applications.ts (6378137) held one literal each at the base commit and hold none since item 1
  // (Task 2's review, finding 1): their entries are gone, so a literal written there again goes red as in any other file
  // what W-L deletes
  { value: 6378137, file: 'src/physics/geodesy.ts', count: 1, reason: 'WGS84_A of the file W-L deletes after group (b)' },
  // out of scope (plan S20-WL, Task 2, item 1)
  { value: 1.32712440018e20, file: 'src/astro/propagate/core.ts', count: 1, reason: 'the propagator\'s Sun GM, kept with a test holding it equal ("2.ก" of 2026-11-29)' },
  { value: 4.902800066e12, file: 'src/astro/propagate/core.ts', count: 1, reason: 'the propagator\'s Moon GM, kept with a test holding it equal ("2.ก" of 2026-11-29)' },
  { value: 6378137, file: 'src/astro/propagate/core.ts', count: 1, reason: 'REENTRY_DATUM, the propagator\'s own: src/astro may not import src/physics' },
  { value: 6378137, file: 'src/astro/propagate/front.ts', count: 1, reason: 'R_HEIGHT, the propagator\'s own: src/astro may not import src/physics' },
  { value: 6378137, file: 'src/render/sky.ts', count: 1, reason: 'sunlitAt\'s default earthRadius (render/sky.ts:108)' },
  { value: 9.80665, file: 'src/physics/sim/return-guidance.ts', count: 1, reason: 'landingEngineCount\'s default g0, not in M-PHYSICS-015\'s list' },
  { value: 9.80665, file: 'src/ui/equations.ts', count: 1, reason: 'g0 shown in the equations panel\'s rocket-equation line' },
  { value: 7.2921159e-5, file: 'src/lessons/assessment/diagrams.ts', count: 1, reason: 'a placement diagram\'s own Earth rate, `we`: the constants with two values are left for later (§1.4)' },
];

/** Tokens after which a slash divides: an operand's end. A word divides too (`of / ox`), but for these keywords. */
const NOT_REGEX_AFTER = new Set<SyntaxKind>([
  SyntaxKind.NumericLiteral, SyntaxKind.BigIntLiteral, SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral,
  SyntaxKind.TemplateTail, SyntaxKind.RegularExpressionLiteral, SyntaxKind.CloseParenToken, SyntaxKind.CloseBracketToken,
  SyntaxKind.CloseBraceToken, SyntaxKind.PlusPlusToken, SyntaxKind.MinusMinusToken,
]);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'instanceof', 'in', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);

/** The values of the numeric literals of a TypeScript source, in order. */
function numericLiterals(source: string): number[] {
  const scanner = createScanner(true, undefined, source);
  const out: number[] = [];
  const braces: boolean[] = []; // true: the brace closes a template substitution
  let operandEnd = false, prevEnd = -1; // the token before ends an operand, and where it ends
  for (;;) {
    let kind = scanner.scan();
    if (kind === SyntaxKind.EndOfFile) break;
    if (kind === SyntaxKind.OpenBraceToken) braces.push(false);
    else if (kind === SyntaxKind.TemplateHead) braces.push(true);
    else if (kind === SyntaxKind.CloseBraceToken) {
      if (braces.pop() === true) {
        kind = scanner.reScanTemplateToken(false);
        if (kind === SyntaxKind.TemplateMiddle) braces.push(true);
      }
    } else if ((kind === SyntaxKind.SlashToken || kind === SyntaxKind.SlashEqualsToken) && !operandEnd) {
      kind = scanner.reScanSlashToken();
    }
    if (kind === SyntaxKind.NumericLiteral) {
      const v = Number(scanner.getTokenText().replace(/_/g, ''));
      if (Number.isNaN(v)) throw new Error(`unread numeric literal ${scanner.getTokenText()}`);
      out.push(v);
    }
    const text = scanner.getTokenText();
    // `x! / 2`: a `!` right after an operand is the non-null assertion, which ends the operand too
    operandEnd = NOT_REGEX_AFTER.has(kind) || (/^[#\w$]/.test(text) && !REGEX_AFTER_WORD.has(text))
      || (kind === SyntaxKind.ExclamationToken && operandEnd && scanner.getTokenStart() === prevEnd);
    prevEnd = scanner.getTokenEnd();
  }
  return out;
}

/** Each (value, file) whose count of literals exceeds the allowlist's. */
function overCounts(files: Record<string, string>): string[] {
  const out: string[] = [];
  for (const [path, source] of Object.entries(files)) {
    const file = path.replace(/^\.\.\//, '');
    const values = numericLiterals(source);
    for (const { value, name } of SET) {
      const n = values.filter((v) => v === value).length;
      if (n === 0) continue;
      const allowed = ALLOWLIST.find((a) => a.value === value && a.file === file)?.count ?? 0;
      if (n > allowed) out.push(`${file}: ${n} literal(s) of ${value} (${name}), at most ${allowed} allowed`);
    }
  }
  return out;
}

describe('astro-wl: constants', () => {
  it('reads every spelling of a value, and only code', () => {
    expect(numericLiterals('const a = 6_378_137, b = 6378137, c = 6.378137e6, d = 6378137.0;')).toEqual([6378137, 6378137, 6378137, 6378137]);
    expect(numericLiterals('const r = 6371e3 + 6371000 + 6.371e6;')).toEqual([6371e3, 6371e3, 6371e3]);
    expect(numericLiterals([
      '// 6371e3 in a comment', '/* 9.80665 */', 'const s = "6378137";', 'const t = `g0 = 9.80665 and ${9.80665} and ${f({ k: 6371e3 })} done`;',
      'const re = /6378137/g, q = x / 2 / 3;', 'const u = `${a}${`${7.2921159e-5}`}`;',
      'const v = of / 4, w = y! / 5, z = !/6371e3/.test(s), k = f(a) / 6;', 'if (b) { return /9.80665/; }',
    ].join('\n'))).toEqual([9.80665, 6371e3, 2, 3, 7.2921159e-5, 4, 5, 6]);
  });

  it('fails when 6371e3 is written as a new literal', () => {
    expect(overCounts({ '../src/physics/new-copy.ts': 'export const R = 6371e3;' })).toEqual([
      'src/physics/new-copy.ts: 1 literal(s) of 6371000 (R_EARTH_MEAN), at most 0 allowed',
    ]);
    // a file item 1 brought to 0 is held at 0 (Task 2's review, finding 1)
    for (const file of ['src/orbit/sensors.ts', 'src/orbit/overflights.ts', 'src/physics/atmosphere.ts', 'src/orbit/applications.ts']) {
      expect(overCounts({ [`../${file}`]: 'const R_MEAN = 6371e3;' }), file).toEqual([
        `${file}: 1 literal(s) of 6371000 (R_EARTH_MEAN), at most 0 allowed`,
      ]);
    }
    expect(overCounts({ '../src/orbit/sensors.ts': 'const R_MEAN = 6371e3;\nconst R2 = 6.371e6;' })).toHaveLength(1);
    expect(overCounts({ '../src/physics/atmosphere.ts': 'const G0 = 9.80665;' })).toHaveLength(1);
    expect(overCounts({ '../src/orbit/applications.ts': 'const WGS84 = { a: 6378137, f: 1 / 298.257223563 };' })).toHaveLength(1);
  });

  it('every allowlist entry is a value of the set and says why', () => {
    for (const a of ALLOWLIST) {
      expect(SET.some((s) => s.value === a.value), `${a.file} ${a.value}`).toBe(true);
      expect(a.count).toBeGreaterThan(0);
      expect(a.reason.length).toBeGreaterThan(10);
    }
    expect(new Set(ALLOWLIST.map((a) => `${a.value} ${a.file}`)).size).toBe(ALLOWLIST.length);
  });

  it('src/ holds no more literals of the set than the base commit did, file by file', () => {
    expect(Object.keys(SRC).length).toBeGreaterThan(500);
    expect(overCounts(SRC)).toEqual([]);
  });
});
