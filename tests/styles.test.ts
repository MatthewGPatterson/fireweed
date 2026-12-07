import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * Most screens load the first time they're opened (src/router.tsx), and each brings only the stylesheets its own
 * imports reach, on top of the main bundle's. A class a screen uses that's styled only in another screen's stylesheet
 * shows unstyled until that other screen has been opened. This finds those classes, reading the source the way the
 * build splits it: static imports are followed, `import()` isn't.
 */

const SRC = join(process.cwd(), 'src');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const files = walk(SRC);
const text = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));

/** A relative import's file, trying the extensions the source leaves off. */
function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = join(dirname(from), spec);
  return [base, `${base}.tsx`, `${base}.ts`].find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

const STATIC_IMPORT = /^\s*import\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/gm;

function imports(file: string): string[] {
  if (!/\.tsx?$/.test(file)) return [];
  return [...text.get(file)!.matchAll(STATIC_IMPORT)].map((m) => resolve(file, m[1]!)).filter((p): p is string => p !== null);
}

/** Every file a module brings in through static imports, itself included. */
function reach(file: string): Set<string> {
  const seen = new Set<string>();
  const stack = [file];
  while (stack.length) {
    const f = stack.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    stack.push(...imports(f));
  }
  return seen;
}

/** Class names a stylesheet's selectors mention. */
function styled(css: string): Set<string> {
  const names = new Set<string>();
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selector = ''] of bare.matchAll(/([^{}]+)\{/g)) {
    if (selector.trim().startsWith('@')) continue;
    for (const [, name = ''] of selector.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) names.add(name);
  }
  return names;
}

const sheets = new Map(files.filter((f) => f.endsWith('.css')).map((f) => [f, styled(text.get(f)!)]));

/** Whole class names in a module's className attributes and cx() calls; state modifiers (is-, has-) go with a base class. */
function used(source: string): Set<string> {
  const names = new Set<string>();
  const literals: string[] = [];
  for (const m of source.matchAll(/className=(?:"([^"]*)"|'([^']*)'|\{)/g)) {
    if (m[1] !== undefined || m[2] !== undefined) {
      literals.push(m[1] ?? m[2] ?? '');
      continue;
    }
    let depth = 0;
    let end = m.index! + m[0].length - 1;
    for (; end < source.length; end++) {
      if (source[end] === '{') depth++;
      else if (source[end] === '}' && --depth === 0) break;
    }
    const expr = source.slice(m.index! + m[0].length, end);
    for (const s of expr.matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)) literals.push(s[1] ?? s[2] ?? s[3] ?? '');
  }
  for (const [, args = ''] of source.matchAll(/\bcx\(([^()]*)\)/g)) for (const [, s = ''] of args.matchAll(/'([^']*)'/g)) literals.push(s);
  for (const literal of literals) {
    for (const name of literal.split(/\s+/)) {
      if (/^-?[a-zA-Z_][\w-]*$/.test(name) && !/^(is|has)-/.test(name)) names.add(name);
    }
  }
  return names;
}

const sheetsOf = (file: string) => [...reach(file)].filter((f) => sheets.has(f));
const mainSheets = sheetsOf(join(SRC, 'main.tsx'));

describe('styles', () => {
  it('every class a screen uses is styled by a stylesheet that loads with it', () => {
    const everywhere = new Map<string, string[]>();
    for (const [sheet, names] of sheets) for (const n of names) everywhere.set(n, [...(everywhere.get(n) ?? []), relative(SRC, sheet)]);
    const missing: string[] = [];
    for (const file of files.filter((f) => /\.tsx?$/.test(f))) {
      const loaded = new Set([...mainSheets, ...sheetsOf(file)].flatMap((s) => [...sheets.get(s)!]));
      for (const name of used(text.get(file)!)) {
        if (loaded.has(name) || !everywhere.has(name)) continue;
        missing.push(`${relative(SRC, file)}: .${name} is styled only in ${everywhere.get(name)!.join(', ')}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('a screen\'s own stylesheet only styles inside that screen', () => {
    // A rule there that matches shared pieces alone (a page title, a card) restyles them on every page, but only once
    // that screen has been opened. Each rule needs a class of the screen's own, or belongs in a shared stylesheet.
    // Shared means given a style in the main bundle; a mention inside :is() or :where() (the stronger-outlines rule lists
    // cards from every screen) doesn't make a class shared.
    const shared = new Set(mainSheets.flatMap((s) => [...styled(text.get(s)!.replace(/:(?:is|where)\([^()]*\)/g, ''))]));
    const loose: string[] = [];
    for (const [sheet] of sheets) {
      if (mainSheets.includes(sheet)) continue;
      const bare = text.get(sheet)!.replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [, selectors = ''] of bare.matchAll(/([^{}]+)\{/g)) {
        if (selectors.trim().startsWith('@')) continue;
        for (const selector of selectors.split(',').map((s) => s.trim())) {
          if (/^(from|to|[\d.]+%)$/.test(selector)) continue;
          const own = [...selector.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1]!).filter((c) => !/^(is|has)-/.test(c) && !shared.has(c));
          if (own.length === 0) loose.push(`${relative(SRC, sheet)}: ${selector}`);
        }
      }
    }
    expect(loose).toEqual([]);
  });

  it('finds a class styled only in another screen\'s stylesheet', () => {
    // The check itself: Search's stylesheet reaches no other screen.
    const search = join(SRC, 'screens', 'search', 'search.css');
    const trail = join(SRC, 'screens', 'trail', 'Trail.tsx');
    expect(sheetsOf(trail)).not.toContain(search);
    expect(mainSheets).not.toContain(search);
    expect(used(`<a className={cx('result-row', open && 'is-open')} />`)).toEqual(new Set(['result-row']));
  });
});
