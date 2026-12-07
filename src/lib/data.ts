/**
 * Loads the static JSON in /data/. Each file is fetched once and cached as a promise, so components can read it
 * with React's use() under a Suspense boundary. Files the nightly job writes are optional: a missing one reads as null.
 */
import { useSyncExternalStore } from 'react';
import type {
  BcMonthsFile,
  ConditionsFile,
  DriveTimesFile,
  HomeAreasFile,
  MeadowFactsFile,
  MeadowFlowersFile,
  MeadowsFile,
  PeakYearsFile,
  SightingRecord,
  SightingsFile,
  SpeciesFile,
  StatusFile,
  TrailsFile,
  UsualTimingFile,
  WeeklyFile,
} from './types.ts';

import { copyAt, srcSetFor } from './photos.ts';

const cache = new Map<string, Promise<unknown>>();

export function dataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/${path}`;
}

export function photoUrl(file: string): string {
  return `${import.meta.env.BASE_URL}photos/${file}`;
}

/** A photo's copies for srcset, smallest first: its WebP copies in photos/sized/, then the original JPEG. */
export function photoSrcSet(file: string): string | undefined {
  return srcSetFor(file, photoUrl);
}

/** The smallest copy at least `min` pixels wide, for a photo that can't take srcset (a map pin drawn as HTML). */
export function photoAt(file: string, min: number): string {
  return copyAt(file, min, photoUrl);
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

/** Requests index.html started before the app's code arrived, by path under data/. Each is taken once. */
const early = (globalThis as { fireweedEarly?: Record<string, Promise<Response>> }).fireweedEarly ?? {};

async function fetchJSON<T>(path: string, optional: boolean): Promise<T | null> {
  let res: Response;
  try {
    const started = early[path];
    delete early[path];
    res = await (started ?? fetch(dataUrl(path), { cache: 'no-cache' }));
  } catch {
    throw new DataError(path, typeof navigator !== 'undefined' && !navigator.onLine);
  }
  // A host that answers every address with the app's own page (vite preview, single-page-app rewrites) says 200 for a
  // file that isn't there: that counts as missing too.
  const missing = res.status === 404 || (res.ok && (res.headers.get('content-type') ?? '').includes('text/html'));
  if (missing && optional) return null;
  if (!res.ok || missing) throw new DataError(path, false);
  try {
    return (await res.json()) as T;
  } catch {
    throw new DataError(path, false);
  }
}

/**
 * Notes a promise's outcome on it once it settles, the way React's use() reads it, so a page drawn after its data is in
 * shows straight away. Otherwise use() waits a moment on a promise it hasn't seen, and React then holds the page back
 * for up to 300 ms after the loading state it showed meanwhile.
 */
function settled<T>(p: Promise<T>): Promise<T> {
  // Braces matter: Object.assign returns the promise itself, and a handler returning it would hand its failure on to a
  // promise nobody handles.
  p.then(
    (value) => {
      Object.assign(p, { status: 'fulfilled', value });
    },
    (reason: unknown) => {
      Object.assign(p, { status: 'rejected', reason });
    },
  );
  return p;
}

function load<T>(path: string, optional = false): Promise<T | null> {
  let p = cache.get(path) as Promise<T | null> | undefined;
  if (!p) {
    // A failed load stays failed, so the page shows its error instead of asking again on every render (the same
    // promise has to come back for that). Try again and coming back online clear it: refreshData().
    p = settled(fetchJSON<T>(path, optional));
    cache.set(path, p);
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
    core = settled(Promise.all([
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
    })));
  }
  return core;
}

/** The preview inside Claude may only load its own files, so photos hosted elsewhere can't show there. */
const REMOTE_PHOTOS = import.meta.env.VITE_TARGET !== 'artifact';

/**
 * Where a sighting's photo loads from: iNaturalist's address, or the copy kept with the app. Null in the preview for a
 * photo hosted elsewhere, so it shows as an empty thumbnail rather than a broken image.
 */
export function sightingPhotoSrc(url: string): string | null {
  if (!/^https?:/.test(url)) return assetUrl(url);
  return REMOTE_PHOTOS ? url : null;
}

/**
 * The photos Recent photos and the photo viewer show, newest first: Creative Commons ones only, never all rights
 * reserved, and only ones that can load here.
 */
export function shownPhotos(records: SightingRecord[]): SightingRecord[] {
  return records.filter((r) => r.photo && !/all rights reserved/i.test(r.photo.licence) && sightingPhotoSrc(r.photo.url) != null).slice(0, 12);
}

/** This week's records at one meadow, or null before the nightly job has written them. */
export function loadSightings(meadowId: string): Promise<SightingsFile | null> {
  return load<SightingsFile>(`sightings/${meadowId}.json`, true);
}

const soft = new Map<string, Promise<SightingsFile | null>>();

/**
 * A meadow's sightings for a part of a page that can do without them (the meadow page's recent photos): null when the
 * file didn't load, offline say, so the rest of the page still shows. Cached like loadSightings, until refreshData().
 */
export function sightingsIfLoaded(meadowId: string): Promise<SightingsFile | null> {
  let p = soft.get(meadowId);
  if (!p) {
    p = settled(loadSightings(meadowId).catch(() => null));
    soft.set(meadowId, p);
  }
  return p;
}

/**
 * Reads the data the page at this address opens with: everything loadCore() reads, and on a meadow page that meadow's
 * sightings. index.html has usually fetched these already, so this mostly waits on reading the JSON.
 */
export function warmData(address: string): Promise<unknown> {
  const meadow = /\/meadows\/([a-z0-9-]+)/.exec(address)?.[1];
  return Promise.all([loadCore(), meadow ? loadSightings(meadow) : null]);
}

/** Flowering sightings across BC for the last 12 months (the off-season chart), or null before they're fetched. */
export function loadBcMonths(): Promise<BcMonthsFile | null> {
  return load<BcMonthsFile>('bc-months.json', true);
}

/** When peak fell at each meadow in each of the last five seasons, or null before the backfill has written it. */
export function loadPeakYears(): Promise<PeakYearsFile | null> {
  return load<PeakYearsFile>('peak-years.json', true);
}

/** Forget cached data, so the next read fetches again (Try again, back online). */
export function resetData(): void {
  cache.clear();
  soft.clear();
  core = null;
}

let version = 0;
const versionListeners = new Set<() => void>();

/** Fetch everything again and redraw the page with it: Try again, and coming back online. */
export function refreshData(): void {
  resetData();
  version += 1;
  versionListeners.forEach((l) => l());
}

export function useDataVersion(): number {
  return useSyncExternalStore(
    (l) => {
      versionListeners.add(l);
      return () => versionListeners.delete(l);
    },
    () => version,
    () => version,
  );
}

function subscribeOnline(l: () => void): () => void {
  window.addEventListener('online', l);
  window.addEventListener('offline', l);
  return () => {
    window.removeEventListener('online', l);
    window.removeEventListener('offline', l);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}
