import { Suspense, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Icon } from '../../ds/components.tsx';
import { hasBottomNav, useLayout } from '../../app/layout.ts';
import { homeArea } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { MeadowMap } from '../../map/LazyMap.tsx';
import { AreaPicker, FilterChips, type Filter } from './parts.tsx';
import { MapMeadowCard } from '../../components/meadows.tsx';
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
  const [filter, setFilter] = useState<Filter>('peak');
  const [selected, setSelected] = useState<string | null>(null);
  const m = useDiscover(filter);
  const settings = useSettings();
  const home = homeArea(m.data, settings);
  const pins = useMemo(() => [...new Map([...m.views, ...m.coming].map((v) => [v.meadow.id, v])).values()], [m.views, m.coming]);
  const sel = pins.find((v) => v.meadow.id === selected) ?? null;
  return (
    <div className="map-screen">
      <div className="map-screen-top">
        <div className="map-screen-bar">
          <AreaPicker label={m.area} tone="glass" />
          <Link to="/search" className="map-screen-search body-sm">
            <Icon name="search" size={20} />
            <span>Search meadows</span>
          </Link>
        </div>
        <FilterChips value={filter} onChange={setFilter} scroll />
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
