import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CoreData } from '../src/lib/data.ts';
import { discoverLists, findView, peakNotSaved, planViews, savedViews, stageOnDay } from '../src/lib/derive.ts';
import { DEFAULTS, getSettings, setSetting, togglePlan, type Settings } from '../src/lib/settings.ts';
import { comingLine, untilLine } from '../src/components/meadows.tsx';

const read = <T>(name: string): T => JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', name), 'utf8')) as T;
const data: CoreData = {
  meadows: read('meadows.json'),
  status: read('status.json'),
  timing: read('usual-timing.json'),
  weekly: read('weekly.json'),
  drive: read('drive-times.json'),
  homeAreas: read('home-areas.json'),
  species: read('species.json'),
  trails: read('trails.json'),
  facts: read('meadow-facts.json'),
  flowers: read('meadow-flowers.json'),
  conditions: read('conditions.json'),
};
const asOf = data.status.asOf;
const base: Settings = { ...DEFAULTS, homeArea: 'vancouver', maxDrive: 480 };
const view = (id: string, s: Settings = base) => findView(data, s, id)!;

describe('the lists behind Discover', () => {
  it('counts meadows coming into bloom beyond the drive time', () => {
    const near = discoverLists(data, { ...base, maxDrive: 240 });
    const far = discoverLists(data, { ...base, maxDrive: 100000 });
    expect(far.farther).toBe(0);
    expect(near.farther).toBeGreaterThan(0);
    // Every starting or not-yet meadow is either listed or counted as farther away.
    const all = Object.values(data.status.meadows).filter((m) => m.stage === 'starting' || m.stage === 'not-yet').length;
    expect(near.coming.length + near.farther).toBe(all);
  });
  it('leaves hidden meadows out of the farther count', () => {
    const lists = discoverLists(data, { ...base, maxDrive: 240 });
    const far = Object.keys(data.status.meadows).find((id) => {
      const v = view(id);
      return (v.status.stage === 'starting' || v.status.stage === 'not-yet') && (v.driveMinutes ?? 0) > 240;
    })!;
    const hidden = discoverLists(data, { ...base, maxDrive: 240, hidden: [far] });
    expect(hidden.farther).toBe(lists.farther - 1);
  });
  it('words the coming line by stage', () => {
    expect(comingLine(view('taylor'), '2026')).toBe('Peak from about Jul 20');
  });
  it('words the plan picker line by stage', () => {
    expect(untilLine(view('mits'), '2026')).toBe('until about Aug 9');
    expect(untilLine(view('taylor'), '2026')).toBe('peak from about Jul 20');
  });
});

describe('saved meadows and plans', () => {
  it('sorts saved meadows by bloom, peak first', () => {
    const saved = savedViews(data, { ...base, saved: ['taylor', 'mits'] });
    expect(saved.map((v) => v.meadow.id)).toEqual(['mits', 'taylor']);
  });
  it('offers meadows at peak that are not saved yet, closest first', () => {
    const near = peakNotSaved(data, { ...base, saved: ['heather'] });
    expect(near.some((v) => v.meadow.id === 'heather')).toBe(false);
    const drives = near.map((v) => v.driveMinutes ?? 0);
    expect([...drives].sort((a, b) => a - b)).toEqual(drives);
  });
  it('splits plans into coming up and past trips', () => {
    const plans = planViews(data, {
      ...base,
      plans: [
        { meadowId: 'cheam', date: '2026-06-28' },
        { meadowId: 'taylor', date: '2026-07-04' },
        { meadowId: 'trophy', date: '2026-08-01' },
        { meadowId: 'mits', date: asOf },
        { meadowId: 'gone', date: '2026-08-02' },
      ],
    });
    expect(plans.coming.map((p) => p.plan.meadowId)).toEqual(['mits', 'trophy']);
    expect(plans.past.map((p) => p.plan.meadowId)).toEqual(['taylor', 'cheam']);
    expect(plans.coming[0]!.forecast?.date).toBe(asOf);
  });
  it('gives a past trip the stage it had that day, and a coming one its likely stage', () => {
    expect(stageOnDay(view('taylor'), '2026-07-04', asOf)).toBe('starting');
    expect(stageOnDay(view('mits'), '2026-08-01', asOf)).toBe('peak');
    expect(stageOnDay(view('mits'), '2026-09-30', asOf)).toBe('over');
  });
});

describe('plans kept on the device', () => {
  beforeEach(() => {
    localStorage.clear();
    setSetting('plans', []);
  });
  it('adds and removes a plan, keeping them in date order', () => {
    expect(togglePlan('trophy', '2026-08-01')).toBe(true);
    expect(togglePlan('mits', '2026-07-18')).toBe(true);
    expect(getSettings().plans.map((p) => p.date)).toEqual(['2026-07-18', '2026-08-01']);
    expect(JSON.parse(localStorage.getItem('fireweed.plans')!)).toHaveLength(2);
    expect(togglePlan('trophy', '2026-08-01')).toBe(false);
    expect(getSettings().plans).toEqual([{ meadowId: 'mits', date: '2026-07-18' }]);
  });
});

describe('units', async () => {
  const { convertText, dist, height, temp } = await import('../src/lib/units.ts');
  it('converts distances, heights and temperatures', () => {
    expect(dist(12, 'imperial')).toBe('7.5 mi');
    expect(height(300, 'imperial')).toBe('985 ft');
    expect(temp(18, 'imperial')).toBe('64°');
    expect(height(1938, 'metric')).toBe('1,938 m');
  });
  it('rewrites distances inside sentences', () => {
    expect(convertText('1 to 12 km return', 'imperial')).toBe('0.6 to 7.5 mi return');
    expect(convertText('About 2,000 to 2,600 m', 'imperial')).toBe('About 6,560 to 8,530 ft');
    expect(convertText('Lodge shuttle or 16 km hike', 'imperial')).toBe('Lodge shuttle or 9.9 mi hike');
    expect(convertText('High-clearance 4×4 only', 'imperial')).toBe('High-clearance 4×4 only');
    expect(convertText('1,938 m', 'metric')).toBe('1,938 m');
  });
});

describe('search', async () => {
  const { search, total, distance } = await import('../src/lib/search.ts');
  it('finds meadows, trails and flowers by the start of a word', () => {
    const r = search(data, 'hea');
    expect(r.meadows[0]!.meadow.id).toBe('heather');
    expect(r.trails.map((t) => t.title)).toEqual(['Heather Lake', 'Heather Trail to First Brother', 'Heather Trail, full route']);
    expect(r.flowers.map((f) => f.species.common)).toEqual(['Pink mountain heather', 'White mountain heather']);
    expect(r.meadows[0]!.ranges).toEqual([[0, 3]]);
  });
  it('finds a meadow through a flower in bloom there', () => {
    const r = search(data, 'pink mountain heather');
    const paradise = r.meadows.find((m) => m.meadow.id === 'paradise');
    expect(paradise?.via?.species.id).toBe('pink-mountain-heather');
  });
  it('fixes spelling when nothing matches', () => {
    const r = search(data, 'hether');
    expect(r.corrected).toBe('heather');
    expect(total(r)).toBeGreaterThan(0);
    expect(search(data, 'hether', true).corrected).toBeUndefined();
  });
  it('says so when nothing is close', () => {
    expect(total(search(data, 'lavender'))).toBe(0);
  });
  it('matches a park and a name together', () => {
    expect(search(data, 'manning heather').meadows.map((m) => m.meadow.id)).toContain('heather');
  });
  it('counts a swap of neighbouring letters as one edit', () => expect(distance('lupnie', 'lupine')).toBe(1));
});
