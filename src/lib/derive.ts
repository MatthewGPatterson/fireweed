/** Joins the data files into what screens show, so Discover, the map and the meadow pages read the same numbers. */
import type { CoreData } from './data.ts';
import type { HomeArea, Meadow, MeadowConditions, MeadowFacts, MeadowStatus, UsualTiming, WeeklyMeadow } from './types.ts';
import { STAGE_ORDER, badgeStage } from './bloom.ts';
import type { Settings } from './settings.ts';

/** Meadows on Vancouver Island: from the mainland the drive includes a ferry, and the other way round. */
const ISLAND = new Set(['paradise', 'arrowsmith']);

export interface MeadowView {
  meadow: Meadow;
  status: MeadowStatus;
  timing: UsualTiming;
  weekly?: WeeklyMeadow;
  facts?: MeadowFacts;
  conditions?: MeadowConditions;
  /** From the chosen home area. */
  driveMinutes: number | null;
  driveKm: number | null;
  ferry: boolean;
  saved: boolean;
}

export function homeArea(data: CoreData, settings: Settings): HomeArea {
  const areas = data.homeAreas.areas;
  return areas.find((a) => a.id === settings.homeArea) ?? areas[0]!;
}

/** "Near Vancouver": the name people use, from the point drive times start at. */
export function nearLabel(area: HomeArea): string {
  return `Near ${area.routedFrom.replace(/^Downtown /, '')}`;
}

export function meadowView(data: CoreData, settings: Settings, meadow: Meadow): MeadowView | null {
  const status = data.status.meadows[meadow.id];
  const timing = data.timing.meadows[meadow.id];
  if (!status || !timing) return null;
  const area = homeArea(data, settings);
  const view: MeadowView = {
    meadow,
    status,
    timing,
    driveMinutes: data.drive.minutes[area.id]?.[meadow.id] ?? null,
    driveKm: data.drive.km[area.id]?.[meadow.id] ?? null,
    ferry: ISLAND.has(meadow.id) !== (area.id === 'island'),
    saved: settings.saved.includes(meadow.id),
  };
  const w = data.weekly.meadows[meadow.id];
  if (w) view.weekly = w;
  const f = data.facts?.meadows[meadow.id];
  if (f) view.facts = f;
  const c = data.conditions?.meadows[meadow.id];
  if (c) view.conditions = c;
  return view;
}

export function allViews(data: CoreData, settings: Settings): MeadowView[] {
  return data.meadows.meadows.map((m) => meadowView(data, settings, m)).filter((v): v is MeadowView => v != null);
}

export function findView(data: CoreData, settings: Settings, id: string): MeadowView | null {
  const m = data.meadows.meadows.find((x) => x.id === id);
  return m ? meadowView(data, settings, m) : null;
}

/** Live meadows first, then the shortest drive. */
function byLiveThenDrive(a: MeadowView, b: MeadowView): number {
  const live = Number(b.status.source === 'live') - Number(a.status.source === 'live');
  if (live) return live;
  return (a.driveMinutes ?? 1e9) - (b.driveMinutes ?? 1e9);
}

export interface DiscoverLists {
  /** Meadows Discover lists: within the drive time and not hidden. */
  reachable: MeadowView[];
  peakNow: MeadowView[];
  /** Starting now, or not yet but peaking within the next few weeks: soonest peak first. */
  coming: MeadowView[];
  starting: MeadowView[];
  /** Across every meadow, for the "This weekend across BC" counts. */
  counts: { peak: number; starting: number; fading: number };
  /** Live meadows this week, across BC. */
  people: number;
  sightings: number;
}

export function discoverLists(data: CoreData, settings: Settings): DiscoverLists {
  const views = allViews(data, settings);
  const reachable = views.filter(
    (v) => v.driveMinutes != null && v.driveMinutes <= settings.maxDrive && !settings.hidden.includes(v.meadow.id),
  );
  const asOf = data.status.asOf;
  const peakNow = reachable.filter((v) => v.status.stage === 'peak').sort(byLiveThenDrive);
  const starting = reachable.filter((v) => v.status.stage === 'starting').sort(byLiveThenDrive);
  const peakStart = (v: MeadowView) => `${asOf.slice(0, 4)}-${v.timing.peak}`;
  const coming = reachable
    .filter((v) => v.status.stage === 'starting' || v.status.stage === 'not-yet')
    .sort((a, b) => peakStart(a).localeCompare(peakStart(b)) || byLiveThenDrive(a, b));
  const counts = { peak: 0, starting: 0, fading: 0 };
  let people = 0;
  let sightings = 0;
  for (const v of views) {
    const s = badgeStage(v.status.stage);
    if (v.status.stage !== 'over' && s !== 'not-yet') counts[s] += 1;
    if (v.status.source === 'live') {
      people += v.status.people ?? 0;
      sightings += v.status.sightings ?? 0;
    }
  }
  return { reachable, peakNow, coming, starting, counts, people, sightings };
}

/** Lists sort by stage, then live first, then drive. */
export function byStage(a: MeadowView, b: MeadowView): number {
  return STAGE_ORDER[a.status.stage] - STAGE_ORDER[b.status.stage] || byLiveThenDrive(a, b);
}

/** "Mount Revelstoke" from "Mount Revelstoke National Park"; "Garibaldi Park" stays. For compact rows. */
export function shortPark(park: string): string {
  return park.replace(/ National Park$/, '').replace(/ Park and resort$/, '');
}
