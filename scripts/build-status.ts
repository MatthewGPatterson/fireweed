/**
 * The nightly job's status step: works out every meadow's stage for one day and writes public/data/status.json.
 *
 *   node scripts/build-status.ts                 # today in BC
 *   node scripts/build-status.ts 2026-07-18      # a given day
 *
 * Until the job fetches this week's sightings itself, it reads people and sightings per week from weekly.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { statusOn } from '../src/lib/bloom.ts';
import { isoInZone } from '../src/lib/dates.ts';
import type { MeadowsFile, StatusFile, UsualTimingFile, WeeklyFile } from '../src/lib/types.ts';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), 'utf8')) as T;

const day = process.argv[2] ?? isoInZone(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
  console.error(`Expected a date like 2026-07-18, got ${day}`);
  process.exit(1);
}

const meadows = read<MeadowsFile>('meadows.json').meadows;
const timing = read<UsualTimingFile>('usual-timing.json').meadows;
const weekly = read<WeeklyFile>('weekly.json').meadows;

const out: StatusFile = {
  about:
    'Each meadow\'s bloom stage on asOf, from scripts/build-status.ts: usual timing first, live counts when 5 or more people posted that week (weekly.json), stage moves only on flowering tags.',
  updated: process.argv[2] ? `${day}T08:40:00-07:00` : new Date().toISOString(),
  asOf: day,
  meadows: {},
};

for (const m of meadows) {
  const t = timing[m.id];
  if (!t) {
    console.warn(`No usual timing for ${m.id}; skipped`);
    continue;
  }
  const input: Parameters<typeof statusOn>[0] = { coverage: m.coverage, timing: t };
  const w = weekly[m.id];
  if (w) input.weekly = w;
  out.meadows[m.id] = statusOn(input, day);
}

writeFileSync(join(dataDir, 'status.json'), JSON.stringify(out, null, 2) + '\n');
const counts = Object.values(out.meadows).reduce<Record<string, number>>((acc, s) => ((acc[s.stage] = (acc[s.stage] ?? 0) + 1), acc), {});
console.log(`status.json for ${day}:`, counts);
