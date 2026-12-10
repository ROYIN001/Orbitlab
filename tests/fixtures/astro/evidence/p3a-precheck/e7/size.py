"""Point 10: the size of the Python mock, by part, as a guide to the size of the TypeScript module.
Counted: lines that are not blank, not a comment, not inside a docstring, and do not mention a WRONG switch."""
import ast, sys
from pathlib import Path
src = (Path(__file__).resolve().parent / 'mock_odm.py').read_text()
lines = src.splitlines()
doc = set()
tree = ast.parse(src)
for node in ast.walk(tree):
    if isinstance(node, (ast.FunctionDef, ast.ClassDef, ast.Module)) and ast.get_docstring(node, clean=False) is not None:
        d = node.body[0]; doc.update(range(d.lineno, d.end_lineno + 1))
counted = lambda i: lines[i - 1].strip() and not lines[i - 1].strip().startswith('#') and i not in doc and 'WRONG' not in lines[i - 1]
parts, start, name = [], 1, 'head (imports, error class)'
for i, l in enumerate(lines, 1):
    if l.startswith('# ------'):
        parts.append((name, start, i - 1)); start, name = i, l.strip('# -').strip()
parts.append((name, start, len(lines)))
REPO_MEAN, TYPES, INTERFACE = 40, 1.2, 45
total = chars = est = 0
for name, a, b in parts:
    idx = [i for i in range(a, b + 1) if counted(i)]
    n, c = len(idx), sum(len(lines[i - 1].strip()) for i in idx); total += n; chars += c
    ts = 0 if 'epochs' in name else round(c * TYPES / REPO_MEAN); est += ts
    print(f'{n:4d} lines, {c:5d} characters of code, about {ts:3d} lines of TypeScript  {name}' + ('  (E-0\'s functions in the product: not counted)' if 'epochs' in name else ''))
print(f'{total:4d} lines, {chars:5d} characters in all (mean {chars / total:.0f} characters a line)')
print(f'estimate for TypeScript: characters of code x {TYPES} (type annotations, braces) / {REPO_MEAN} (the mean code line of the repository\'s base modules: time.ts 38.6, frames.ts 41.1, '
      f'kepler.ts 38.9, geodesy.ts 40.9 characters), plus {INTERFACE} lines of interface declarations: about {est + INTERFACE} source lines')
funcs = [n.name for n in tree.body if isinstance(n, ast.FunctionDef)]
print(f'{len(funcs)} functions: {", ".join(funcs)}')
