/**
 * Fills the preview's fixed day (Saturday, July 18, 2026) for the meadows the designs' samples don't cover, from
 * iNaturalist, the way the nightly job would have seen them that day:
 *
 *   - people and sightings each week of the 2026 season up to that day, and people each week of 2025 (weekly.json)
 *   - Fireweed's flowers seen there from May 1 to that day (meadow-flowers.json)
 *   - that week's records, Monday to Saturday (sightings/<meadow>.json), with the three photos Recent photos shows
 *     kept in public/photos/sightings/, so the preview shows them where outside hosts can't load
 *
 * The nine meadows with the designs' samples keep them. Two steps:
 *
 *   node scripts/backfill/sample-day.ts --fetch out [ids…]   # in Actions (Backfill › sample-day): about 3 minutes
 *   node scripts/backfill/sample-day.ts --apply out          # here, from the sample-day branch: merge, then status
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { badgeStage } from '../../src/lib/bloom.ts';
import { addDays, mondayOf } from '../../src/lib/dates.ts';
import type { MeadowFlowersFile, MeadowsFile, SightingsFile, Species, SpeciesFile, StatusFile, WeeklyFile, WeeklyMeadow } from '../../src/lib/types.ts';
import { binomial, meadowFlowers, photosToKeep, seasonCounts, seasonWeeks, sightingRecords, weekCounts, type Obs } from '../nightly/aggregate.ts';
import { observations, speciesCount } from '../nightly/sources.ts';

const DAY = '2026-07-18';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = join(root, 'public', 'data');
const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const writeJson = (path: string, value: unknown) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
};

const meadows = read<MeadowsFile>(join(dataDir, 'meadows.json')).meadows;
const species = read<SpeciesFile>(join(dataDir, 'species.json')).species;
const speciesByLatin = new Map<string, Species>(species.map((s) => [binomial(s.latin), s]));
const weekStart = mondayOf(DAY);

/** What --fetch brings back for one meadow. */
interface Fetched {
  weekly: WeeklyMeadow;
  /** The tracked flowers' observations from May 1 to DAY, for What's flowering once the meadow's stage is known. */
  tracked: Pick<Obs, 'taxonName' | 'observedOn'>[];
  speciesThisSeason: number;
  sightingsThisWeek: number;
  sightings: SightingsFile;
}

const [mode, dir, ...ids] = process.argv.slice(2);
if (!dir || (mode !== '--fetch' && mode !== '--apply')) {
  console.error('Usage: sample-day.ts --fetch <dir> [meadow ids…] | --apply <dir>');
  process.exit(1);
}

if (mode === '--fetch') {
  const have = read<WeeklyFile>(join(dataDir, 'weekly.json')).meadows;
  const targets = ids.length ? meadows.filter((m) => ids.includes(m.id)) : meadows.filter((m) => !have[m.id]);
  const weeks = seasonWeeks(2026);
  // The same weeks a year before: 52 weeks back, so each starts on a Monday too.
  const weeksLastYear = weeks.map((w) => addDays(w, -364));
  const out: Record<string, Fetched> = {};
  for (const m of targets) {
    const circle = { lat: m.point.lat, lon: m.point.lon, radiusKm: m.radiusKm };
    const thisSeason = await observations(circle, weeks[0]!, DAY, {}, 20000);
    const lastSeason = await observations(circle, weeksLastYear[0]!, addDays(weeksLastYear.at(-1)!, 6), {}, 20000);
    const counts = seasonCounts(thisSeason, weeks, DAY);
    const weekly: WeeklyMeadow = {
      weekStarts: weeks,
      people: counts.people,
      sightings: counts.sightings,
      peopleLastYear: seasonCounts(lastSeason, weeksLastYear).people,
      usualCurve: { firstWeek: weeks[0]!, people: [] },
    };
    const tracked = thisSeason
      .filter((o) => o.observedOn >= '2026-05-01' && o.taxonName && speciesByLatin.has(binomial(o.taxonName)))
      .map((o) => ({ taxonName: o.taxonName, observedOn: o.observedOn }));
    const records = sightingRecords(
      thisSeason.filter((o) => o.observedOn >= weekStart),
      speciesByLatin,
    );
    // Keep Recent photos' three here, at the size the app asks iNaturalist for.
    for (const { record, file } of photosToKeep(records, m.id)) {
      const res = await fetch(record.photo!.url, { headers: { 'User-Agent': 'Fireweed sample-day backfill (https://github.com/MatthewGPatterson/fireweed)' } });
      if (!res.ok) {
        console.warn(`  ${m.id}: photo ${record.url} not kept (${res.status})`);
        continue;
      }
      const path = join(dir, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      record.photo!.url = file;
    }
    out[m.id] = {
      weekly,
      tracked,
      speciesThisSeason: await speciesCount(circle, '2026-05-01', DAY),
      sightingsThisWeek: weekCounts(thisSeason.filter((o) => o.observedOn <= DAY), weekStart).sightings,
      sightings: { about: `From iNaturalist: the week of ${weekStart} up to ${DAY}, the preview's day.`, meadowId: m.id, weekOf: weekStart, records },
    };
    const i = weeks.indexOf(weekStart);
    console.log(`${m.id}: ${thisSeason.length} sightings this season, ${lastSeason.length} last; this week ${counts.people[i]} people, ${counts.sightings[i]} sightings; ${tracked.length} of Fireweed's flowers; ${records.length} records`);
  }
  writeJson(join(dir, 'sample-day.json'), { day: DAY, fetched: new Date().toISOString(), meadows: out });
} else {
  const got = read<{ day: string; meadows: Record<string, Fetched> }>(join(dir, 'sample-day.json'));
  const weeklyFile = read<WeeklyFile>(join(dataDir, 'weekly.json'));
  for (const [id, f] of Object.entries(got.meadows)) {
    weeklyFile.meadows[id] = f.weekly;
    writeJson(join(dataDir, 'sightings', `${id}.json`), f.sightings);
  }
  writeJson(join(dataDir, 'weekly.json'), weeklyFile);
  // The kept photos go beside the kit's.
  const photos = join(dir, 'photos', 'sightings');
  if (existsSync(photos)) {
    mkdirSync(join(root, 'public', 'photos', 'sightings'), { recursive: true });
    for (const name of readdirSync(photos)) copyFileSync(join(photos, name), join(root, 'public', 'photos', 'sightings', name));
  }
  // Stages for the day with the new counts, then the flowers, which take the meadow's stage.
  execFileSync(process.execPath, [join(root, 'scripts', 'build-status.ts'), got.day], { stdio: 'inherit' });
  const status = read<StatusFile>(join(dataDir, 'status.json')).meadows;
  const flowersFile = read<MeadowFlowersFile>(join(dataDir, 'meadow-flowers.json'));
  for (const [id, f] of Object.entries(got.meadows)) {
    const stage = status[id] ? badgeStage(status[id]!.stage) : 'not-yet';
    const tracked = f.tracked.map((o) => ({ ...o, id: 0, user: '', observedAt: null, grade: '', url: '', commonName: null, photo: null }));
    flowersFile.meadows[id] = { speciesThisSeason: f.speciesThisSeason, sightingsThisWeek: f.sightingsThisWeek, species: meadowFlowers(tracked, weekStart, stage, speciesByLatin, f.sightingsThisWeek > 0) };
  }
  flowersFile.about = 'Fireweed’s flowers at each meadow on the preview day (Saturday, July 18, 2026): samples from the designs for the nine meadows they show, and iNaturalist sightings for the rest (scripts/backfill/sample-day.ts). The nightly job replaces the file.';
  writeJson(join(dataDir, 'meadow-flowers.json'), flowersFile);
  console.log(`Applied ${Object.keys(got.meadows).length} meadows for ${got.day}`);
}
