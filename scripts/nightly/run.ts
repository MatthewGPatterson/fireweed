/**
 * The nightly job: reads this week's sightings and flowering tags from iNaturalist and the forecast from
 * Open-Meteo, works out every meadow's stage with the bloom rules, and writes the data files the app reads.
 *
 *   node scripts/nightly/run.ts                # today in BC
 *   node scripts/nightly/run.ts 2027-07-17     # a given day
 *   node scripts/nightly/run.ts --dry-run      # fetch and work it out, but write nothing
 *
 * Writes public/data/: weekly.json, status.json, meadow-flowers.json, sightings/<meadow>.json, conditions.json and
 * bc-months.json (flowering sightings across BC by month, for the off-season chart).
 * About 90 requests to iNaturalist (three per meadow, plus one per tracked flower), 13 to BC Parks (one per park,
 * plus one for campfire bans) and one or two to DriveBC, one a second: about two minutes.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { badgeStage, statusOn } from '../../src/lib/bloom.ts';
import { addDays, isoInZone, mondayOf } from '../../src/lib/dates.ts';
import type {
  BcMonthsFile,
  ConditionsFile,
  MeadowFlowersFile,
  MeadowsFile,
  SightingsFile,
  Species,
  SpeciesFile,
  StatusFile,
  UsualTimingFile,
  WeeklyFile,
} from '../../src/lib/types.ts';
import { binomial, distinctPeople, forecastDays, meadowFlowers, monthsBack, rollWeekly, setWeek, shiftMonth, sightingRecords, weekCounts } from './aggregate.ts';
import { bcFloweringByMonth, forecasts, observations, parkAdvisories, parkAreas, roadEvents, speciesCount, taxonId } from './sources.ts';
import { roadNotices, type RoadEvent } from './roads.ts';
import { BC_PARKS, parkConditions, type BcpAdvisory, type BcpArea } from './parks.ts';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), 'utf8')) as T;
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const day = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? isoInZone(new Date());
const year = Number(day.slice(0, 4));
const write = (name: string, value: unknown) => {
  if (dryRun) return;
  const path = join(dataDir, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
};

const meadows = read<MeadowsFile>('meadows.json').meadows;
const timing = read<UsualTimingFile>('usual-timing.json').meadows;
const species = read<SpeciesFile>('species.json').species;
const speciesByLatin = new Map<string, Species>(species.map((s) => [binomial(s.latin), s]));
let weekly = rollWeekly(read<WeeklyFile>('weekly.json'), year);
let previousConditions: ConditionsFile | null = null;
try {
  previousConditions = read<ConditionsFile>('conditions.json');
} catch {
  /* First run: no conditions yet. */
}

const weekStart = mondayOf(day);
const lastWeek = addDays(weekStart, -7);
const seasonStart = `${year}-05-01`;
const updated = new Date().toISOString();

console.log(`Nightly data for ${day}${dryRun ? ' (dry run)' : ''}: week of ${weekStart}`);

// iNaturalist's ids for the flowers Fireweed tracks, so one request per meadow finds them all.
const taxonIds: number[] = [];
for (const s of species) {
  const id = await taxonId(s.latin);
  if (id) taxonIds.push(id);
  else console.warn(`No iNaturalist taxon for ${s.latin}`);
}

const status: StatusFile = {
  about: 'Each meadow’s bloom stage on asOf, from the nightly job: usual timing first, live counts when 5 or more people posted that week, the stage moved only by flowering tags.',
  updated,
  asOf: day,
  meadows: {},
};
const flowers: MeadowFlowersFile = { about: 'Fireweed’s tracked flowers seen at each meadow this season, from the nightly job.', updated, meadows: {} };

for (const m of meadows) {
  const t = timing[m.id];
  if (!t) {
    console.warn(`No usual timing for ${m.id}; skipped`);
    continue;
  }
  const circle = { lat: m.point.lat, lon: m.point.lon, radiusKm: m.radiusKm };
  // This week and last, for people and sightings; this week's records for the sightings page.
  const recent = await observations(circle, lastWeek, day);
  const thisWeek = weekCounts(recent, weekStart);
  const prev = weekCounts(recent, lastWeek);
  weekly = setWeek(weekly, m.id, weekStart, thisWeek);
  weekly = setWeek(weekly, m.id, lastWeek, prev);
  // Rule 3: people who tagged flowers in the last 14 days.
  const tagged = await observations(circle, addDays(day, -13), day, { term_id: '12', term_value_id: '13' });
  const floweringPeople = distinctPeople(tagged);
  const s = statusOn({ coverage: m.coverage, timing: t, weekly: weekly.meadows[m.id], floweringPeople }, day);
  status.meadows[m.id] = s;
  // The flowers Fireweed tracks, seen here this season.
  const tracked = taxonIds.length ? await observations(circle, seasonStart, day, { taxon_id: taxonIds.join(',') }) : [];
  const seasonSpecies = await speciesCount(circle, seasonStart, day);
  flowers.meadows[m.id] = {
    speciesThisSeason: seasonSpecies,
    sightingsThisWeek: thisWeek.sightings,
    species: meadowFlowers(tracked, weekStart, badgeStage(s.stage), speciesByLatin, thisWeek.sightings > 0),
  };
  const records = sightingRecords(
    recent.filter((o) => o.observedOn >= weekStart),
    speciesByLatin,
  );
  const sightingsFile: SightingsFile = { meadowId: m.id, weekOf: weekStart, records };
  write(`sightings/${m.id}.json`, sightingsFile);
  console.log(`  ${m.id}: ${thisWeek.people} people, ${thisWeek.sightings} sightings, ${floweringPeople} tagged flowers → ${s.stage} (${s.source})`);
}

// Park advisories and campfire bans from BC Parks, for the meadows inside a provincial park.
let parks: { advisories: Map<number, BcpAdvisory[]>; areas: Map<number, BcpArea> } | null = null;
try {
  const orcs = [...new Set(Object.values(BC_PARKS).map((p) => p.orcs))];
  const advisories = new Map<number, BcpAdvisory[]>();
  for (const o of orcs) advisories.set(o, await parkAdvisories(o));
  parks = { advisories, areas: new Map((await parkAreas(orcs)).map((a) => [a.orcs, a])) };
  console.log(`BC Parks: ${[...advisories.values()].reduce((n, a) => n + a.length, 0)} advisories in ${orcs.length} parks`);
} catch (e) {
  console.warn(`Park advisories skipped, last night's kept: ${(e as Error).message}`);
}

// Road closures near each trailhead from DriveBC.
let roads: RoadEvent[] | null = null;
try {
  roads = await roadEvents();
  console.log(`DriveBC: ${roads.length} active road events`);
} catch (e) {
  console.warn(`Road closures skipped, last night's kept: ${(e as Error).message}`);
}
const runAt = Date.now();

// Five days of weather for every meadow, in one request.
let days: Awaited<ReturnType<typeof forecasts>> | null = null;
try {
  days = await forecasts(
    meadows.map((m) => m.point),
    day,
    addDays(day, 4),
  );
} catch (e) {
  console.warn(`Forecast skipped, last night's kept: ${(e as Error).message}`);
}

const conditions: ConditionsFile = {
  about: 'Forecasts from Open-Meteo, road closures near trailheads from DriveBC, and advisories and campfire bans for meadows in provincial parks from BC Parks. From the nightly job.',
  updated,
  meadows: {},
};
meadows.forEach((m, i) => {
  const before = previousConditions?.meadows[m.id];
  const link = BC_PARKS[m.id];
  const stage = status.meadows[m.id]?.stage;
  const park = link && parks ? parkConditions(link, parks.advisories.get(link.orcs) ?? [], parks.areas.get(link.orcs), day, stage === 'over' || stage === 'not-yet') : null;
  // Without tonight's feed a meadow keeps last night's notices from it; the designs' samples never carry over.
  const kept = (source: (n: string) => boolean) => (before?.notices ?? []).filter((n) => n.source && source(n.source));
  const parkNotices = park ? park.notices : link ? kept((n) => n !== 'DriveBC') : [];
  const roadClosures = roads ? roadNotices(roads, m.trailhead, runAt) : kept((n) => n === 'DriveBC');
  conditions.meadows[m.id] = {
    notices: [...parkNotices, ...roadClosures],
    access: park ? park.access : link ? (before?.access ?? 'open') : 'open',
    forecast: days?.[i] ? forecastDays(days[i]!) : (before?.forecast ?? []),
  };
  const said = conditions.meadows[m.id]!.notices;
  if (said.length) console.log(`  ${m.id}: ${said.map((n) => n.title).join(' · ')}${park?.access === 'closed-for-winter' ? ' (closed for winter)' : ''}`);
});

// Flowering sightings across BC by month, this year's 12 and the 12 before, in one request.
let bcMonths: BcMonthsFile | null = null;
try {
  const hist = await bcFloweringByMonth(`${shiftMonth(day.slice(0, 7), -24)}-01`, day);
  bcMonths = { about: 'Plant sightings tagged as flowering on iNaturalist across BC, by month, from the nightly job.', updated, months: monthsBack(hist, day) };
  console.log(`BC by month: ${bcMonths.months.map((m) => `${m.month.slice(5)} ${m.count}`).join(' · ')}`);
} catch (e) {
  console.warn(`BC sightings by month skipped, last night's kept: ${(e as Error).message}`);
}

write('weekly.json', weekly);
if (bcMonths) write('bc-months.json', bcMonths);
write('status.json', status);
write('meadow-flowers.json', flowers);
write('conditions.json', conditions);

const counts = Object.values(status.meadows).reduce<Record<string, number>>((acc, s) => ((acc[s.stage] = (acc[s.stage] ?? 0) + 1), acc), {});
console.log(`Done${dryRun ? ' (nothing written)' : ''}:`, counts);
