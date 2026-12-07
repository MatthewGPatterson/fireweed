/**
 * Search: meadows, trails and flowers by name. Before typing: recent searches, meadows at peak and flowers to browse.
 * The query and the tab live in the address (?q=, &type=), so results can be shared and the back button works.
 */
import { Fragment, Suspense, use, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon, IconButton, SegmentedControl, StatusGlyph } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { SectionHead } from '../../components/meadows.tsx';
import { useBack, useTitle } from '../../components/page.tsx';
import { loadCore, type CoreData } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { byDrive, discoverLists, findView, shortPark } from '../../lib/derive.ts';
import { addRecent, useSettings, type RecentItem } from '../../lib/settings.ts';
import { search, total, trailTitle, type Range, type SearchResults, type SearchType } from '../../lib/search.ts';
import { badgeStage, STAGE_WORD } from '../../lib/bloom.ts';
import { cx } from '../../lib/format.ts';
import { dist, height } from '../../lib/units.ts';
import type { Trail } from '../../lib/types.ts';
import './search.css';

const POPULAR = ['Subalpine daisy', 'Meadows in the Sky', 'Heather'];
const TYPES: { value: SearchType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'meadows', label: 'Meadows' },
  { value: 'trails', label: 'Trails' },
  { value: 'flowers', label: 'Flowers' },
];

export function SearchPage() {
  return (
    <Suspense fallback={<div className="page search-page" aria-busy="true" />}>
      <Search />
    </Suspense>
  );
}

function Search() {
  const data = use(loadCore());
  const layout = useLayout();
  const [params, setParams] = useSearchParams();
  const cancel = useBack('/');
  const input = useRef<HTMLInputElement>(null);
  const q = params.get('q') ?? '';
  const typeParam = params.get('type');
  const type: SearchType = TYPES.some((t) => t.value === typeParam) ? (typeParam as SearchType) : 'all';
  const exact = params.get('exact') === '1';
  useTitle(q ? `${q} – Search` : 'Search');
  const results = useMemo(() => search(data, q, exact), [data, q, exact]);
  const browsing = !q.trim() && type === 'flowers';

  useEffect(() => {
    input.current?.focus();
  }, []);

  const set = (next: { q?: string; type?: SearchType; exact?: boolean }, replace = true) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const nt = next.type ?? type;
    if (nq) p.set('q', nq);
    if (nt !== 'all') p.set('type', nt);
    if (next.exact) p.set('exact', '1');
    setParams(p, { replace });
  };

  return (
    <div className={cx('page search-page', `is-${layout}`)}>
      <h1 className="sr-only">Search</h1>
      <div className="search-wrap">
        <form
          className="search-bar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) addRecent({ kind: 'search', q: q.trim() });
            input.current?.blur();
          }}
        >
          <label className="search-field">
            <Icon name="search" size={20} />
            <span className="sr-only">Search meadows, trails or flowers</span>
            <input
              ref={input}
              type="search"
              className="body"
              placeholder="Meadows, trails or flowers"
              value={q}
              autoComplete="off"
              enterKeyHint="search"
              onChange={(e) => set({ q: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && q) {
                  e.preventDefault();
                  set({ q: '' });
                }
              }}
            />
            {q && <IconButton icon="x" label="Clear search" variant="surface" size="sm" className="search-clear" onClick={() => (set({ q: '' }), input.current?.focus())} />}
          </label>
          <button type="button" className="search-cancel label" onClick={cancel}>
            Cancel
          </button>
        </form>

        {!q.trim() && !browsing ? (
          <SearchStart data={data} onPick={(text) => set({ q: text }, false)} onBrowse={() => set({ type: 'flowers' }, false)} />
        ) : (
          <Results data={data} q={q} type={type} results={browsing ? allFlowers(data) : results} browsing={browsing} onType={(t) => set({ type: t })} onExact={() => set({ exact: true }, false)} onPick={(text) => set({ q: text }, false)} />
        )}
      </div>
    </div>
  );
}

function allFlowers(data: CoreData): SearchResults {
  return { meadows: [], trails: [], flowers: [...data.species.species].sort((a, b) => a.common.localeCompare(b.common)).map((species) => ({ species, ranges: [] })) };
}

/** Bold the parts of a name that match what was typed. */
function Marked({ text, ranges }: { text: string; ranges: Range[] }) {
  if (!ranges.length) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(text.slice(at, a));
    parts.push(<b key={i}>{text.slice(Math.max(a, at), b)}</b>);
    at = Math.max(at, b);
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts.map((p, i) => (typeof p === 'string' ? <Fragment key={`t${i}`}>{p}</Fragment> : p))}</>;
}

function SearchStart({ data, onPick, onBrowse }: { data: CoreData; onPick: (q: string) => void; onBrowse: () => void }) {
  const settings = useSettings();
  const peak = useMemo(() => [...discoverLists(data, settings).peakNow].sort(byDrive), [data, settings]);
  const flowersNow = useMemo(() => browseFlowers(data), [data]);
  const recent = settings.recent.map((r) => recentRow(data, r)).filter((r) => r != null);
  return (
    <div className="search-start">
      {recent.length > 0 && (
        <section aria-labelledby="s-recent">
          <SectionHead id="s-recent" title="Recent" />
          <ul className="row-list result-list">
            {recent.map((r) => (
              <li key={r.key}>
                {r.q != null ? (
                  <button type="button" className="result-row" onClick={() => onPick(r.q!)}>
                    <Icon name="search" size={20} className="muted result-icon" />
                    <span className="result-text">
                      <span className="result-name">{r.title}</span>
                      <span className="caption muted">{r.sub}</span>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </button>
                ) : (
                  <Link to={r.to!} className="result-row">
                    <Icon name="history" size={20} className="muted result-icon" />
                    <span className="result-text">
                      <span className="result-name">{r.title}</span>
                      <span className="caption muted">{r.sub}</span>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {peak.length > 0 && (
        <section aria-labelledby="s-peak">
          <SectionHead id="s-peak" title="At peak this weekend" to="/peak-now" count={`See all ${peak.length}`} />
          <ul className="row-list result-list">
            {peak.slice(0, 2).map((v) => (
              <MeadowResult key={v.meadow.id} data={data} id={v.meadow.id} ranges={[]} />
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="s-browse">
        <SectionHead id="s-browse" title="Browse by flower" action={<button type="button" className="text-link caption" onClick={onBrowse}>
              All flowers <Icon name="arrow-right" size={16} />
            </button>} />
        <div className="chip-wrap">
          {flowersNow.map((s) => (
            <Link key={s.id} to={`/flowers/${s.id}`} className="fw-chip label" onClick={() => addRecent({ kind: 'flower', id: s.id })}>
              {s.common}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Flowers people saw most this week across the meadows, for Browse by flower. */
function browseFlowers(data: CoreData) {
  const score = new Map<string, number>();
  for (const m of Object.values(data.flowers?.meadows ?? {})) for (const f of m.species) score.set(f.id, (score.get(f.id) ?? 0) + f.sightingsThisWeek);
  return [...data.species.species].sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0)).slice(0, 6);
}

function recentRow(data: CoreData, r: RecentItem): { key: string; title: string; sub: string; to?: string; q?: string } | null {
  if (r.kind === 'search') return { key: `q:${r.q}`, title: r.q, sub: 'Search', q: r.q };
  if (r.kind === 'meadow') {
    const m = data.meadows.meadows.find((x) => x.id === r.id);
    return m ? { key: `m:${m.id}`, title: m.name, sub: `Meadow · ${shortPark(m.park)}`, to: `/meadows/${m.id}` } : null;
  }
  if (r.kind === 'flower') {
    const s = data.species.species.find((x) => x.id === r.id);
    return s ? { key: `f:${s.id}`, title: s.common, sub: `Flower · ${s.latin.split(' ')[0]}`, to: `/flowers/${s.id}` } : null;
  }
  const t = data.trails.trails.find((x) => x.id === r.id);
  if (!t) return null;
  const meadow = data.meadows.meadows.find((m) => m.id === t.meadowId);
  return { key: `t:${t.id}`, title: trailTitle(t, meadow?.name ?? ''), sub: `Trail · ${meadow?.name ?? ''}`, to: `/trails/${t.id}` };
}

function Results({
  data,
  q,
  type,
  results,
  browsing,
  onType,
  onExact,
  onPick,
}: {
  data: CoreData;
  q: string;
  type: SearchType;
  results: SearchResults;
  browsing: boolean;
  onType: (t: SearchType) => void;
  onExact: () => void;
  onPick: (q: string) => void;
}) {
  const count = type === 'all' ? total(results) : type === 'meadows' ? results.meadows.length : type === 'trails' ? results.trails.length : results.flowers.length;
  if (total(results) === 0) return <NoMatch q={q} onPick={onPick} />;
  const show = (t: SearchType) => type === 'all' || type === t;
  return (
    <div className="search-results">
      <div className="search-tabs">
        <SegmentedControl label="Show" options={TYPES} value={type} onChange={(v) => onType(v as SearchType)} />
        <p className="caption muted" role="status">
          {browsing ? `${count} flowers` : `${count} ${count === 1 ? 'result' : 'results'}`}
        </p>
      </div>
      {results.corrected && (
        <p className="search-fix body-sm">
          <Icon name="spell-check" size={18} />
          <span>
            Showing results for <b>{results.corrected}</b>.{' '}
            <button type="button" className="text-link" onClick={onExact}>
              Search for “{q.trim()}” instead
            </button>
          </span>
        </p>
      )}
      <div className={cx('result-groups', type !== 'all' && 'is-single')}>
        {show('meadows') && results.meadows.length > 0 && (
          <section aria-labelledby="r-meadows">
            <SectionHead id="r-meadows" title="Meadows" count={String(results.meadows.length)} />
            <ul className="row-list result-list">
              {results.meadows.map((h) => (
                <MeadowResult key={h.meadow.id} data={data} id={h.meadow.id} ranges={h.ranges} via={h.via} />
              ))}
            </ul>
          </section>
        )}
        {show('trails') && results.trails.length > 0 && (
          <section aria-labelledby="r-trails">
            <SectionHead id="r-trails" title="Trails" count={String(results.trails.length)} />
            <ul className="row-list result-list">
              {results.trails.map((h) => (
                <TrailResult key={h.trail.id} data={data} trail={h.trail} title={h.title} ranges={h.ranges} />
              ))}
            </ul>
          </section>
        )}
        {show('flowers') && results.flowers.length > 0 && (
          <section aria-labelledby="r-flowers">
            <SectionHead id="r-flowers" title="Flowers" count={String(results.flowers.length)} />
            <ul className="row-list result-list">
              {results.flowers.map((h) => (
                <li key={h.species.id}>
                  <Link to={`/flowers/${h.species.id}`} className="result-row" onClick={() => addRecent({ kind: 'flower', id: h.species.id })}>
                    <PhotoImg className="result-thumb" file={h.species.photo.file} size="thumb" alt="" loading="lazy" />
                    <span className="result-text">
                      <span className="result-name">
                        <Marked text={h.species.common} ranges={h.ranges} />
                      </span>
                      <i className="caption muted result-latin">{h.species.latin}</i>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {count === 0 && <p className="body-sm muted">No {type} match “{q.trim()}”. Try All.</p>}
      </div>
    </div>
  );
}

function MeadowResult({ data, id, ranges, via }: { data: CoreData; id: string; ranges: Range[]; via?: { species: { common: string }; ranges: Range[] } }) {
  const settings = useSettings();
  const v = findView(data, settings, id);
  if (!v) return null;
  const stage = badgeStage(v.status.stage);
  return (
    <li>
      <Link to={`/meadows/${id}`} className="result-row" onClick={() => addRecent({ kind: 'meadow', id })}>
        {v.meadow.photo ? <PhotoImg className="result-thumb" file={v.meadow.photo.file} size="thumb" alt="" loading="lazy" /> : <span className="result-thumb thumb-ph" aria-hidden="true" />}
        <span className="result-text">
          <span className="result-name">
            <Marked text={v.meadow.name} ranges={ranges} />
          </span>
          <span className="result-stage caption">
            <span className={`tone-${stage}`}>
              <StatusGlyph status={stage} size={12} />
            </span>
            <span>{STAGE_WORD[stage]}</span>
            <span className="muted result-park">· {shortPark(v.meadow.park)}</span>
          </span>
          {via && (
            <span className="caption muted">
              <Marked text={via.species.common} ranges={via.ranges} /> in flower
            </span>
          )}
        </span>
        <Icon name="chevron-right" size={20} className="muted" />
      </Link>
    </li>
  );
}

/** "2 km return · Meadows in the Sky", or the climb or days when the title already names the meadow. */
function trailLine(t: Trail, title: string, meadowName: string): string {
  const length = `${dist(t.km)} ${t.kind}`;
  const second = !title.includes(meadowName) ? meadowName : t.days ? `${t.days} days` : t.climbM ? `${height(t.climbM)} gain` : '';
  return [length, second].filter(Boolean).join(' · ');
}

function TrailResult({ data, trail, title, ranges }: { data: CoreData; trail: Trail; title: string; ranges: Range[] }) {
  const meadow = data.meadows.meadows.find((m) => m.id === trail.meadowId);
  return (
    <li>
      <Link to={`/trails/${trail.id}`} className="result-row" onClick={() => addRecent({ kind: 'trail', id: trail.id })}>
        <span className="result-thumb result-tile" aria-hidden="true">
          <Icon name="footprints" size={22} />
        </span>
        <span className="result-text">
          <span className="result-name">
            <Marked text={title} ranges={ranges} />
          </span>
          <span className="caption muted">{trailLine(trail, title, meadow?.name ?? '')}</span>
        </span>
        <Icon name="chevron-right" size={20} className="muted" />
      </Link>
    </li>
  );
}

function NoMatch({ q, onPick }: { q: string; onPick: (q: string) => void }) {
  return (
    <div className="search-none">
      <span className="empty-state-icon" aria-hidden="true">
        <Icon name="search-x" size={24} />
      </span>
      <h2 className="title-md" role="status">
        No matches for “{q.trim()}”
      </h2>
      <p className="body-sm muted">Check the spelling, or try a flower’s common name, a park or a trail.</p>
      <Link to="/search?type=flowers" className="fw-btn fw-btn-outline label">
        <Icon name="flower-2" size={20} />
        <span>Browse all flowers</span>
      </Link>
      <h3 className="label muted search-popular">Popular searches</h3>
      <div className="chip-wrap is-center">
        {POPULAR.map((p) => (
          <button key={p} type="button" className="fw-chip label" onClick={() => onPick(p)}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
