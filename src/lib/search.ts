/**
 * Search across meadows, trails and flowers by name, with spelling fixed when nothing matches. Hidden meadows stay
 * in search (build spec). Each query word must start a word in the name, or in the park, meadow or Latin name.
 */
import type { CoreData } from './data.ts';
import type { Meadow, Species, Trail } from './types.ts';

export type Range = [number, number];
export type SearchType = 'all' | 'meadows' | 'trails' | 'flowers';

export interface MeadowHit {
  meadow: Meadow;
  ranges: Range[];
  /** Matched through a flower in bloom there: "Pink mountain heather in flower". */
  via?: { species: Species; ranges: Range[] };
}
export interface TrailHit {
  trail: Trail;
  title: string;
  ranges: Range[];
}
export interface SpeciesHit {
  species: Species;
  ranges: Range[];
}
export interface SearchResults {
  meadows: MeadowHit[];
  trails: TrailHit[];
  flowers: SpeciesHit[];
  /** The query the results are for, when the one typed had no matches and a close spelling did. */
  corrected?: string;
}

/** Lowercase without accents, one character for one, so match positions line up with the original text. */
export function fold(text: string): string {
  let out = '';
  for (const ch of text) out += (ch.normalize('NFD')[0] ?? ch).toLowerCase();
  return out;
}

export function tokens(query: string): string[] {
  return fold(query)
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

const isWordChar = (c: string | undefined) => !!c && /[a-z0-9]/.test(c);

/** Where `token` starts a word in `text`, or -1. */
function wordStart(text: string, token: string): number {
  const t = fold(text);
  for (let i = t.indexOf(token); i >= 0; i = t.indexOf(token, i + 1)) {
    if (!isWordChar(t[i - 1])) return i;
  }
  return -1;
}

/** Every token starts a word in one of the fields; ranges are for the first field, the one shown in bold. */
function match(fields: string[], toks: string[]): Range[] | null {
  const ranges: Range[] = [];
  for (const tok of toks) {
    let found = false;
    for (let f = 0; f < fields.length; f++) {
      const i = wordStart(fields[f]!, tok);
      if (i >= 0) {
        if (f === 0) ranges.push([i, i + tok.length]);
        found = true;
        break;
      }
    }
    if (!found) return null;
  }
  return ranges.sort((a, b) => a[0] - b[0]);
}

/** "Heather Trail to First Brother", "Heather Trail, full route": a trail named for its meadow's route. */
export function trailTitle(trail: Trail, meadowName: string): string {
  if (/^to /i.test(trail.name)) return `${meadowName} ${trail.name[0]!.toLowerCase()}${trail.name.slice(1)}`;
  if (/^full route$/i.test(trail.name)) return `${meadowName}, full route`;
  return trail.name;
}

/** Species in flower at a meadow this week: starting, at peak or fading. */
function inFlower(data: CoreData, meadowId: string): Set<string> {
  const entry = data.flowers?.meadows[meadowId];
  return new Set((entry?.species ?? []).filter((f) => f.stage !== 'not-yet' && f.sightingsThisWeek > 0).map((f) => f.id));
}

function run(data: CoreData, toks: string[]): SearchResults {
  const meadowName = new Map(data.meadows.meadows.map((m) => [m.id, m.name]));
  const flowers: SpeciesHit[] = [];
  for (const species of data.species.species) {
    const ranges = match([species.common, species.latin], toks);
    if (ranges) flowers.push({ species, ranges });
  }
  const meadows: MeadowHit[] = [];
  for (const meadow of data.meadows.meadows) {
    const ranges = match([meadow.name, meadow.park], toks);
    if (ranges) {
      meadows.push({ meadow, ranges });
      continue;
    }
    const blooming = inFlower(data, meadow.id);
    const viaHit = flowers.find((h) => blooming.has(h.species.id) && h.ranges.length > 0);
    if (viaHit) meadows.push({ meadow, ranges: [], via: { species: viaHit.species, ranges: viaHit.ranges } });
  }
  const trails: TrailHit[] = [];
  for (const trail of data.trails.trails) {
    const title = trailTitle(trail, meadowName.get(trail.meadowId) ?? '');
    const ranges = match([title, meadowName.get(trail.meadowId) ?? ''], toks);
    if (ranges) trails.push({ trail, title, ranges });
  }
  // Names that start with the query first, then name matches, then meadows found through a flower.
  const rank = (ranges: Range[], via?: unknown) => (via ? 2 : ranges[0]?.[0] === 0 ? 0 : 1);
  meadows.sort((a, b) => rank(a.ranges, a.via) - rank(b.ranges, b.via) || a.meadow.name.localeCompare(b.meadow.name));
  trails.sort((a, b) => rank(a.ranges) - rank(b.ranges) || a.title.localeCompare(b.title));
  flowers.sort((a, b) => rank(a.ranges) - rank(b.ranges) || a.species.common.localeCompare(b.species.common));
  return { meadows, trails, flowers };
}

export function total(r: SearchResults): number {
  return r.meadows.length + r.trails.length + r.flowers.length;
}

/** Edit distance with swapped neighbours counting as one edit. */
export function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

function vocabulary(data: CoreData): string[] {
  const words = new Set<string>();
  const add = (s: string) => tokens(s).forEach((w) => w.length >= 3 && words.add(w));
  data.meadows.meadows.forEach((m) => (add(m.name), add(m.park)));
  data.species.species.forEach((s) => (add(s.common), add(s.latin)));
  data.trails.trails.forEach((t) => add(t.name));
  return [...words];
}

/** The closest word for each one that matches nothing, within one edit for short words and two for longer. */
function correct(data: CoreData, toks: string[]): string[] | null {
  const vocab = vocabulary(data);
  let changed = false;
  const out = toks.map((tok) => {
    if (vocab.some((w) => w.startsWith(tok))) return tok;
    const limit = tok.length <= 4 ? 1 : 2;
    let best: string | null = null;
    let bestD = limit + 1;
    for (const w of vocab) {
      // Compare with the word cut to about the typed length, so "hether" finds "heather" and "lupin" finds "lupine".
      const dWhole = distance(tok, w);
      const dPrefix = w.length > tok.length + 1 ? distance(tok, w.slice(0, tok.length + 1)) : dWhole;
      const dd = Math.min(dWhole, dPrefix);
      if (dd < bestD || (dd === bestD && best && w.length < best.length)) {
        best = w;
        bestD = dd;
      }
    }
    if (best && bestD <= limit) {
      changed = true;
      return best;
    }
    return tok;
  });
  return changed ? out : null;
}

export function search(data: CoreData, query: string, exact = false): SearchResults {
  const toks = tokens(query);
  if (!toks.length) return { meadows: [], trails: [], flowers: [] };
  const first = run(data, toks);
  if (total(first) > 0 || exact) return first;
  const fixed = correct(data, toks);
  if (!fixed) return first;
  const second = run(data, fixed);
  return total(second) > 0 ? { ...second, corrected: fixed.join(' ') } : first;
}
