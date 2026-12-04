/**
 * Loads the static JSON in /data/. Each file is fetched once and cached as a promise, so components can read it
 * with React's use() under a Suspense boundary. Files the nightly job writes are optional: a missing one reads as null.
 */
import type {
  ConditionsFile,
  DriveTimesFile,
  HomeAreasFile,
  MeadowFactsFile,
  MeadowFlowersFile,
  MeadowsFile,
  SightingsFile,
  SpeciesFile,
  StatusFile,
  TrailsFile,
  UsualTimingFile,
  WeeklyFile,
} from './types.ts';

const cache = new Map<string, Promise<unknown>>();

export function dataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/${path}`;
}

export function photoUrl(file: string): string {
  return `${import.meta.env.BASE_URL}photos/${file}`;
}

export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

export class DataError extends Error {
  constructor(
    readonly path: string,
    readonly offline: boolean,
  ) {
    super(offline ? `Offline: couldn't load ${path}` : `Couldn't load ${path}`);
  }
}

async function fetchJSON<T>(path: string, optional: boolean): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(dataUrl(path), { cache: 'no-cache' });
  } catch {
    throw new DataError(path, typeof navigator !== 'undefined' && !navigator.onLine);
  }
  if (res.status === 404 && optional) return null;
  if (!res.ok) throw new DataError(path, false);
  return (await res.json()) as T;
}

function load<T>(path: string, optional = false): Promise<T | null> {
  let p = cache.get(path) as Promise<T | null> | undefined;
  if (!p) {
    p = fetchJSON<T>(path, optional);
    cache.set(path, p);
    // A failed load can be tried again.
    p.catch(() => cache.delete(path));
  }
  return p;
}

async function required<T>(path: string): Promise<T> {
  const v = await load<T>(path);
  if (v == null) throw new DataError(path, false);
  return v;
}

export interface CoreData {
  meadows: MeadowsFile;
  status: StatusFile;
  timing: UsualTimingFile;
  weekly: WeeklyFile;
  drive: DriveTimesFile;
  homeAreas: HomeAreasFile;
  species: SpeciesFile;
  trails: TrailsFile;
  facts: MeadowFactsFile | null;
  flowers: MeadowFlowersFile | null;
  conditions: ConditionsFile | null;
}

let core: Promise<CoreData> | null = null;

/** Everything Discover and the meadow pages need, about 70 KB in all. */
export function loadCore(): Promise<CoreData> {
  if (!core) {
    core = Promise.all([
      required<MeadowsFile>('meadows.json'),
      required<StatusFile>('status.json'),
      required<UsualTimingFile>('usual-timing.json'),
      required<WeeklyFile>('weekly.json'),
      required<DriveTimesFile>('drive-times.json'),
      required<HomeAreasFile>('home-areas.json'),
      required<SpeciesFile>('species.json'),
      required<TrailsFile>('trails.json'),
      load<MeadowFactsFile>('meadow-facts.json', true),
      load<MeadowFlowersFile>('meadow-flowers.json', true),
      load<ConditionsFile>('conditions.json', true),
    ]).then(([meadows, status, timing, weekly, drive, homeAreas, species, trails, facts, flowers, conditions]) => ({
      meadows,
      status,
      timing,
      weekly,
      drive,
      homeAreas,
      species,
      trails,
      facts,
      flowers,
      conditions,
    }));
    core.catch(() => {
      core = null;
    });
  }
  return core;
}

/** This week's records at one meadow, or null before the nightly job has written them. */
export function loadSightings(meadowId: string): Promise<SightingsFile | null> {
  return load<SightingsFile>(`sightings/${meadowId}.json`, true);
}

/** Forget cached data, so the next read fetches again (Try again, back online). */
export function resetData(): void {
  cache.clear();
  core = null;
}
