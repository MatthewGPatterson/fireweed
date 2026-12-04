/**
 * The map: MapLibre with AWS Terrain Tiles hillshade and, when VITE_PROTOMAPS_KEY is set, the Protomaps basemap in
 * Fireweed's colours. Meadow pins are the design system's MapPin markup, ringed in their stage colour, and follow
 * the list's filters (build spec: Interactions, Map).
 */
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { layers as basemapLayers, namedFlavor } from '@protomaps/basemaps';
import { IconButton, StatusGlyph } from '../ds/components.tsx';
import type { HomeArea } from '../lib/types.ts';
import type { MeadowView } from '../lib/derive.ts';
import { badgeStage, STAGE_WORD, BADGE_STAGES } from '../lib/bloom.ts';
import { photoUrl } from '../lib/data.ts';
import { cx } from '../lib/format.ts';
import { useTheme, type Theme } from './useTheme.ts';

// Bundled apps can't find MapLibre's worker beside its module, so point to the copy Vite emits.
maplibregl.setWorkerUrl(workerUrl);

const KEY = import.meta.env.VITE_PROTOMAPS_KEY;
const GLYPHS = 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf';
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const OSM = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';

/** Colours read from tokens.css so the map follows the theme. */
function palette(): { bg: string; ink: string; muted: string } {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return { bg: v('--bg', '#1f1d1b'), ink: v('--ink', '#efeae4'), muted: v('--ink-muted', '#ada69e') };
}

function waterColour(theme: Theme): string {
  return theme === 'dark' ? '#1c262b' : '#cdd6d8';
}

function buildStyle(theme: Theme, home: HomeArea | null): StyleSpecification {
  const c = palette();
  const style: StyleSpecification = {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      dem: { type: 'raster-dem', tiles: [TERRAIN], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Terrain: Mapzen Terrain Tiles on AWS' },
      places: {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: home ? [{ type: 'Feature', properties: { name: home.routedFrom.replace(/^Downtown /, '') }, geometry: { type: 'Point', coordinates: [home.lon, home.lat] } }] : [],
        },
        attribution: OSM,
      },
    },
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': c.bg } }],
  };
  const hillshade: LayerSpecification = {
    id: 'hillshade',
    type: 'hillshade',
    source: 'dem',
    paint: {
      'hillshade-shadow-color': theme === 'dark' ? 'rgba(0,0,0,0.55)' : 'rgba(31,29,27,0.28)',
      'hillshade-highlight-color': theme === 'dark' ? 'rgba(239,234,228,0.10)' : 'rgba(255,255,255,0.5)',
      'hillshade-accent-color': theme === 'dark' ? 'rgba(0,0,0,0.25)' : 'rgba(31,29,27,0.12)',
      'hillshade-exaggeration': 0.45,
    },
  };
  if (KEY) {
    style.sprite = `https://protomaps.github.io/basemaps-assets/sprites/v4/${theme}`;
    style.sources.protomaps = { type: 'vector', url: `https://api.protomaps.com/tiles/v4.json?key=${KEY}`, attribution: OSM };
    const flavor = {
      ...namedFlavor(theme),
      background: c.bg,
      earth: c.bg,
      water: waterColour(theme),
      park_a: c.bg,
      park_b: c.bg,
      wood_a: c.bg,
      wood_b: c.bg,
      scrub_a: c.bg,
      scrub_b: c.bg,
    };
    const base = basemapLayers('protomaps', flavor, { lang: 'en' }).filter((l) => l.id !== 'background');
    // Relief sits on the land and under water, roads and labels.
    const at = base.findIndex((l) => l.id === 'water');
    style.layers.push(...base.slice(0, at < 0 ? 1 : at), hillshade, ...base.slice(at < 0 ? 1 : at));
  } else {
    style.layers.push(hillshade);
  }
  style.layers.push(
    { id: 'home-dot', type: 'circle', source: 'places', paint: { 'circle-radius': 5, 'circle-color': c.ink, 'circle-stroke-color': c.bg, 'circle-stroke-width': 2 } },
    {
      id: 'home-label',
      type: 'symbol',
      source: 'places',
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 13, 'text-offset': [0.9, 0], 'text-anchor': 'left' },
      paint: { 'text-color': c.ink, 'text-halo-color': c.bg, 'text-halo-width': 1.5 },
    },
  );
  return style;
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export interface MeadowMapProps {
  views: MeadowView[];
  home: HomeArea | null;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** The card for the selected meadow, drawn over the map's lower edge. */
  card?: React.ReactNode;
  className?: string;
  /** Space the map's controls and card keep from the edges, for floating navigation. */
  inset?: { top?: number; bottom?: number };
}

export function MeadowMap({ views, home, selected, onSelect, card, className, inset }: MeadowMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLButtonElement }>());
  const [failed, setFailed] = useState(false);
  const theme = useTheme();
  const fitted = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Create the map once.
  useEffect(() => {
    if (!box.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({
        container: box.current,
        style: buildStyle(theme, home),
        center: [home?.lon ?? -121.5, home?.lat ?? 50.2],
        zoom: 5.4,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: false,
      });
    } catch {
      setFailed(true);
      return;
    }
    m.touchZoomRotate.disableRotation();
    m.on('click', (e) => {
      if ((e.originalEvent.target as HTMLElement).closest('.fw-pin')) return;
      onSelectRef.current(null);
    });
    m.on('error', () => {
      /* A tile that fails to load (offline, a blocked host) leaves the rest of the map working. */
    });
    map.current = m;
    return () => {
      markers.current.forEach(({ marker }) => marker.remove());
      markers.current.clear();
      m.remove();
      map.current = null;
      fitted.current = false;
    };
    // The map is created once; theme and home changes restyle it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restyle on theme or home-area change.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.setStyle(buildStyle(theme, home), { diff: false });
  }, [theme, home]);

  // Pins follow the list.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const keep = new Set(views.map((v) => v.meadow.id));
    markers.current.forEach(({ marker }, id) => {
      if (!keep.has(id)) {
        marker.remove();
        markers.current.delete(id);
      }
    });
    for (const v of views) {
      const id = v.meadow.id;
      const stage = badgeStage(v.status.stage);
      let entry = markers.current.get(id);
      if (!entry) {
        const el = document.createElement('button');
        el.type = 'button';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelectRef.current(id);
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([v.meadow.point.lon, v.meadow.point.lat]).addTo(m);
        entry = { marker, el };
        markers.current.set(id, entry);
      }
      renderPin(entry.el, v, stage, selected === id);
    }
    if (!fitted.current && views.length) {
      const b = new maplibregl.LngLatBounds();
      views.forEach((v) => b.extend([v.meadow.point.lon, v.meadow.point.lat]));
      if (home) b.extend([home.lon, home.lat]);
      m.fitBounds(b, { padding: { top: 90 + (inset?.top ?? 0), bottom: 150 + (inset?.bottom ?? 0), left: 60, right: 80 }, maxZoom: 9, animate: false });
      fitted.current = true;
    }
  }, [views, selected, home, inset?.top, inset?.bottom]);

  // Bring the selected pin into view.
  useEffect(() => {
    const m = map.current;
    const v = views.find((x) => x.meadow.id === selected);
    if (!m || !v) return;
    const ll: [number, number] = [v.meadow.point.lon, v.meadow.point.lat];
    const pt = m.project(ll);
    const { clientWidth: w, clientHeight: h } = m.getContainer();
    if (pt.x < 60 || pt.x > w - 60 || pt.y < 60 || pt.y > h - 180) {
      if (reducedMotion()) m.jumpTo({ center: ll });
      else m.easeTo({ center: ll, duration: 400 });
    }
  }, [selected, views]);

  const zoom = (d: number) => map.current?.zoomTo((map.current?.getZoom() ?? 6) + d, { duration: reducedMotion() ? 0 : 200 });

  const locate = () => {
    if (!navigator.geolocation || !map.current) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const m = map.current;
        if (!m) return;
        const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        const el = document.createElement('span');
        el.className = 'map-me';
        el.setAttribute('aria-label', 'Your location');
        new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(m);
        if (reducedMotion()) m.jumpTo({ center: ll, zoom: Math.max(m.getZoom(), 7) });
        else m.flyTo({ center: ll, zoom: Math.max(m.getZoom(), 7), duration: 800 });
      },
      () => {
        /* Location off: drive times keep coming from the home area; nothing breaks. */
      },
      { maximumAge: 600000, timeout: 10000 },
    );
  };

  return (
    <div className={cx('meadow-map', className)} style={{ ['--map-top' as string]: `${inset?.top ?? 0}px`, ['--map-bottom' as string]: `${inset?.bottom ?? 0}px` }}>
      <div ref={box} className="meadow-map-canvas" role="region" aria-label="Map of meadows" />
      {failed && (
        <div className="meadow-map-failed body-sm muted">
          The map needs WebGL, which this browser has turned off. The list has every meadow.
        </div>
      )}
      <MapLegend />
      <div className="meadow-map-controls">
        <div className="meadow-map-zoom">
          <IconButton icon="plus" label="Zoom in" variant="surface" onClick={() => zoom(1)} />
          <IconButton icon="minus" label="Zoom out" variant="surface" onClick={() => zoom(-1)} />
        </div>
        <IconButton icon="navigation" label="Show my location" variant="surface" onClick={locate} />
      </div>
      {card && <div className="meadow-map-card">{card}</div>}
    </div>
  );
}

function renderPin(el: HTMLButtonElement, v: MeadowView, stage: (typeof BADGE_STAGES)[number], selected: boolean) {
  el.className = cx('fw-pin', `fw-pin-${stage}`, selected && 'is-selected');
  el.setAttribute('aria-label', `${v.meadow.name}, ${STAGE_WORD[stage]}`);
  el.setAttribute('aria-pressed', String(selected));
  const img = v.meadow.photo ? `<img class="fw-pin-img" src="${photoUrl(v.meadow.photo.file)}" alt="" />` : '<span class="fw-pin-dot"></span>';
  el.innerHTML = `<span class="fw-pin-ring">${img}</span>`;
  el.style.zIndex = selected ? '2' : '1';
}

/** The four stage glyphs, so colour is never the only key. */
export function MapLegend() {
  return (
    <ul className="meadow-map-legend caption" aria-label="Map key">
      {(['peak', 'starting', 'fading', 'not-yet'] as const).map((s) => (
        <li key={s} className={`fw-pin-${s}`}>
          <StatusGlyph status={s} size={12} />
          <span>{STAGE_WORD[s]}</span>
        </li>
      ))}
    </ul>
  );
}
