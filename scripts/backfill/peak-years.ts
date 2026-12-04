/**
 * "Peak in other years" on Why this date: when peak fell at each meadow in each of the last five seasons, from
 * people posting iNaturalist sightings of the flowers Fireweed tracks (research grade and needs ID), week by week
 * from mid-May to mid-October.
 *
 *   node scripts/backfill/peak-years.ts --fetch    # reads iNaturalist (about 15 minutes) and prints the weekly
 *                                                  # people counts, for scripts/backfill/season-people.json
 *   node scripts/backfill/peak-years.ts            # works out public/data/peak-years.json from that file
 *
 * The counts are kept so the rule (peaks.ts) can change without asking iNaturalist again.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays, mondayOf } from '../../src/lib/dates.ts';
import type { MeadowsFile, PeakYearsFile, SpeciesFile, UsualTimingFile } from '../../src/lib/types.ts';
import { weekCounts } from '../nightly/aggregate.ts';
import { seasonPeak } from './peaks.ts';

const YEARS = [2021, 2022, 2023, 2024, 2025];
const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, '..', '..', 'public', 'data');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), 'utf8')) as T;
const meadows = read<MeadowsFile>('meadows.json').meadows;

/** People who posted each week of each season: weeks from the Monday after May 15 to the one before October 15. */
export interface SeasonPeopleFile {
  about: string;
  /** Mondays the counts start on, per year. */
  firstWeek: Record<string, string>;
  meadows: Record<string, Record<string, number[]>>;
}

const firstWeek = (year: number) => mondayOf(`${year}-05-18`);

if (process.argv.includes('--fetch')) {
  const { observations, taxonId } = await import('../nightly/sources.ts');
  const species = read<SpeciesFile>('species.json').species;
  const ids: number[] = [];
  for (const s of species) {
    const id = await taxonId(s.latin);
    if (id) ids.push(id);
  }
  const out: SeasonPeopleFile = {
    about: `People posting iNaturalist sightings of Fireweed’s tracked flowers each week, mid-May to mid-October, fetched ${new Date().toISOString().slice(0, 10)}.`,
    firstWeek: Object.fromEntries(YEARS.map((y) => [y, firstWeek(y)])),
    meadows: {},
  };
  for (const m of meadows) {
    out.meadows[m.id] = {};
    for (const year of YEARS) {
      const obs = await observations({ lat: m.point.lat, lon: m.point.lon, radiusKm: m.radiusKm }, `${year}-05-15`, `${year}-10-15`, { taxon_id: ids.join(',') }, 4000);
      const counts: number[] = [];
      for (let w = firstWeek(year); w <= `${year}-10-12`; w = addDays(w, 7)) counts.push(weekCounts(obs, w).people);
      out.meadows[m.id]![year] = counts;
      console.error(`${m.id} ${year}: ${obs.length} sightings, people by week ${counts.join(' ')}`);
    }
  }
  console.log(`--- season-people.json ---\n${JSON.stringify(out)}\n--- end ---`);
} else {
  const counts = JSON.parse(readFileSync(join(here, 'season-people.json'), 'utf8')) as SeasonPeopleFile;
  const timing = read<UsualTimingFile>('usual-timing.json').meadows;
  const file: PeakYearsFile = {
    about: `When peak fell in each of the last five seasons, from people posting iNaturalist sightings of Fireweed’s tracked flowers each week (scripts/backfill: a 3-week mean, peak the weeks at 85% of the busiest or more, the busiest within five weeks of the usual one). Null where too few people posted. ${counts.about}`,
    years: YEARS,
    meadows: {},
  };
  for (const m of meadows) {
    const usual = timing[m.id]?.busiestWeek;
    file.meadows[m.id] = YEARS.map((year) => {
      const people = counts.meadows[m.id]?.[year] ?? [];
      const weeks = people.map((p, i) => ({ weekOf: addDays(counts.firstWeek[year]!, 7 * i), people: p }));
      const peak = seasonPeak(weeks, usual ? mondayOf(`${year}-${usual}`) : undefined);
      return peak ? { year, ...peak } : { year, from: null, to: null, people: Math.max(0, ...people) };
    });
    console.log(`${m.id}: ${file.meadows[m.id]!.map((y) => (y.from ? `${y.year} ${y.from.slice(5)}–${y.to!.slice(5)} (${y.people})` : `${y.year} –`)).join(' · ')}`);
  }
  writeFileSync(join(dataDir, 'peak-years.json'), JSON.stringify(file, null, 2) + '\n');
}
