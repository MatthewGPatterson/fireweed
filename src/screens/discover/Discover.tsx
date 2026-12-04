import { Suspense, use, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { IconButton, Icon } from '../../ds/components.tsx';
import { useLayout, type Layout } from '../../app/layout.ts';
import { loadCore, photoUrl, type CoreData } from '../../lib/data.ts';
import { discoverLists, homeArea, nearLabel, type MeadowView } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { longDate, updatedAgo } from '../../lib/dates.ts';
import type { ConditionsNotice } from '../../lib/types.ts';
import { MeadowMap } from '../../map/LazyMap.tsx';
import { AreaPicker, FilterChips, FILTERS, Headline, RegionNotices, StageCounts, WeekendCard, type Filter } from './parts.tsx';
import { driveText, MapMeadowCard, MeadowCard, MeadowRow, SectionHead } from '../../components/meadows.tsx';
import './discover.css';

const HERO = 'fireweed-light-02-fireweed-at-dusk.jpg';

export function Discover() {
  return (
    <Suspense fallback={<DiscoverLoading />}>
      <DiscoverContent />
    </Suspense>
  );
}

export interface DiscoverModel {
  data: CoreData;
  views: MeadowView[];
  coming: MeadowView[];
  title: string;
  lists: ReturnType<typeof discoverLists>;
  notices: ConditionsNotice[];
  area: string;
  updated: string;
}

/** What Discover shows for the chosen filter. */
export function useDiscover(filter: Filter): DiscoverModel {
  const data = use(loadCore());
  const settings = useSettings();
  return useMemo(() => {
    const lists = discoverLists(data, settings);
    const easyMeadows = new Set(data.trails.trails.filter((t) => t.difficulty === 'Easy').map((t) => t.meadowId));
    const views =
      filter === 'peak'
        ? lists.peakNow
        : filter === 'starting'
          ? lists.starting
          : filter === 'near'
            ? [...lists.reachable].sort((a, b) => (a.driveMinutes ?? 0) - (b.driveMinutes ?? 0))
            : lists.reachable.filter((v) => easyMeadows.has(v.meadow.id));
    const shown = new Set(views.map((v) => v.meadow.id));
    const coming = lists.coming.filter((v) => !shown.has(v.meadow.id));
    const seen = new Set<string>();
    const notices = lists.reachable
      .flatMap((v) => v.conditions?.notices ?? [])
      .filter((n) => (seen.has(n.title) ? false : (seen.add(n.title), true)));
    return {
      data,
      views,
      coming,
      lists,
      notices,
      title: FILTERS.find((f) => f.id === filter)!.title,
      area: nearLabel(homeArea(data, settings)),
      updated: updatedAgo(data.status.updated),
    };
  }, [data, settings, filter]);
}

function DiscoverContent() {
  const layout = useLayout();
  const [filter, setFilter] = useState<Filter>('peak');
  const [selected, setSelected] = useState<string | null>(null);
  const m = useDiscover(filter);
  if (layout === 'phone' || layout === 'tablet') return <DiscoverPortrait m={m} filter={filter} setFilter={setFilter} layout={layout} />;
  return <DiscoverSplit m={m} filter={filter} setFilter={setFilter} layout={layout} selected={selected} setSelected={setSelected} />;
}

interface ViewProps {
  m: DiscoverModel;
  filter: Filter;
  setFilter: (f: Filter) => void;
  layout: Layout;
}

/** Phone and tablet portrait: photo header, counts, a carousel or grid of cards, then what's coming. */
function DiscoverPortrait({ m, filter, setFilter, layout }: ViewProps) {
  const phone = layout === 'phone';
  const { lists, data } = m;
  const asOf = data.status.asOf;
  const [first, ...rest] = m.views;
  return (
    <div className={`disc-portrait is-${layout}`}>
      <header className="disc-hero">
        <img className="disc-hero-img" src={photoUrl(HERO)} alt="" />
        <div className="disc-hero-scrim" aria-hidden="true" />
        <div className="disc-hero-top">
          <AreaPicker label={m.area} tone="glass" />
          {phone ? (
            <Link to="/search" className="fw-iconbtn fw-iconbtn-glass" aria-label="Search meadows or trails">
              <Icon name="search" size={22} />
            </Link>
          ) : (
            <Link to="/search" className="disc-hero-search body-sm">
              <Icon name="search" size={20} />
              <span>Search meadows or trails</span>
            </Link>
          )}
        </div>
        <div className="disc-hero-bottom">
          <div className="disc-hero-text">
            <p className="caption disc-date">{longDate(asOf)}</p>
            <Headline count={lists.peakNow.length} asOf={asOf} weekend className="is-hero" />
          </div>
          {!phone && <WeekendCard counts={lists.counts} updated={m.updated} peopleCount={lists.people} sightings={lists.sightings} />}
        </div>
      </header>
      <div className="disc-portrait-body">
        {phone && <WeekendCard counts={lists.counts} updated={m.updated} peopleCount={lists.people} sightings={lists.sightings} />}
        <FilterChips value={filter} onChange={setFilter} scroll />
        <section aria-labelledby="disc-main">
          <SectionHead id="disc-main" title={m.title} to={filter === 'peak' ? '/peak-now' : undefined} count={filter === 'peak' ? `See all ${m.views.length}` : `${m.views.length} meadows`} />
          {m.views.length === 0 ? (
            <EmptyList filter={filter} />
          ) : phone ? (
            <div className="card-carousel" tabIndex={0} role="group" aria-label={m.title}>
              {m.views.map((v) => (
                <MeadowCard key={v.meadow.id} v={v} featured height={340} />
              ))}
            </div>
          ) : (
            <div className="card-mosaic">
              {first && <MeadowCard v={first} featured />}
              <div className="card-mosaic-side">
                {rest.slice(0, 2).map((v) => (
                  <MeadowCard key={v.meadow.id} v={v} />
                ))}
              </div>
            </div>
          )}
        </section>
        {m.coming.length > 0 && (
          <section aria-labelledby="disc-coming">
            <SectionHead id="disc-coming" title="Coming into bloom" to="/coming" count="See all" />
            {phone ? (
              <ul className="row-list">
                {m.coming.slice(0, 3).map((v) => (
                  <MeadowRow key={v.meadow.id} v={v} meta={driveText(v, true)} />
                ))}
              </ul>
            ) : (
              <ul className="coming-cards">
                {m.coming.slice(0, 3).map((v) => (
                  <ComingCard key={v.meadow.id} v={v} />
                ))}
              </ul>
            )}
          </section>
        )}
        <RegionNotices notices={m.notices} />
      </div>
    </div>
  );
}

function ComingCard({ v }: { v: MeadowView }) {
  return <MeadowRow v={v} meta={driveText(v, true)} />;
}

/** Tablet landscape, desktop and large: the list beside a map that fills the rest of the window. */
function DiscoverSplit({ m, filter, setFilter, layout, selected, setSelected }: ViewProps & { selected: string | null; setSelected: (id: string | null) => void }) {
  const { lists, data } = m;
  const asOf = data.status.asOf;
  const landscape = layout === 'tablet-landscape';
  const settings = useSettings();
  const home = homeArea(data, settings);
  const pins = useMemo(() => [...new Map([...m.views, ...m.coming].map((v) => [v.meadow.id, v])).values()], [m.views, m.coming]);
  const sel = pins.find((v) => v.meadow.id === selected) ?? null;
  const [first, ...rest] = m.views;
  return (
    <div className={`disc-split is-${layout}`}>
      <section className="disc-list" aria-label="Meadows">
        <div className="disc-list-top">
          <AreaPicker label={m.area} />
          {landscape ? (
            <>
              <span className="grow" />
              <Link to="/search" className="fw-iconbtn fw-iconbtn-surface" aria-label="Search meadows or trails">
                <Icon name="search" size={22} />
              </Link>
              <IconButton icon="sliders-horizontal" label="Filters" variant="surface" />
            </>
          ) : (
            <button type="button" className="area-picker label">
              <Icon name="sliders-horizontal" size={20} />
              <span>Filters</span>
            </button>
          )}
        </div>
        {!landscape && <p className="caption muted disc-date">{longDate(asOf)}</p>}
        <Headline count={lists.peakNow.length} asOf={asOf} weekend={landscape} className={landscape ? 'is-landscape' : 'is-desktop'} />
        <StageCounts counts={lists.counts} updated={m.updated} compact={landscape} />
        <FilterChips value={filter} onChange={setFilter} scroll={landscape} />
        <SectionHead title={m.title} count={`${m.views.length} ${m.views.length === 1 ? 'meadow' : 'meadows'}`} />
        {m.views.length === 0 ? (
          <EmptyList filter={filter} />
        ) : landscape ? (
          <ul className="row-list">
            {m.views.map((v) => (
              <MeadowRow key={v.meadow.id} v={v} selected={v.meadow.id === selected} />
            ))}
          </ul>
        ) : (
          <>
            {first && <MeadowCard v={first} featured height={232} selected={first.meadow.id === selected} onFocusPin={setSelected} />}
            <div className="card-grid">
              {rest.map((v) => (
                <MeadowCard key={v.meadow.id} v={v} height={180} selected={v.meadow.id === selected} onFocusPin={setSelected} />
              ))}
            </div>
          </>
        )}
        {m.coming.length > 0 && (
          <>
            <SectionHead title="Coming into bloom" to="/coming" count="See all" />
            <ul className="row-list">
              {m.coming.slice(0, 5).map((v) => (
                <MeadowRow key={v.meadow.id} v={v} meta={driveText(v, true)} selected={v.meadow.id === selected} />
              ))}
            </ul>
          </>
        )}
        <RegionNotices notices={m.notices} />
        <p className="caption muted disc-credit">Bloom data from iNaturalist. Drive times © OpenStreetMap contributors.</p>
      </section>
      <div className="disc-map">
        <MeadowMap views={pins} home={home} selected={selected} onSelect={setSelected} card={sel ? <MapMeadowCard v={sel} onClose={() => setSelected(null)} /> : null} />
      </div>
    </div>
  );
}

function EmptyList({ filter }: { filter: Filter }) {
  const text =
    filter === 'easy'
      ? 'No easy hikes are listed within your drive time yet.'
      : filter === 'starting'
        ? 'Nothing within your drive time is starting to bloom right now.'
        : 'Nothing within your drive time is at peak right now.';
  return (
    <div className="empty-list body muted">
      <p>{text}</p>
      <Link to="/settings/drive-time" className="text-link">
        Change your drive time <Icon name="arrow-right" size={16} />
      </Link>
    </div>
  );
}

/** Loading: the headline, chips and map frame show at once; counts and cards wait as plain blocks. */
function DiscoverLoading() {
  return (
    <div className="disc-loading" aria-busy="true" aria-label="Loading meadows">
      <h1 className="disc-title is-desktop">
        <span className="disc-title-q">Where’s it blooming?</span>
      </h1>
      <div className="skeleton" style={{ height: 44 }} />
      <div className="skeleton" style={{ height: 232 }} />
      <div className="skeleton-row">
        <div className="skeleton" style={{ height: 180 }} />
        <div className="skeleton" style={{ height: 180 }} />
      </div>
    </div>
  );
}
