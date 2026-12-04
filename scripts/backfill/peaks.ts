/**
 * When peak fell in one season, from that season's people posting sightings each week: a 3-week mean, and peak the
 * weeks around the busiest at 85% of it or more (the usual timing's rule, on one season instead of ten). One season
 * is noisy, so the busiest week is looked for within five weeks of the meadow's usual busiest week, which keeps late
 * crowds (larch hikers in September) from passing for bloom, and a season needs 3 people in a week of its peak.
 */
import { addDays, daysBetween } from '../../src/lib/dates.ts';

export interface SeasonWeek {
  /** Monday the week starts. */
  weekOf: string;
  people: number;
}

export interface SeasonPeak {
  /** Monday peak began. */
  from: string;
  /** Sunday peak ended. */
  to: string;
  /** The most people who posted in one week of it. */
  people: number;
}

/** Too few for a season's peak to mean much: under 3 people in its busiest week, or people in fewer than 4 weeks. */
const MIN_PEOPLE = 3;
const MIN_WEEKS = 4;
/** How far a season's busiest week may sit from the usual one. */
const NEAR_DAYS = 35;

/** `usualBusiest` is the Monday of the meadow's usual busiest week in this season's year. */
export function seasonPeak(weeks: SeasonWeek[], usualBusiest?: string): SeasonPeak | null {
  const people = weeks.map((w) => w.people);
  if (people.filter((p) => p > 0).length < MIN_WEEKS) return null;
  const mean = people.map((_, i) => {
    const near = people.slice(Math.max(0, i - 1), i + 2);
    return near.reduce((a, b) => a + b, 0) / near.length;
  });
  const candidates = weeks.map((_, i) => i).filter((i) => !usualBusiest || Math.abs(daysBetween(usualBusiest, weeks[i]!.weekOf)) <= NEAR_DAYS);
  if (!candidates.length) return null;
  const busiest = candidates.reduce((best, i) => (mean[i]! > mean[best]! ? i : best), candidates[0]!);
  const top = mean[busiest]!;
  let a = busiest;
  let b = busiest;
  while (a > 0 && mean[a - 1]! >= 0.85 * top) a--;
  while (b < mean.length - 1 && mean[b + 1]! >= 0.85 * top) b++;
  const most = Math.max(...people.slice(a, b + 1));
  return most >= MIN_PEOPLE ? { from: weeks[a]!.weekOf, to: addDays(weeks[b]!.weekOf, 6), people: most } : null;
}
