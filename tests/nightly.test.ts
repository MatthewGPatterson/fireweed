import { describe, expect, it } from 'vitest';
import { binomial, creditName, forecastDays, meadowFlowers, photosToKeep, rollWeekly, seasonCounts, seasonWeeks, setWeek, sightingRecords, weekCounts, weatherSummary, type Obs } from '../scripts/nightly/aggregate.ts';
import type { Species, WeeklyFile } from '../src/lib/types.ts';
import { advisoriesFor, BC_PARKS, firstSentence, parkConditions, plainText, type BcpAdvisory } from '../scripts/nightly/parks.ts';
import { closureReason, kmTo, roadNotices, type RoadEvent } from '../scripts/nightly/roads.ts';
import { seasonPeak } from '../scripts/backfill/peaks.ts';
import { addDays } from '../src/lib/dates.ts';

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

  it('fills a season week by week, counting nothing after the day it is seen from', () => {
    const season = [obs(1, 'ana', '2026-07-06'), obs(2, 'kwan', '2026-07-07'), obs(3, 'ana', '2026-07-14'), obs(4, 'lee', '2026-07-18'), obs(5, 'mo', '2026-07-19'), obs(6, 'mo', '2026-07-21')];
    expect(seasonCounts(season, ['2026-07-06', '2026-07-13', '2026-07-20'], '2026-07-18')).toEqual({ people: [2, 2, 0], sightings: [2, 2, 0] });
    expect(seasonCounts(season, ['2026-07-13', '2026-07-20'])).toEqual({ people: [3, 1], sightings: [3, 1] });
  });

  it('keeps the photos Recent photos shows, named for the meadow and the observation', () => {
    const recs = sightingRecords([obs(11, 'ana', '2026-07-15'), obs(12, 'kwan', '2026-07-16', 'Lupinus arcticus', null), obs(13, 'lee', '2026-07-17')], byLatin);
    expect(photosToKeep(recs, 'gimli', 1)).toEqual([{ record: recs[0], file: 'photos/sightings/gimli-13.jpg' }]);
    expect(photosToKeep(recs, 'gimli').map((p) => p.file)).toEqual(['photos/sightings/gimli-13.jpg', 'photos/sightings/gimli-11.jpg']);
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

  it('keeps a recent flower in bloom when nobody posted at the meadow this week', () => {
    const tracked = [obs(1, 'ana', '2026-07-08'), obs(2, 'kwan', '2026-06-20', 'Lupinus arcticus')];
    expect(meadowFlowers(tracked, '2026-07-13', 'peak', byLatin, false)).toEqual([
      { id: 'subalpine-daisy', stage: 'peak', sightingsThisWeek: 0, lastSeen: '2026-07-08' },
      { id: 'arctic-lupine', stage: 'fading', sightingsThisWeek: 0, lastSeen: '2026-06-20' },
    ]);
    expect(meadowFlowers(tracked, '2026-07-13', 'peak', byLatin)[0]!.stage).toBe('fading');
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

describe('park advisories from BC Parks', () => {
  // The shape /public-advisories/items returns, with E.C. Manning Park's advisories as they stood in December 2026.
  const adv = (title: string, eventType: string, urgency: 'HI' | 'MD' | 'LO', extra: Partial<BcpAdvisory> = {}): BcpAdvisory => ({
    title,
    description: `<div><p>${title} for the season. Details &amp; dates on the park&rsquo;s page.</p></div>`,
    advisoryDate: '2026-10-26T23:07:59.306Z',
    effectiveDate: null,
    endDate: null,
    urgency: { urgency: { HI: 'High', MD: 'Medium', LO: 'Low' }[urgency], code: urgency, sequence: 1 },
    accessStatus: { accessStatus: 'Open', groupLabel: 'Open' },
    eventType: { eventType },
    advisoryStatus: { code: 'PUB' },
    ...extra,
  });
  const manning = [
    adv('Reservations for Skyview RV Campground', 'Reservations', 'LO', { advisoryDate: '2022-03-31T12:35:00.000Z' }),
    adv('Summalo Grove closure', 'Area closure', 'MD', { advisoryDate: '2026-07-14T16:03:00.357Z' }),
    adv('Visitor centre and sani-station closed', 'Facility closure', 'LO'),
    adv('Blackwall Road closure', 'Road closure', 'MD'),
    adv('Water not available in winter at Lone Duck or Lightning Lakes day-use', 'Facility closure', 'LO', { description: '' }),
  ];

  it('reads an advisory description as plain text and keeps its first sentence', () => {
    expect(plainText('<div><p>Road closed&nbsp;at km 7.</p><p>Walk in &amp; out.</p></div>')).toBe('Road closed at km 7. Walk in & out.');
    expect(firstSentence('Road closed at km 7. Walk in & out.')).toBe('Road closed at km 7.');
    expect(firstSentence('a '.repeat(120).trim(), 40)).toBe(`${'a '.repeat(18)}a…`);
  });

  it('gives a meadow the advisories that name its trails or road, never bookings or buildings', () => {
    expect(advisoriesFor(BC_PARKS.heather!, manning, '2026-12-04').map((a) => a.title)).toEqual(['Blackwall Road closure']);
    expect(advisoriesFor(BC_PARKS.frosty!, manning, '2026-12-04')).toEqual([]);
  });

  it('gives every meadow in the park an urgent area-wide advisory or one that shuts the park, most urgent first', () => {
    const fire = adv('Wildfire evacuation order', 'Wildfire', 'HI', { advisoryDate: '2026-08-02T10:00:00.000Z' });
    const shut = adv('Park closed', 'Park closure', 'MD', { accessStatus: { accessStatus: 'Closed', groupLabel: 'Closed' } });
    expect(advisoriesFor(BC_PARKS.frosty!, [...manning, shut, fire], '2026-08-03').map((a) => a.title)).toEqual(['Wildfire evacuation order', 'Park closed']);
  });

  it('keeps an urgent hazard at one spot, or a partial closure, to the meadows it names', () => {
    // Strathcona Park and Wells Gray Park, December 2026: High, but nowhere near Paradise Meadows or Trophy Meadows.
    const mine = adv('Myra Falls Mine access', 'Public safety', 'HI');
    const cave = adv('Cave and surrounding area is closed to public access', 'Cultural', 'HI');
    const partly = adv('Bedwell Trail closed', 'Trail closure', 'MD', { accessStatus: { accessStatus: 'Partially closed', groupLabel: 'Partially closed' } });
    expect(advisoriesFor(BC_PARKS.paradise!, [mine, partly], '2026-12-04')).toEqual([]);
    expect(advisoriesFor(BC_PARKS.trophy!, [cave], '2026-12-04')).toEqual([]);
  });

  it('counts a small park\'s advisories for its meadow unless they are low-urgency notes', () => {
    const note = adv('New Cronin Creek Trail open', 'Trail conditions', 'LO');
    const hazard = adv('Trail washed out at km 3', 'Trail conditions', 'MD');
    expect(advisoriesFor(BC_PARKS.babine!, [note, hazard], '2026-12-04').map((a) => a.title)).toEqual(['Trail washed out at km 3']);
  });

  it('skips advisories that have ended or not started', () => {
    const ended = adv('Blackwall Road closure', 'Road closure', 'MD', { endDate: '2026-07-01T00:00:00.000Z' });
    const later = adv('Blackwall Road closure', 'Road closure', 'MD', { effectiveDate: '2026-10-15T00:00:00.000Z' });
    expect(advisoriesFor(BC_PARKS.heather!, [ended, later], '2026-07-18')).toEqual([]);
  });

  it('marks a meadow closed for winter out of season when its road is shut, and adds a campfire ban', () => {
    const winter = parkConditions(BC_PARKS.heather!, manning, { orcs: 33, hasCampfireBan: false }, '2026-12-04', true);
    expect(winter.access).toBe('closed-for-winter');
    expect(winter.notices).toEqual([
      { kind: 'road', title: 'Blackwall Road closure', text: 'Blackwall Road closure for the season.', source: 'BC Parks', url: 'https://bcparks.ca/ec-manning-park/' },
    ]);
    const summer = parkConditions(BC_PARKS.heather!, [], { orcs: 33, hasCampfireBan: true }, '2026-07-18', false);
    expect(summer.access).toBe('open');
    expect(summer.notices[0]).toMatchObject({ kind: 'fire-ban', title: 'Campfire ban in effect', text: 'No campfires in E.C. Manning Park for now.' });
  });
});

describe('road closures from DriveBC', () => {
  const now = Date.parse('2026-12-04T16:40:00Z'); // 8:40 a.m. in BC, when the job runs
  const blackwall = { lat: 49.10281, lon: -120.75944 }; // Heather Trail's trailhead
  const hwy3 = (extra: Partial<RoadEvent> = {}): RoadEvent => ({
    id: 'drivebc.ca/DBC-1',
    event_type: 'INCIDENT',
    severity: 'MAJOR',
    created: '2026-12-03T20:00:00-08:00',
    description: 'Highway 3, in both directions. Closed due to a rock slide between Sunshine Valley Rd and Allison Pass for 23.6 km (14.7 mi). Next update time Fri Dec 4 at 2:00 PM. Last updated Fri Dec 4 at 7:47 AM. (DBC-1)',
    roads: [{ name: 'Highway 3', from: 'Sunshine Valley Rd', to: 'Allison Pass', state: 'CLOSED' }],
    geography: { type: 'LineString', coordinates: [[-121.2, 49.25], [-120.9, 49.12], [-120.79, 49.07]] },
    schedule: { intervals: ['2026-12-03T20:00/'] },
    ...extra,
  });

  it('measures how far a road runs from a trailhead', () => {
    expect(kmTo(blackwall, { type: 'Point', coordinates: [-120.75944, 49.10281] })).toBeCloseTo(0);
    expect(kmTo(blackwall, hwy3().geography!)).toBeLessThan(5);
  });

  it('keeps the sentence that says why the road is closed', () => {
    expect(closureReason(hwy3().description)).toBe('Closed due to a rock slide between Sunshine Valley Rd and Allison Pass for 23.6 km (14.7 mi).');
  });

  it('gives a trailhead the lasting full closures nearby, and nothing else', () => {
    expect(roadNotices([hwy3()], blackwall, now)).toEqual([
      {
        kind: 'road',
        title: 'Highway 3 closed',
        text: 'Closed due to a rock slide between Sunshine Valley Rd and Allison Pass for 23.6 km (14.7 mi).',
        source: 'DriveBC',
        url: 'https://www.drivebc.ca/',
        urgent: true,
      },
    ]);
    const lanesOpen = hwy3({ roads: [{ name: 'Highway 3', state: 'ALL_LANES_OPEN' }] });
    const fresh = hwy3({ created: '2026-12-04T07:30:00-08:00' });
    const shortWork = hwy3({ event_type: 'CONSTRUCTION', schedule: { intervals: ['2026-12-04T08:00/2026-12-04T17:00'] } });
    const farAway = hwy3({ geography: { type: 'Point', coordinates: [-123.1, 49.3] } });
    expect(roadNotices([lanesOpen, fresh, shortWork, farAway], blackwall, now)).toEqual([]);
  });
});

describe('peak in other years', () => {
  const season = (people: number[]) => people.map((p, i) => ({ weekOf: addDays('2025-06-02', 7 * i), people: p }));

  it('finds the weeks around the busiest at 85% of it or more, on a 3-week mean', () => {
    // Means: 1, 2.7, 5.7, 8.3, 10, 9, 6.3, 3, 1, 0.5. The busiest is 10 in the week of June 30, and 85% of it is 8.5,
    // so peak is that week and the next; the week before (8.3) just misses.
    expect(seasonPeak(season([0, 2, 6, 9, 10, 11, 6, 2, 1, 0]))).toEqual({ from: '2025-06-30', to: '2025-07-13', people: 11 });
  });

  it('leaves a season with too few people without a peak', () => {
    expect(seasonPeak(season([0, 1, 2, 1, 1, 0]))).toBeNull();
    expect(seasonPeak(season([0, 0, 9, 0, 0, 0]))).toBeNull();
  });

  it('looks for the busiest week within five weeks of the usual one, so a September crowd isn’t peak', () => {
    // Frosty Mountain, 2024-like: a few people in early July, then larch hikers in September.
    const weeks = season([0, 1, 3, 4, 3, 1, 0, 0, 0, 0, 0, 0, 0, 6, 9, 7, 2]);
    // Unanchored, the busiest 3-week mean is the week of September 8; near the usual week, it's the week of June 23.
    expect(seasonPeak(weeks)?.from).toBe('2025-09-08');
    expect(seasonPeak(weeks, '2025-06-30')).toEqual({ from: '2025-06-23', to: '2025-06-29', people: 4 });
  });
});
