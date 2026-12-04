/**
 * The bloom rules from the decisions doc. Pure functions, shared by the app and by scripts/build-status.ts
 * (the nightly job's status step), so the map, the lists and the job always agree.
 *
 * 1. Every meadow's stage starts from its usual timing (2016 to 2025).
 * 2. Live counts show only when 5 or more people posted plant sightings at the meadow this week.
 * 3. A stage moves only on flowering evidence: 3 or more people tagging flowers within 14 days moves
 *    Not yet to Starting. (Fruits or Seeds during Peak would move it to Fading; the job doesn't collect those yet.)
 */
import type { BadgeStage, Coverage, MeadowStatus, Stage, UsualTiming, WeeklyMeadow } from './types.ts';
import { addDays, daysBetween, mondayOf, partOfMonth } from './dates.ts';

export const LIVE_PEOPLE = 5;
export const FLOWERING_PEOPLE = 3;

export const STAGE_WORD: Record<BadgeStage, string> = {
  'not-yet': 'Not yet',
  starting: 'Starting',
  peak: 'Peak',
  fading: 'Fading',
};

export const BADGE_STAGES: BadgeStage[] = ['not-yet', 'starting', 'peak', 'fading'];

/** The ISO date a stage begins in `year`. */
export function stageStart(t: UsualTiming, stage: Exclude<Stage, 'not-yet'>, year: number | string): string {
  return `${year}-${t[stage]}`;
}

/** The stage the usual timing gives for `iso`. */
export function usualStage(t: UsualTiming, iso: string): Stage {
  const md = iso.slice(5);
  if (md < t.starting) return 'not-yet';
  if (md < t.peak) return 'starting';
  if (md < t.fading) return 'peak';
  if (md < t.over) return 'fading';
  return 'over';
}

/** First and last day of a stage in `year`. Not yet runs from Jan 1; over has no end. */
export function stageSpan(t: UsualTiming, stage: Stage, year: number | string): [string, string | null] {
  switch (stage) {
    case 'not-yet':
      return [`${year}-01-01`, addDays(stageStart(t, 'starting', year), -1)];
    case 'starting':
      return [stageStart(t, 'starting', year), addDays(stageStart(t, 'peak', year), -1)];
    case 'peak':
      return [stageStart(t, 'peak', year), addDays(stageStart(t, 'fading', year), -1)];
    case 'fading':
      return [stageStart(t, 'fading', year), addDays(stageStart(t, 'over', year), -1)];
    case 'over':
      return [stageStart(t, 'over', year), null];
  }
}

/** Whole weeks a stage usually lasts, at least 1. */
export function stageWeeks(t: UsualTiming, stage: 'starting' | 'peak' | 'fading', year: number | string): number {
  const [from, to] = stageSpan(t, stage, year);
  return Math.max(1, Math.round((daysBetween(from, to ?? from) + 1) / 7));
}

export interface WeekCounts {
  people: number;
  peopleLastWeek: number;
  sightings: number;
  weekOf: string;
}

/** People and sightings in the week (Monday to Sunday) that holds `iso`, if the weekly file covers it. */
export function weekCounts(w: WeeklyMeadow | undefined, iso: string): WeekCounts | null {
  if (!w) return null;
  const monday = mondayOf(iso);
  const i = w.weekStarts.indexOf(monday);
  if (i < 0) return null;
  return {
    people: w.people2026[i] ?? 0,
    peopleLastWeek: i > 0 ? (w.people2026[i - 1] ?? 0) : 0,
    sightings: w.sightings2026[i] ?? 0,
    weekOf: monday,
  };
}

export interface StatusInput {
  coverage: Coverage;
  timing: UsualTiming;
  weekly?: WeeklyMeadow;
  /** People who tagged flowering at the meadow in the last 14 days, when known. */
  floweringPeople?: number;
}

/** Rules 1 to 3 for one meadow on one day. */
export function statusOn(input: StatusInput, iso: string): MeadowStatus {
  const year = iso.slice(0, 4);
  let stage = usualStage(input.timing, iso);
  const counts = input.coverage === 'usual-timing' ? null : weekCounts(input.weekly, iso);
  const live = !!counts && counts.people >= LIVE_PEOPLE;
  const flowering = input.floweringPeople ?? 0;
  let moved = false;
  if (live && stage === 'not-yet' && flowering >= FLOWERING_PEOPLE) {
    stage = 'starting';
    moved = true;
  }
  const [since, until] = moved ? [iso, stageSpan(input.timing, 'starting', year)[1]] : stageSpan(input.timing, stage, year);
  const status: MeadowStatus = {
    stage,
    source: live ? 'live' : 'usual',
    since: moved ? iso : since,
    likelyUntil: until,
    window: until ? [addDays(until, -7), until] : null,
  };
  if (counts) {
    status.people = counts.people;
    status.peopleLastWeek = counts.peopleLastWeek;
    status.sightings = counts.sightings;
  }
  if (input.floweringPeople != null) status.floweringTags = input.floweringPeople;
  return status;
}

/** Badges, pins and meters show four stages; a meadow that is over shows as Fading until the season closes. */
export function badgeStage(stage: Stage): BadgeStage {
  return stage === 'over' ? 'fading' : stage;
}

/** The badge's second line: "Seen this week" for live meadows, else "Usual timing". */
export function badgeSource(s: MeadowStatus): 'seen' | 'usual' {
  return s.source === 'live' ? 'seen' : 'usual';
}

/** "Usually peaks late July" */
export function usuallyPeaks(t: UsualTiming, year: number | string): string {
  return `Usually peaks ${partOfMonth(stageStart(t, 'peak', year))}`;
}

/** The meadow page's stage card: the note beside the title and the date line, worded per stage. */
export function stageDateLine(t: UsualTiming, s: MeadowStatus, year: number | string): { note: string; label: string; date: string | null } {
  switch (s.stage) {
    case 'not-yet':
      return { note: `Usually starts in ${partOfMonth(stageStart(t, 'starting', year))}`, label: 'Likely starting from', date: stageStart(t, 'starting', year) };
    case 'starting':
      return { note: `Starting usually lasts ${weeks(stageWeeks(t, 'starting', year))}`, label: 'Likely at peak from', date: stageStart(t, 'peak', year) };
    case 'peak':
      return { note: `Peak usually lasts ${weeks(stageWeeks(t, 'peak', year))}`, label: 'Likely at peak until', date: s.likelyUntil };
    case 'fading':
      return { note: `Fading usually lasts ${weeks(stageWeeks(t, 'fading', year))}`, label: 'Last flowers until about', date: s.likelyUntil };
    case 'over':
      return { note: usuallyPeaks(t, Number(year) + 1), label: 'Likely starting from', date: stageStart(t, 'starting', Number(year) + 1) };
  }
}

function weeks(n: number): string {
  return n === 1 ? '1 week' : `${n} weeks`;
}

/** The stage most likely on a given day, from the usual timing, with the reason Plan a visit gives. */
export function likelyStageOn(t: UsualTiming, s: MeadowStatus, iso: string): Stage {
  // A live move (rule 3) holds until the usual timing catches up with it.
  const usual = usualStage(t, iso);
  if (s.stage === 'starting' && usual === 'not-yet' && iso >= s.since) return 'starting';
  return usual;
}

/** Order for lists: peak first, then starting, fading, not yet, over. */
export const STAGE_ORDER: Record<Stage, number> = { peak: 0, starting: 1, fading: 2, 'not-yet': 3, over: 4 };
