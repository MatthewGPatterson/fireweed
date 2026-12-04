import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { statusOn, stageDateLine, usualStage, badgeStage } from '../src/lib/bloom.ts';
import { driveTime, countWord } from '../src/lib/format.ts';
import { longDate, mondayOf, partOfMonth, updatedAgo } from '../src/lib/dates.ts';
import { chartWeeks } from '../src/screens/meadow/sections.tsx';
import { chartTrend, chartWeekText } from '../src/ds/components.tsx';
import type { MeadowsFile, UsualTimingFile, WeeklyFile } from '../src/lib/types.ts';
import type { MeadowView } from '../src/lib/derive.ts';

const read = <T>(name: string): T => JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', name), 'utf8')) as T;
const timing = read<UsualTimingFile>('usual-timing.json').meadows;
const weekly = read<WeeklyFile>('weekly.json').meadows;
const meadows = read<MeadowsFile>('meadows.json').meadows;
const coverage = (id: string) => meadows.find((m) => m.id === id)!.coverage;
const input = (id: string) => ({ coverage: coverage(id), timing: timing[id]!, weekly: weekly[id]! });

describe('drive times round to the nearest 5 minutes', () => {
  it.each([
    [454, '7 h 35 min'],
    [242, '4 h'],
    [43, '45 min'],
    [100, '1 h 40 min'],
  ])('%i minutes reads %s', (min, text) => expect(driveTime(min)).toBe(text));
});

describe('dates', () => {
  it('finds the Monday of a week', () => expect(mondayOf('2026-07-18')).toBe('2026-07-13'));
  it('writes the long date', () => expect(longDate('2026-07-18')).toBe('Saturday, July 18'));
  it('names part of a month', () => expect(partOfMonth('2026-07-27')).toBe('late July'));
  it('says how long ago data was updated', () =>
    expect(updatedAgo('2026-07-18T08:40:00-07:00', new Date('2026-07-18T10:40:00-07:00'))).toBe('Updated 2 h ago'));
  it('writes small counts as words', () => expect(countWord(5)).toBe('Five'));
});

describe('rule 1: the stage starts from the usual timing', () => {
  const mits = timing.mits!;
  it.each([
    ['2026-06-28', 'not-yet'],
    ['2026-06-29', 'starting'],
    ['2026-07-13', 'peak'],
    ['2026-08-09', 'peak'],
    ['2026-08-10', 'fading'],
    ['2026-09-07', 'over'],
  ])('Meadows in the Sky on %s is %s', (day, stage) => expect(usualStage(mits, day)).toBe(stage));
  it('shows over as Fading on a badge', () => expect(badgeStage('over')).toBe('fading'));
});

describe('rule 2: live only when 5 or more people posted that week', () => {
  it('Meadows in the Sky on Jul 18, 2026: Peak, seen this week, 11 people', () => {
    const s = statusOn(input('mits'), '2026-07-18');
    expect(s).toMatchObject({ stage: 'peak', source: 'live', people: 11, peopleLastWeek: 9, sightings: 146, likelyUntil: '2026-08-09' });
  });
  it('Taylor Meadows with 4 people stays on its usual timing, and keeps the count for the chart', () => {
    const s = statusOn(input('taylor'), '2026-07-18');
    expect(s).toMatchObject({ stage: 'starting', source: 'usual', people: 4 });
  });
  it('a usual-timing meadow never shows live counts', () => {
    const s = statusOn(input('bigwhite'), '2026-07-18');
    expect(s.source).toBe('usual');
    expect(s.people).toBeUndefined();
  });
});

describe('rule 3: the stage moves only on flowering evidence', () => {
  it('3 people tagging flowers moves a live Not yet meadow to Starting', () => {
    const s = statusOn({ ...input('mits'), floweringPeople: 3, weekly: { ...weekly.mits!, people: weekly.mits!.people.map(() => 6) } }, '2026-06-20');
    expect(s.stage).toBe('starting');
  });
  it('2 people are not enough', () => {
    const s = statusOn({ ...input('mits'), floweringPeople: 2, weekly: { ...weekly.mits!, people: weekly.mits!.people.map(() => 6) } }, '2026-06-20');
    expect(s.stage).toBe('not-yet');
  });
});

describe('each stage words its date line', () => {
  const t = timing.mits!;
  it.each([
    ['2026-06-20', 'Likely starting from', '2026-06-29'],
    ['2026-07-01', 'Likely at peak from', '2026-07-13'],
    ['2026-07-18', 'Likely at peak until', '2026-08-09'],
    ['2026-08-20', 'Last flowers until about', '2026-09-06'],
  ])('on %s: %s %s', (day, label, date) => {
    const line = stageDateLine(t, statusOn(input('mits'), day), '2026');
    expect(line.label).toBe(label);
    expect(line.date).toBe(date);
  });
});

describe('the sightings chart', () => {
  it('shows five weeks back, this week and two ahead, with the usual peak bracketed', () => {
    const v = { meadow: meadows.find((m) => m.id === 'mits')!, timing: timing.mits!, weekly: weekly.mits!, status: statusOn(input('mits'), '2026-07-18') } as MeadowView;
    const { data, peak, highlight } = chartWeeks(v, '2026-07-18');
    expect(data.map((d) => d.label)).toEqual(['Jun 8', '15', '22', '29', 'Jul 6', '13', '20', '27']);
    expect(highlight).toBe(5);
    expect(peak).toEqual([5, 7]);
    expect(data[6]!.future).toBe(true);
  });

  it('reads each week the way the design board words it, with the trend and usual peak as its summary', () => {
    const v = { meadow: meadows.find((m) => m.id === 'mits')!, timing: timing.mits!, weekly: weekly.mits!, status: statusOn(input('mits'), '2026-07-18') } as MeadowView;
    const { data, summary } = chartWeeks(v, '2026-07-18');
    const text = data.map((d) => chartWeekText(d));
    expect(text[0]).toBe('Week of June 8: 0 people, last year 0');
    expect(text[5]).toBe('This week, July 13: 11 people posted 146 sightings, last year 5 people');
    expect(text[6]).toBe('Week of July 20: last year 8 people');
    expect(summary).toBe('Rising, from 0 people 5 weeks earlier to 11 this week. More than last year, when 5 people posted that week. Usual peak: July 13 to August 9.');
  });

  it('says when the count has come down from its high', () => {
    const weeks = [3, 9, 14, 6].map((value, i) => ({ label: String(i), name: `Week of July ${i + 1}`, value, lastYear: 6 }));
    expect(chartTrend(weeks, 3)).toBe('6 people this week, down from 14 in the week of July 3. The same as last year.');
    expect(chartTrend([{ label: 'a', value: 0 }, { label: 'b', value: 0 }], 1)).toBe('No one posted sightings in the last 2 weeks.');
  });
});
