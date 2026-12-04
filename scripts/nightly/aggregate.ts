/**
 * The nightly job's arithmetic, kept free of network calls so it can be tested: people and sightings per week,
 * flowering tags, this week's records, the flowers at each meadow and the weather.
 */
import { addDays, mondayOf } from '../../src/lib/dates.ts';
import type { BcMonth, BadgeStage, ForecastDay, MeadowFlower, SightingRecord, Species, WeeklyFile, WeeklyMeadow } from '../../src/lib/types.ts';

/** One iNaturalist observation, reduced to what Fireweed uses. */
export interface Obs {
  id: number;
  user: string;
  /** YYYY-MM-DD, as the observer's device recorded it. */
  observedOn: string;
  observedAt: string | null;
  grade: string;
  url: string;
  /** The taxon's scientific name, such as "Erigeron peregrinus". */
  taxonName: string | null;
  commonName: string | null;
  photo: { url: string; licence: string | null; attribution: string } | null;
}

const inWeek = (day: string, weekStart: string) => day >= weekStart && day <= addDays(weekStart, 6);

/** People are distinct observers, so one person's big upload can't fake a peak (bloom rules). */
export function weekCounts(obs: Obs[], weekStart: string): { people: number; sightings: number } {
  const week = obs.filter((o) => inWeek(o.observedOn, weekStart));
  return { people: new Set(week.map((o) => o.user)).size, sightings: week.length };
}

export function distinctPeople(obs: Obs[]): number {
  return new Set(obs.map((o) => o.user)).size;
}

const LICENCES: Record<string, string> = {
  cc0: 'CC0',
  'cc-by': 'CC BY 4.0',
  'cc-by-sa': 'CC BY-SA 4.0',
  'cc-by-nd': 'CC BY-ND 4.0',
  'cc-by-nc': 'CC BY-NC 4.0',
  'cc-by-nc-sa': 'CC BY-NC-SA 4.0',
  'cc-by-nc-nd': 'CC BY-NC-ND 4.0',
};

/** "(c) Ana Hikes, some rights reserved (CC BY-NC)" → "Ana Hikes". */
export function creditName(attribution: string, fallback: string): string {
  const m = attribution.match(/^\(c\)\s*(.+?),\s/i);
  return m?.[1]?.trim() || fallback;
}

/** Binomial, lower case, for matching iNaturalist taxa to Fireweed's flowers. */
export function binomial(name: string): string {
  return name.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
}

/** This week's records for the sightings page, newest first. Photos without a Creative Commons licence are dropped. */
export function sightingRecords(obs: Obs[], speciesByLatin: Map<string, Species>, limit = 120): SightingRecord[] {
  return [...obs]
    .sort((a, b) => (b.observedAt ?? b.observedOn).localeCompare(a.observedAt ?? a.observedOn))
    .slice(0, limit)
    .map((o) => {
      const ours = o.taxonName ? speciesByLatin.get(binomial(o.taxonName)) : undefined;
      const rec: SightingRecord = {
        species: ours?.id ?? o.commonName ?? o.taxonName ?? '',
        observer: `@${o.user}`,
        observedAt: o.observedAt ?? `${o.observedOn}T12:00:00-07:00`,
        grade: o.grade,
        url: o.url,
      };
      const licence = o.photo?.licence ? LICENCES[o.photo.licence.toLowerCase()] : undefined;
      if (o.photo && licence) {
        rec.photo = {
          url: o.photo.url.replace('/square.', '/medium.'),
          licence,
          credit: creditName(o.photo.attribution, o.user),
          alt: `${ours?.common ?? o.commonName ?? o.taxonName ?? 'A plant'}, photographed by ${creditName(o.photo.attribution, o.user)}`,
        };
      }
      return rec;
    });
}

/**
 * Fireweed's flowers seen at a meadow this season. Seen this week: the meadow's stage (a flower seen before the
 * usual start counts as Starting). Seen earlier but not this week: Fading, with the last date it was seen. When no
 * one posted at the meadow this week, not being seen says nothing, so a flower seen in the two weeks before keeps
 * the meadow's stage; only older ones fade.
 */
export function meadowFlowers(trackedObs: Obs[], weekStart: string, meadowStage: BadgeStage, speciesByLatin: Map<string, Species>, postedThisWeek = true): MeadowFlower[] {
  const byId = new Map<string, { week: number; last: string }>();
  for (const o of trackedObs) {
    const s = o.taxonName ? speciesByLatin.get(binomial(o.taxonName)) : undefined;
    if (!s) continue;
    const e = byId.get(s.id) ?? { week: 0, last: '' };
    if (inWeek(o.observedOn, weekStart)) e.week += 1;
    if (o.observedOn > e.last) e.last = o.observedOn;
    byId.set(s.id, e);
  }
  const live: BadgeStage = meadowStage === 'not-yet' ? 'starting' : meadowStage;
  const recently = addDays(weekStart, -14);
  const stillOut = (e: { week: number; last: string }) => e.week > 0 || (!postedThisWeek && e.last >= recently);
  return [...byId.entries()]
    .map(([id, e]) => ({ id, stage: stillOut(e) ? live : ('fading' as BadgeStage), sightingsThisWeek: e.week, lastSeen: e.last }))
    .sort((a, b) => b.sightingsThisWeek - a.sightingsThisWeek || b.lastSeen.localeCompare(a.lastSeen));
}

/**
 * People and sightings in each of `weeks`, as the nightly job would have counted them on `until`: nothing after
 * that day, so its own week is counted as far as it had gone. A backfill's way to fill a whole season at once.
 */
export function seasonCounts(obs: Obs[], weeks: string[], until?: string): { people: number[]; sightings: number[] } {
  const seen = until ? obs.filter((o) => o.observedOn <= until) : obs;
  const counts = weeks.map((w) => weekCounts(seen, w));
  return { people: counts.map((c) => c.people), sightings: counts.map((c) => c.sightings) };
}

/**
 * The photos Recent photos shows (the first `n` with a Creative Commons licence), each with the file it's kept in
 * under public/, for a fixed day whose photos have to load where outside hosts can't.
 */
export function photosToKeep(records: SightingRecord[], meadowId: string, n = 3): { record: SightingRecord; file: string }[] {
  return records
    .filter((r) => r.photo && !/all rights reserved/i.test(r.photo.licence))
    .slice(0, n)
    .map((record) => ({ record, file: `photos/sightings/${meadowId}-${record.url.split('/').pop()}.jpg` }));
}

/** The weeks a season's file covers: Mondays from late April to late October. */
export function seasonWeeks(year: number): string[] {
  const first = mondayOf(`${year}-04-20`);
  return Array.from({ length: 28 }, (_, i) => addDays(first, i * 7));
}

/**
 * Starts a new year's weekly file: this year's counts empty, last year's moved to peopleLastYear by week of the
 * season, and the usual curve kept, moved to the same week.
 */
export function rollWeekly(file: WeeklyFile, year: number): WeeklyFile {
  if (file.year === year) return file;
  const weeks = seasonWeeks(year);
  const meadows: Record<string, WeeklyMeadow> = {};
  for (const [id, m] of Object.entries(file.meadows)) {
    const shift = Math.round((Date.parse(weeks[0]!) - Date.parse(m.weekStarts[0]!)) / (7 * 86400000));
    const firstWeek = addDays(m.usualCurve.firstWeek, shift * 7);
    meadows[id] = {
      weekStarts: weeks,
      people: weeks.map(() => 0),
      sightings: weeks.map(() => 0),
      peopleLastYear: weeks.map((_, i) => m.people[i] ?? 0),
      usualCurve: { firstWeek, people: m.usualCurve.people },
    };
  }
  return { ...file, year, meadows };
}

/** Sets one meadow's counts for one week; adds the meadow if the file doesn't have it yet. */
export function setWeek(file: WeeklyFile, meadowId: string, weekStart: string, c: { people: number; sightings: number }): WeeklyFile {
  const weeks = seasonWeeks(file.year);
  const m: WeeklyMeadow = file.meadows[meadowId] ?? {
    weekStarts: weeks,
    people: weeks.map(() => 0),
    sightings: weeks.map(() => 0),
    peopleLastYear: weeks.map(() => 0),
    usualCurve: { firstWeek: weeks[0]!, people: [] },
  };
  const i = m.weekStarts.indexOf(weekStart);
  if (i < 0) return file;
  const people = [...m.people];
  const sightings = [...m.sightings];
  people[i] = c.people;
  sightings[i] = c.sightings;
  return { ...file, meadows: { ...file.meadows, [meadowId]: { ...m, people, sightings } } };
}

/** WMO weather codes in a word or two. */
export function weatherSummary(code: number): string {
  if (code <= 1) return 'Sunny';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95) return 'Thunderstorms';
  return '';
}

/** Open-Meteo's daily forecast for one place, as Plan a visit reads it. On sunny days, the best light is the first three hours after sunrise. */
export function forecastDays(daily: { time: string[]; temperature_2m_max: (number | null)[]; weather_code: (number | null)[]; sunrise?: string[] }): ForecastDay[] {
  return daily.time.map((date, i) => {
    const code = daily.weather_code[i];
    const summary = code == null ? '' : weatherSummary(code);
    const high = daily.temperature_2m_max[i];
    const day: ForecastDay = { date, high: high == null ? null : Math.round(high), summary };
    const sunrise = daily.sunrise?.[i];
    if (summary === 'Sunny' && sunrise) {
      const [h, m] = sunrise.slice(11, 16).split(':').map(Number);
      const mins = h! * 60 + m! + 180;
      const rounded = Math.round(mins / 30) * 30;
      day.bestLight = `Before ${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
    }
    return day;
  });
}

/** The month `n` months after YYYY-MM (n may be negative). */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * The last 12 months of flowering sightings across BC, each beside the same month a year before. The current month
 * counts from the 20th; before that it's too short to compare, so the 12 months end with last month.
 */
export function monthsBack(hist: Record<string, number>, day: string): BcMonth[] {
  const at = (month: string) => hist[`${month}-01`] ?? 0;
  const last = Number(day.slice(8, 10)) >= 20 ? day.slice(0, 7) : shiftMonth(day.slice(0, 7), -1);
  return Array.from({ length: 12 }, (_, i) => {
    const month = shiftMonth(last, i - 11);
    return { month, count: at(month), lastYear: at(shiftMonth(month, -12)) };
  });
}
