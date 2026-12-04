import { describe, expect, it } from 'vitest';
import { binomial, creditName, forecastDays, meadowFlowers, rollWeekly, seasonWeeks, setWeek, sightingRecords, weekCounts, weatherSummary, type Obs } from '../scripts/nightly/aggregate.ts';
import type { Species, WeeklyFile } from '../src/lib/types.ts';

const obs = (id: number, user: string, observedOn: string, taxonName: string | null = 'Erigeron peregrinus', licence: string | null = 'cc-by-nc'): Obs => ({
  id,
  user,
  observedOn,
  observedAt: `${observedOn}T09:${String(id % 60).padStart(2, '0')}:00-07:00`,
  grade: 'research',
  url: `https://www.inaturalist.org/observations/${id}`,
  taxonName,
  commonName: 'subalpine fleabane',
  photo: { url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/square.jpg`, licence, attribution: `(c) ${user}, some rights reserved (CC BY-NC)` },
});

const daisy = { id: 'subalpine-daisy', common: 'Subalpine daisy', latin: 'Erigeron peregrinus' } as Species;
const lupine = { id: 'arctic-lupine', common: 'Arctic lupine', latin: 'Lupinus arcticus' } as Species;
const byLatin = new Map([daisy, lupine].map((s) => [binomial(s.latin), s]));

describe('the nightly job', () => {
  it('counts people, not sightings, so one big upload cannot fake a peak', () => {
    const week = [obs(1, 'ana', '2026-07-13'), obs(2, 'ana', '2026-07-14'), obs(3, 'ana', '2026-07-15'), obs(4, 'kwan', '2026-07-19'), obs(5, 'lee', '2026-07-20')];
    expect(weekCounts(week, '2026-07-13')).toEqual({ people: 2, sightings: 4 });
  });

  it('keeps only Creative Commons photos, credited to the observer', () => {
    const recs = sightingRecords([obs(1, 'ana', '2026-07-15'), obs(2, 'kwan', '2026-07-16', 'Lupinus arcticus', null)], byLatin);
    expect(recs[0]!.species).toBe('arctic-lupine');
    expect(recs[0]!.photo).toBeUndefined();
    expect(recs[1]!.photo).toMatchObject({ url: expect.stringContaining('/medium.jpg'), licence: 'CC BY-NC 4.0', credit: 'ana' });
    expect(recs[1]!.observer).toBe('@ana');
  });

  it('names an observer from the attribution line', () => {
    expect(creditName('(c) Ana Hikes, some rights reserved (CC BY)', 'ana')).toBe('Ana Hikes');
    expect(creditName('no rights reserved', 'ana')).toBe('ana');
  });

  it('gives a flower the meadow’s stage when seen this week, and Fading when only seen before', () => {
    const tracked = [obs(1, 'ana', '2026-07-14'), obs(2, 'kwan', '2026-07-02', 'Lupinus arcticus'), obs(3, 'x', '2026-07-15', 'Abies lasiocarpa')];
    const f = meadowFlowers(tracked, '2026-07-13', 'not-yet', byLatin);
    expect(f).toEqual([
      { id: 'subalpine-daisy', stage: 'starting', sightingsThisWeek: 1, lastSeen: '2026-07-14' },
      { id: 'arctic-lupine', stage: 'fading', sightingsThisWeek: 0, lastSeen: '2026-07-02' },
    ]);
  });

  it('starts a new year with last year’s counts as the line', () => {
    const weeks = seasonWeeks(2026);
    const file: WeeklyFile = {
      year: 2026,
      meadows: { mits: { weekStarts: weeks, people: weeks.map((_, i) => i), sightings: weeks.map(() => 1), peopleLastYear: weeks.map(() => 0), usualCurve: { firstWeek: '2026-05-04', people: [1, 2] } } },
    };
    const next = rollWeekly(file, 2027);
    expect(next.year).toBe(2027);
    expect(next.meadows.mits!.weekStarts[0]).toBe('2027-04-19');
    expect(next.meadows.mits!.peopleLastYear.slice(0, 3)).toEqual([0, 1, 2]);
    expect(next.meadows.mits!.people.every((n) => n === 0)).toBe(true);
    expect(next.meadows.mits!.usualCurve.firstWeek).toBe('2027-05-03');
    const set = setWeek(next, 'mits', '2027-07-12', { people: 7, sightings: 30 });
    expect(set.meadows.mits!.people[seasonWeeks(2027).indexOf('2027-07-12')]).toBe(7);
  });

  it('reads the forecast in words, with the best light on sunny days', () => {
    expect(weatherSummary(0)).toBe('Sunny');
    expect(weatherSummary(63)).toBe('Rain');
    const days = forecastDays({ time: ['2026-07-18', '2026-07-19'], temperature_2m_max: [21.6, null], weather_code: [1, 3], sunrise: ['2026-07-18T05:22', '2026-07-19T05:23'] });
    expect(days[0]).toEqual({ date: '2026-07-18', high: 22, summary: 'Sunny', bestLight: 'Before 8:30' });
    expect(days[1]).toEqual({ date: '2026-07-19', high: null, summary: 'Cloudy' });
  });
});
