/**
 * The map: MapLibre with AWS Terrain Tiles hillshade. Without a key it draws the app's own base map, Natural Earth
 * water, rivers, highways, borders, places and peaks around BC (public/map/), so it works with nothing to sign up
 * for. With VITE_PROTOMAPS_KEY it draws the Protomaps basemap in Fireweed's colours instead. Meadow pins are the
 * design system's MapPin markup, ringed in their stage colour, and follow the list's filters (build spec: Map).
 */
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { layers as basemapLayers, namedFlavor } from '@protomaps/basemaps';
import { Icon, IconButton, StatusGlyph } from '../ds/components.tsx';
import { Link } from 'react-router';
import type { HomeArea } from '../lib/types.ts';
import type { MeadowView } from '../lib/derive.ts';
import { badgeStage, STAGE_WORD, BADGE_STAGES } from '../lib/bloom.ts';
import { photoAt } from '../lib/data.ts';
import { cx } from '../lib/format.ts';
import { boldMapLabels, reduceMotion, useSettings } from '../lib/settings.ts';
import { useTheme, type Theme } from './useTheme.ts';
import { clusterPoints, CLUSTER_PX, NO_CLUSTER_ZOOM } from './cluster.ts';

// Bundled apps can't find MapLibre's worker beside its module, so point to the copy Vite emits.
maplibregl.setWorkerUrl(workerUrl);

/**
 * A Claude artifact serves no .pbf files, so its build packs the label glyphs into map/glyphs.json (base64 by
 * "fontstack/range"), and the map reads them through this protocol instead of fetching map/fonts/.
 */
const PACKED_GLYPHS = import.meta.env.VITE_TARGET === 'artifact';
if (PACKED_GLYPHS) {
  let packed: Promise<Record<string, string>> | null = null;
  maplibregl.addProtocol('fwglyphs', async (params) => {
    packed ??= fetch(local('map/glyphs.json')).then((r) => r.json() as Promise<Record<string, string>>);
    const key = decodeURIComponent(params.url.slice('fwglyphs://'.length));
    const b64 = (await packed)[key];
    if (!b64) throw new Error(`No glyphs for ${key}`);
    return { data: Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)).buffer };
  });
}

const KEY = import.meta.env.VITE_PROTOMAPS_KEY;
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
/** A Claude artifact can't load outside tiles, so its build draws the map without hillshade. */
const HILLSHADE = import.meta.env.VITE_TARGET !== 'artifact';
const OSM = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
const NATURAL_EARTH = '<a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a>';

/**
 * The app's own files, as absolute URLs (MapLibre resolves glyph templates against the style, not the page). Only
 * the base is resolved, against the page, so a relative base works and {fontstack} and {range} stay unencoded.
 */
function local(path: string): string {
  return `${new URL(import.meta.env.BASE_URL, document.baseURI).href}${path}`;
}

interface Palette {
  land: string;
  ink: string;
  muted: string;
  water: string;
  river: string;
  waterLabel: string;
  road: string;
  roadMajor: string;
  border: string;
}

/** Colours from tokens.css, plus the map's own water and line colours for each theme. */
function palette(theme: Theme): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const dark = theme === 'dark';
  return {
    land: v('--bg', dark ? '#1f1d1b' : '#efeae4'),
    ink: v('--ink', dark ? '#efeae4' : '#1f1d1b'),
    muted: v('--ink-muted', dark ? '#ada69e' : '#66605a'),
    water: dark ? '#18232a' : '#c5d3d8',
    river: dark ? '#26353e' : '#a8bec6',
    waterLabel: dark ? '#7f97a2' : '#4d6d79',
    road: dark ? 'rgba(239,234,228,0.10)' : 'rgba(31,29,27,0.13)',
    roadMajor: dark ? 'rgba(239,234,228,0.20)' : 'rgba(31,29,27,0.24)',
    border: dark ? 'rgba(239,234,228,0.34)' : 'rgba(31,29,27,0.36)',
  };
}

const kind = (k: string): ExpressionSpecification => ['==', ['get', 'kind'], k];

/** The keyless base map's layers, drawn from public/map/bc.json. */
function naturalEarthLayers(c: Palette, homeName: string | null): { below: LayerSpecification[]; above: LayerSpecification[] } {
  const label = { 'text-halo-color': c.land, 'text-halo-width': 1.4, 'text-halo-blur': 0.4 };
  const place = (id: string, maxRank: number, minRank: number, minzoom: number, size: number): LayerSpecification => ({
    id,
    type: 'symbol',
    source: 'base',
    minzoom,
    filter: ['all', kind('place'), ['<=', ['coalesce', ['get', 'rank'], 9], maxRank], ['>=', ['coalesce', ['get', 'rank'], 9], minRank], ['!=', ['get', 'name'], homeName ?? '']],
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': size,
      'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
      'text-radial-offset': 0.6,
      'text-padding': 4,
      'icon-allow-overlap': false,
    },
    paint: { 'text-color': c.muted, ...label },
  });
  return {
    // Water covers the relief; lines sit on top of both.
    below: [
      { id: 'ocean', type: 'fill', source: 'base', filter: kind('ocean'), paint: { 'fill-color': c.water } },
      { id: 'lakes', type: 'fill', source: 'base', filter: kind('lake'), paint: { 'fill-color': c.water } },
      {
        id: 'rivers',
        type: 'line',
        source: 'base',
        filter: kind('river'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.river, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.5, 8, 1.2, 11, 2] },
      },
      {
        id: 'roads',
        type: 'line',
        source: 'base',
        minzoom: 5,
        filter: kind('road'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'major'], 1], c.roadMajor, c.road],
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'major'], 1], 0.8, 0.5], 10, ['case', ['==', ['get', 'major'], 1], 2, 1.2]],
        },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'base',
        filter: kind('border'),
        paint: {
          'line-color': c.border,
          'line-width': ['case', ['==', ['get', 'level'], 0], 1.1, 0.8],
          'line-dasharray': ['case', ['==', ['get', 'level'], 0], ['literal', [4, 3]], ['literal', [1.5, 2.5]]],
        },
      },
    ],
    above: [
      {
        id: 'lake-labels',
        type: 'symbol',
        source: 'base',
        minzoom: 6,
        filter: ['all', kind('lake'), ['has', 'name']],
        layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Italic'], 'text-size': 11, 'text-max-width': 6, 'text-padding': 6 },
        paint: { 'text-color': c.waterLabel, ...label },
      },
      {
        id: 'peaks',
        type: 'symbol',
        source: 'base',
        minzoom: 6,
        filter: ['all', kind('peak'), ['has', 'name']],
        layout: {
          'text-field': ['format', '▲ ', { 'font-scale': 0.7 }, ['get', 'name'], {}, '\n', {}, ['concat', ['number-format', ['get', 'elevation'], { locale: 'en-CA' }], ' m'], { 'font-scale': 0.85 }],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-padding': 6,
        },
        paint: { 'text-color': c.muted, ...label },
      },
      place('places-major', 5, 0, 3, 13),
      place('places-mid', 7, 6, 6, 12),
      place('places-minor', 9, 8, 7.5, 11),
    ],
  };
}

function buildStyle(theme: Theme, home: HomeArea | null, bold = false): StyleSpecification {
  const style = baseStyle(theme, home);
  return bold ? boldenLabels(style) : style;
}

function baseStyle(theme: Theme, home: HomeArea | null): StyleSpecification {
  const c = palette(theme);
  const homeName = home ? home.routedFrom.replace(/^Downtown /, '') : null;
  const style: StyleSpecification = {
    version: 8,
    glyphs: KEY
      ? 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf'
      : PACKED_GLYPHS
        ? 'fwglyphs://{fontstack}/{range}'
        : local('map/fonts/{fontstack}/{range}.pbf'),
    sources: {
      ...(HILLSHADE ? { dem: { type: 'raster-dem' as const, tiles: [TERRAIN], encoding: 'terrarium' as const, tileSize: 256, maxzoom: 13, attribution: 'Terrain: Mapzen Terrain Tiles on AWS' } } : {}),
      places: {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: home ? [{ type: 'Feature', properties: { name: homeName }, geometry: { type: 'Point', coordinates: [home.lon, home.lat] } }] : [],
        },
      },
    },
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': c.land } }],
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
      background: c.land,
      earth: c.land,
      water: c.water,
      park_a: c.land,
      park_b: c.land,
      wood_a: c.land,
      wood_b: c.land,
      scrub_a: c.land,
      scrub_b: c.land,
    };
    const base = basemapLayers('protomaps', flavor, { lang: 'en' }).filter((l) => l.id !== 'background');
    // Relief sits on the land and under water, roads and labels.
    const at = base.findIndex((l) => l.id === 'water');
    style.layers.push(...base.slice(0, at < 0 ? 1 : at), ...(HILLSHADE ? [hillshade] : []), ...base.slice(at < 0 ? 1 : at));
  } else {
    style.sources.base = { type: 'geojson', data: local('map/bc.json'), attribution: NATURAL_EARTH };
    const ne = naturalEarthLayers(c, homeName);
    style.layers.push(...(HILLSHADE ? [hillshade] : []), ...ne.below, ...ne.above);
  }
  style.layers.push(
    { id: 'home-dot', type: 'circle', source: 'places', paint: { 'circle-radius': 5, 'circle-color': c.ink, 'circle-stroke-color': c.land, 'circle-stroke-width': 2 } },
    {
      id: 'home-label',
      type: 'symbol',
      source: 'places',
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 13, 'text-offset': [0.9, 0], 'text-anchor': 'left', 'text-allow-overlap': true },
      paint: { 'text-color': c.ink, 'text-halo-color': c.land, 'text-halo-width': 1.5 },
    },
  );
  return style;
}

/** Settings' Reduce motion, or the device's when Settings follows it: no fly-overs. */
function reducedMotion(): boolean {
  return reduceMotion();
}

/** Bolder map labels: medium weight and a wider halo on every label. */
function boldenLabels(style: StyleSpecification): StyleSpecification {
  for (const layer of style.layers) {
    if (layer.type !== 'symbol') continue;
    const layout = (layer.layout ?? {}) as Record<string, unknown>;
    const font = layout['text-font'];
    if (Array.isArray(font)) layout['text-font'] = font.map((f) => (typeof f === 'string' ? f.replace(/ Regular$/, ' Medium').replace(/ Italic$/, ' Medium') : f));
    const paint = (layer.paint ?? {}) as Record<string, unknown>;
    if (layout['text-field'] != null) {
      paint['text-halo-width'] = 2.4;
      layer.paint = paint as typeof layer.paint;
    }
  }
  return style;
}

export interface MeadowMapProps {
  views: MeadowView[];
  home: HomeArea | null;
  selected: string | null;
  /** A meadow pointed at in the list: its pin grows like a selected one, without opening anything. */
  highlight?: string | null;
  onSelect: (id: string | null) => void;
  /** The card for the selected meadow, drawn over the map's lower edge. */
  card?: React.ReactNode;
  className?: string;
  /** Space the map's controls and card keep from the edges, for floating navigation. */
  inset?: { top?: number; bottom?: number };
}

export function MeadowMap({ views, home, selected, highlight = null, onSelect, card, className, inset }: MeadowMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLButtonElement }>());
  const bubbles = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLButtonElement; members: MeadowView[] }>());
  const [failed, setFailed] = useState(false);
  const [locationOff, setLocationOff] = useState(false);
  const theme = useTheme();
  const bold = boldMapLabels(useSettings());
  const fitted = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const width = useRef(0);
  const latest = useRef({ views, selected, highlight, inset });
  latest.current = { views, selected, highlight, inset };
  const fitPadding = () => ({ top: 90 + (latest.current.inset?.top ?? 0), bottom: 150 + (latest.current.inset?.bottom ?? 0), left: 60, right: 80 });

  /**
   * Pins too close to tell apart at this zoom merge into a count bubble; choosing it zooms in until they part. The
   * selected meadow always shows as its own pin.
   */
  const recluster = () => {
    const m = map.current;
    if (!m) return;
    const { views, selected, highlight } = latest.current;
    const placed = views.map((v) => ({ item: v, ...m.project([v.meadow.point.lon, v.meadow.point.lat]) }));
    const groups = m.getZoom() >= NO_CLUSTER_ZOOM ? [] : clusterPoints(placed, CLUSTER_PX, (v) => v.meadow.id === selected).filter((g) => g.members.length > 1);
    const hidden = new Set<string>();
    const shown = new Set<string>();
    for (const g of groups) {
      const ids = g.members.map((v) => v.meadow.id);
      ids.forEach((id) => hidden.add(id));
      const key = [...ids].sort().join('+');
      shown.add(key);
      const at = m.unproject([g.x, g.y]);
      let entry = bubbles.current.get(key);
      if (entry) {
        entry.members = g.members;
        entry.marker.setLngLat(at);
      } else {
        const el = document.createElement('button');
        el.type = 'button';
        const made = { el, members: g.members, marker: new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(at).addTo(m) };
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          openCluster(made.members, el);
        });
        bubbles.current.set(key, made);
        entry = made;
      }
      renderBubble(entry.el, g.members, highlight);
    }
    bubbles.current.forEach(({ marker }, key) => {
      if (shown.has(key)) return;
      marker.remove();
      bubbles.current.delete(key);
    });
    markers.current.forEach(({ el }, id) => {
      el.style.display = hidden.has(id) ? 'none' : '';
    });
  };

  /**
   * Zooms in on a bubble's meadows. If the bubble had focus, focus moves to the first of them that now shows as a pin,
   * or to the smaller bubble still holding them.
   */
  const openCluster = (members: MeadowView[], from: HTMLElement) => {
    const m = map.current;
    if (!m) return;
    const bounds = new maplibregl.LngLatBounds();
    members.forEach((v) => bounds.extend([v.meadow.point.lon, v.meadow.point.lat]));
    const focused = document.activeElement === from;
    m.once('moveend', () => {
      recluster();
      if (!focused) return;
      const ids = members.map((v) => v.meadow.id);
      const pin = ids.map((id) => markers.current.get(id)?.el).find((el) => el && el.style.display !== 'none');
      const bubble = [...bubbles.current.values()].find((b) => b.members.some((v) => ids.includes(v.meadow.id)))?.el;
      (pin ?? bubble)?.focus();
    });
    m.fitBounds(bounds, { padding: fitPadding(), maxZoom: NO_CLUSTER_ZOOM, duration: reducedMotion() ? 0 : 500 });
  };

  /**
   * Keeps the map's left edge where it was when its width changes, as when the peek panel opens beside it, so the
   * map is cropped on the right rather than shifting under the pointer. Returns the map, resized.
   */
  const syncSize = () => {
    const m = map.current;
    const el = box.current;
    if (!m || !el) return m;
    const w = el.clientWidth;
    const was = width.current;
    width.current = w;
    if (!was || w === was) return m;
    m.resize();
    m.panBy([(w - was) / 2, 0], { animate: false });
    return m;
  };

  // Create the map once.
  useEffect(() => {
    if (!box.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({
        container: box.current,
        style: buildStyle(theme, home, bold),
        center: [home?.lon ?? -121.5, home?.lat ?? 50.2],
        zoom: 5.4,
        // The keyless base map covers this box only (scripts/basemap/build_basemap.py BBOX); past it the map would show
        // empty background, so the view stays inside.
        maxBounds: [
          [-140, 39.5],
          [-109.5, 61],
        ],
        renderWorldCopies: false,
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
    // On a narrow map the credits start folded into their (i) button, which opens them; open, they would cover the
    // pins along the bottom until the first drag (MapLibre's compact default).
    m.once('load', () => {
      if ((box.current?.clientWidth ?? 0) > 640) return;
      const attrib = box.current?.querySelector('.maplibregl-ctrl-attrib');
      attrib?.classList.remove('maplibregl-compact-show');
      attrib?.removeAttribute('open');
    });
    m.on('click', (e) => {
      if ((e.originalEvent.target as HTMLElement).closest('.fw-pin')) return;
      onSelectRef.current(null);
    });
    m.on('error', () => {
      /* A tile that fails to load (offline, a blocked host) leaves the rest of the map working. */
    });
    m.on('zoomend', () => recluster());
    map.current = m;
    width.current = box.current.clientWidth;
    const watch = new ResizeObserver(() => syncSize());
    watch.observe(box.current);
    return () => {
      watch.disconnect();
      markers.current.forEach(({ marker }) => marker.remove());
      markers.current.clear();
      bubbles.current.forEach(({ marker }) => marker.remove());
      bubbles.current.clear();
      m.remove();
      map.current = null;
      fitted.current = false;
    };
    // The map is created once; theme and home changes restyle it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restyle on theme, home-area or label-weight change.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.setStyle(buildStyle(theme, home, bold), { diff: false });
  }, [theme, home, bold]);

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
      renderPin(entry.el, v, stage, selected === id, highlight === id);
    }
    if (!fitted.current && views.length) {
      const b = new maplibregl.LngLatBounds();
      views.forEach((v) => b.extend([v.meadow.point.lon, v.meadow.point.lat]));
      if (home) b.extend([home.lon, home.lat]);
      m.fitBounds(b, { padding: fitPadding(), maxZoom: 9, animate: false });
      fitted.current = true;
    }
    recluster();
    // recluster and fitPadding read the latest props through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, selected, highlight, home, inset?.top, inset?.bottom]);

  // Bring the selected pin into view, after any change in the map's width that came with it (the peek panel).
  useEffect(() => {
    const m = syncSize();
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
        /* Location off: drive times keep coming from the home area; nothing breaks, and the map says so. */
        setLocationOff(true);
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
      {(card || locationOff) && (
        <div className="meadow-map-card">
          {locationOff && (
            <div className="map-locoff body-sm" role="status">
              <Icon name="locate-off" size={20} />
              <span className="map-locoff-text">
                <span className="label">Location is off</span>
                <span className="caption muted">Drive times from {home?.name ?? 'your home area'}</span>
              </span>
              <Link to="/settings/home-area" className="fw-btn fw-btn-outline fw-btn-sm label">
                <span>Turn on</span>
              </Link>
              <IconButton icon="x" label="Dismiss" variant="surface" size="sm" onClick={() => setLocationOff(false)} />
            </div>
          )}
          {card}
        </div>
      )}
    </div>
  );
}

function renderPin(el: HTMLButtonElement, v: MeadowView, stage: (typeof BADGE_STAGES)[number], selected: boolean, highlighted = false) {
  // Toggle our classes rather than set className: MapLibre's own (maplibregl-marker) position the pin over its place.
  el.classList.add('fw-pin');
  for (const s of BADGE_STAGES) el.classList.toggle(`fw-pin-${s}`, s === stage);
  el.classList.toggle('is-selected', selected);
  el.classList.toggle('is-highlighted', highlighted && !selected);
  el.dataset.meadow = v.meadow.id;
  el.setAttribute('aria-label', `${v.meadow.name}, ${STAGE_WORD[stage]}`);
  el.setAttribute('aria-pressed', String(selected));
  el.style.zIndex = selected || highlighted ? '2' : '1';
  // Redraw the pin's insides only when they change, so pointing along the list doesn't reload its photo.
  const key = `${stage}|${v.meadow.photo?.file ?? ''}`;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const glyph = { 'not-yet': '', starting: '<path d="M7 7 L7 1.75 A5.25 5.25 0 0 1 12.25 7 Z" fill="currentColor"/>', peak: '<circle cx="7" cy="7" r="5.25" fill="currentColor"/>', fading: '<path d="M7 1.75 A5.25 5.25 0 0 0 7 12.25 Z" fill="currentColor"/>' }[stage];
  const dot = `<span class="fw-pin-dot fw-pin-glyph"><svg width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/>${glyph}</svg></span>`;
  // A pin is 40 px: the 240 px copy stays sharp on any screen.
  const img = v.meadow.photo ? `<img class="fw-pin-img" src="${photoAt(v.meadow.photo.file, 120)}" alt="" />` : dot;
  el.innerHTML = `<span class="fw-pin-ring">${img}</span>`;
}

/** A count bubble: how many meadows, and for screen readers which ones and their stages. */
function renderBubble(el: HTMLButtonElement, members: MeadowView[], highlight: string | null) {
  el.classList.add('fw-cluster');
  el.classList.toggle('is-highlighted', members.some((v) => v.meadow.id === highlight));
  el.textContent = String(members.length);
  const which = members.map((v) => `${v.meadow.name}, ${STAGE_WORD[badgeStage(v.status.stage)]}`).join('; ');
  el.setAttribute('aria-label', `${members.length} meadows: ${which}. Zoom in to see them`);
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
