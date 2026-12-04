/**
 * One-off backfill for "Peak in other years" on Why this date: when peak fell at each meadow in each of the last
 * five seasons, from people posting iNaturalist sightings of the flowers Fireweed tracks (research grade and needs
 * ID), week by week from mid-May to mid-October. About 300 requests, one a second: five minutes or so.
 *
 *   node scripts/backfill/peak-years.ts            # writes public/data/peak-years.json
 *   node scripts/backfill/peak-years.ts --print    # prints it between markers instead, for a run in GitHub Actions
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays, mondayOf } from '../../src/lib/dates.ts';
import type { MeadowsFile, PeakYearsFile, SpeciesFile } from '../../src/lib/types.ts';
import { weekCounts } from '../nightly/aggregate.ts';
import { observations, taxonId } from '../nightly/sources.ts';
import { seasonPeak } from './peaks.ts';

const YEARS = [2021, 2022, 2023, 2024, 2025];
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), 'utf8')) as T;
const meadows = read<MeadowsFile>('meadows.json').meadows;
const species = read<SpeciesFile>('species.json').species;

const ids: number[] = [];
for (const s of species) {
  const id = await taxonId(s.latin);
  if (id) ids.push(id);
}

const file: PeakYearsFile = {
  about: `When peak fell in each of the last five seasons, from people posting iNaturalist sightings of Fireweed’s tracked flowers each week (a 3-week mean; peak is the weeks at 85% of the busiest or more). Null where too few people posted. Worked out ${new Date().toISOString().slice(0, 10)}.`,
  years: YEARS,
  meadows: {},
};
for (const m of meadows) {
  const circle = { lat: m.point.lat, lon: m.point.lon, radiusKm: m.radiusKm };
  file.meadows[m.id] = [];
  for (const year of YEARS) {
    const obs = await observations(circle, `${year}-05-15`, `${year}-10-15`, { taxon_id: ids.join(',') }, 4000);
    const weeks = [];
    for (let w = mondayOf(`${year}-05-18`); w <= `${year}-10-12`; w = addDays(w, 7)) weeks.push({ weekOf: w, people: weekCounts(obs, w).people });
    const peak = seasonPeak(weeks);
    file.meadows[m.id]!.push(peak ? { year, ...peak } : { year, from: null, to: null, people: Math.max(0, ...weeks.map((x) => x.people)) });
    console.error(`${m.id} ${year}: ${obs.length} sightings → ${peak ? `${peak.from} to ${peak.to} (${peak.people} people)` : 'too few'}`);
  }
}

const json = JSON.stringify(file, null, 2) + '\n';
if (process.argv.includes('--print')) console.log(`--- peak-years.json ---\n${json}--- end ---`);
else writeFileSync(join(dataDir, 'peak-years.json'), json);
