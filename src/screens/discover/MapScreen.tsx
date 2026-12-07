import { Suspense, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Icon } from '../../ds/components.tsx';
import { hasBottomNav, useLayout } from '../../app/layout.ts';
import { homeArea } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { MeadowMap } from '../../map/LazyMap.tsx';
import { FilterChips } from './parts.tsx';
import { AreaButton, FiltersButton, useDiscoverFilter } from './panels.tsx';
import { MapMeadowCard } from '../../components/meadows.tsx';
import { useTitle } from '../../components/page.tsx';
import { useDiscover } from './Discover.tsx';
import './discover.css';

/** Phone and tablet portrait: the Map tab. Wider windows show the map beside Discover's list instead. */
export function MapScreen() {
  const layout = useLayout();
  if (!hasBottomNav(layout)) return <Navigate to="/" replace />;
  return (
    <Suspense fallback={<div className="map-screen" aria-busy="true" />}>
      <MapContent />
    </Suspense>
  );
}

function MapContent() {
  useTitle('Map');
  const [f, setFilter] = useDiscoverFilter();
  const [selected, setSelected] = useState<string | null>(null);
  const m = useDiscover(f);
  const settings = useSettings();
  const home = homeArea(m.data, settings);
  const pins = useMemo(() => [...new Map([...m.views, ...m.coming].map((v) => [v.meadow.id, v])).values()], [m.views, m.coming]);
  const sel = pins.find((v) => v.meadow.id === selected) ?? null;
  return (
    <div className="map-screen">
      <div className="map-screen-top">
        <div className="map-screen-bar">
          <AreaButton label={m.area} tone="glass" />
          <Link to="/search" className="map-screen-search body-sm">
            <Icon name="search" size={20} />
            <span>Search meadows</span>
          </Link>
          <FiltersButton compact glass />
        </div>
        <FilterChips value={f.chip} onChange={setFilter} scroll />
      </div>
      <MeadowMap
        views={pins}
        home={home}
        selected={selected}
        onSelect={setSelected}
        inset={{ top: 112, bottom: 96 }}
        card={sel ? <MapMeadowCard v={sel} onClose={() => setSelected(null)} /> : null}
      />
    </div>
  );
}
