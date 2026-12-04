/**
 * When peak fell in one season, from that season's people posting sightings each week: a 3-week mean, and peak the
 * weeks around the busiest at 85% of it or more (the usual timing's rule, on one season instead of ten).
 */
import { addDays } from '../../src/lib/dates.ts';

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

/** Too few people for a season's peak to mean much: under 3 in its busiest week, or people in fewer than 4 weeks. */
const MIN_BUSIEST = 3;
const MIN_WEEKS = 4;

export function seasonPeak(weeks: SeasonWeek[]): SeasonPeak | null {
  const people = weeks.map((w) => w.people);
  if (Math.max(0, ...people) < MIN_BUSIEST || people.filter((p) => p > 0).length < MIN_WEEKS) return null;
  const mean = people.map((_, i) => {
    const near = people.slice(Math.max(0, i - 1), i + 2);
    return near.reduce((a, b) => a + b, 0) / near.length;
  });
  const top = Math.max(...mean);
  const busiest = mean.indexOf(top);
  let a = busiest;
  let b = busiest;
  while (a > 0 && mean[a - 1]! >= 0.85 * top) a--;
  while (b < mean.length - 1 && mean[b + 1]! >= 0.85 * top) b++;
  return { from: weeks[a]!.weekOf, to: addDays(weeks[b]!.weekOf, 6), people: Math.max(...people.slice(a, b + 1)) };
}
