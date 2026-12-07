/**
 * "Peak in other years" on Why this date (ForecastWhy board): when peak fell in each of the last five seasons, and
 * this year's beside them. Every season sits on one calendar, so the bars line up by date. Bars and lines stretch
 * with the card; labels keep their size.
 */
import { daysBetween, monthDay, shortDate } from '../../lib/dates.ts';
import { cx } from '../../lib/format.ts';
import type { MeadowStatus, PeakYear } from '../../lib/types.ts';
import './peak-years.css';

/** This year's row: solid from `from` to `solidTo`, hatched from there to `to`. */
export interface ThisYear {
  year: number;
  from: string;
  solidTo: string;
  to: string;
  /** At peak now ("Could end"), or not there yet ("Likely"). */
  kind: 'peak' | 'likely';
}

/** This year's peak: since it began and until it likely ends, or the usual peak while it's still ahead. */
export function thisYearPeak(s: MeadowStatus, usual: [string, string], year: number): ThisYear | null {
  if (s.stage === 'peak') {
    const to = s.likelyUntil ?? usual[1];
    return { year, from: s.since, solidTo: s.window?.[0] ?? to, to, kind: 'peak' };
  }
  if (s.stage === 'not-yet' || s.stage === 'starting') return { year, from: usual[0], solidTo: usual[0], to: usual[1], kind: 'likely' };
  return null;
}

/** "Peak lasted 2 to 3 weeks here", from the seasons with enough sightings, or null with fewer than three. */
export function peakLengths(years: PeakYear[]): { title: string; text: string } | null {
  const weeks = years.filter((y) => y.from && y.to).map((y) => Math.round((daysBetween(y.from!, y.to!) + 1) / 7));
  if (weeks.length < 3) return null;
  const lo = Math.min(...weeks);
  const hi = Math.max(...weeks);
  const span = lo === hi ? `${lo} ${lo === 1 ? 'week' : 'weeks'}` : `${lo} to ${hi} weeks`;
  return {
    title: `Peak lasted ${span} here`,
    text: weeks.length === years.length ? `In each of the last ${inWords(years.length)} seasons.` : `In the ${inWords(weeks.length)} of the last ${inWords(years.length)} seasons with enough sightings.`,
  };
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const inWords = (n: number) => WORDS[n] ?? String(n);

/** "In the last five seasons, peak ended between Jul 19 and Aug 2." */
export function pastRange(years: PeakYear[], edge: 'began' | 'ended'): string | null {
  const days = years.filter((y) => y.from && y.to).map((y) => (edge === 'began' ? y.from! : y.to!));
  if (days.length < 3) return null;
  const sorted = [...days].sort((a, b) => a.slice(5).localeCompare(b.slice(5)));
  const first = shortDate(sorted[0]!);
  const last = shortDate(sorted[sorted.length - 1]!);
  const seasons = `In the last ${inWords(days.length)} seasons`;
  return first === last ? `${seasons}, peak ${edge} about ${first}.` : `${seasons}, peak ${edge} between ${first} and ${last}.`;
}

/** Days into the year on one shared calendar, so every season's dates line up. */
const onCalendar = (iso: string) => daysBetween('2026-01-01', `2026${iso.slice(4)}`);

export function PeakYears({ years, now, today }: { years: PeakYear[]; now: ThisYear | null; today: string }) {
  const dates = [...years.flatMap((y) => (y.from && y.to ? [y.from, y.to] : [])), ...(now ? [now.from, now.to] : [])];
  if (!dates.length) return null;
  const days = dates.map(onCalendar);
  // From the 1st or 15th before the earliest date to the one after the latest, so the axis reads in half-months.
  const edge = (d: number, dir: -1 | 1) => {
    for (let x = d + 3 * dir; ; x += dir) {
      const md = new Date(Date.UTC(2026, 0, 1 + x));
      if (md.getUTCDate() === 1 || md.getUTCDate() === 15) return x;
    }
  };
  const start = edge(Math.min(...days), -1);
  const end = edge(Math.max(...days), 1);
  const at = (iso: string) => `${((onCalendar(iso) - start) / (end - start)) * 100}%`;
  const width = (a: string, b: string) => `${((onCalendar(b) - onCalendar(a) + 1) / (end - start)) * 100}%`;
  const ticks: string[] = [];
  for (let x = start; x <= end; x++) {
    const d = new Date(Date.UTC(2026, 0, 1 + x));
    if (d.getUTCDate() === 1 || d.getUTCDate() === 15) ticks.push(d.toISOString().slice(0, 10));
  }
  const showToday = onCalendar(today) >= start && onCalendar(today) <= end;
  const dense = ticks.length > 5;
  const summary = [
    ...years.map((y) => (y.from && y.to ? `${y.year}: peak from ${monthDay(y.from)} to ${monthDay(y.to)}` : `${y.year}: too few sightings`)),
    ...(now
      ? [
          now.kind === 'peak'
            ? `${now.year}: peak from ${monthDay(now.from)}, likely until ${monthDay(now.to)}${now.solidTo < now.to ? `, could end from ${monthDay(now.solidTo)}` : ''}`
            : `${now.year}: peak likely from ${monthDay(now.from)} to ${monthDay(now.to)}`,
        ]
      : []),
  ].join('. ');
  return (
    <figure className="m-card fw-chart peak-years">
      <figcaption className="fw-chart-head">
        <span className="title-sm">Peak in other years</span>
      </figcaption>
      <div className="fw-chart-legend caption" aria-hidden="true">
        {now?.kind === 'peak' && (
          <span>
            <span className="py-key is-now" />
            This year
          </span>
        )}
        {now && now.solidTo < now.to && (
          <span>
            <span className="py-key is-could" />
            {now.kind === 'peak' ? 'Could end' : 'Likely this year'}
          </span>
        )}
        <span>
          <span className="py-key is-past" />
          Past years
        </span>
      </div>
      <div className="py-plot" role="img" aria-label={`${summary}.`}>
        <div className="py-lines" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="py-line" style={{ left: at(t) }} />
          ))}
          {showToday && (
            <>
              <span className="py-today-label caption" style={{ left: at(today) }}>
                Today
              </span>
              <span className="py-today" style={{ left: at(today) }} />
            </>
          )}
        </div>
        {years.map((y) => (
          <div key={y.year} className="py-row" aria-hidden="true">
            <span className="py-year caption muted">{y.year}</span>
            <span className="py-track">
              {y.from && y.to ? <span className="py-bar is-past" style={{ left: at(y.from), width: width(y.from, y.to) }} /> : <span className="py-none caption muted">Too few sightings</span>}
            </span>
          </div>
        ))}
        {now && (
          <div className="py-row" aria-hidden="true">
            <span className="py-year caption is-now">{now.year}</span>
            <span className="py-track">
              {now.solidTo > now.from && <span className="py-bar is-now" style={{ left: at(now.from), width: width(now.from, now.solidTo) }} />}
              {now.to > now.solidTo && <span className="py-bar is-could" style={{ left: at(now.solidTo), width: width(now.solidTo, now.to) }} />}
              {now.kind === 'peak' && <span className="py-end" style={{ left: at(now.to) }} />}
            </span>
          </div>
        )}
        <div className={cx('py-axis caption muted', dense && 'is-dense')} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className={cx(t.endsWith('-15') && 'is-mid')} style={{ left: at(t) }}>
              {shortDate(t)}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
