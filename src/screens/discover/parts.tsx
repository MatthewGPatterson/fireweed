/** Pieces Discover shares across sizes: area picker, headline, stage counts and filters. Cards and rows are in components/meadows.tsx. */
import { Link } from 'react-router';
import { Chip, Icon, Notice, StatusGlyph } from '../../ds/components.tsx';
import { STAGE_WORD } from '../../lib/bloom.ts';
import { countWord, cx, people } from '../../lib/format.ts';
import { weekdayName } from '../../lib/dates.ts';
import type { ConditionsNotice } from '../../lib/types.ts';

export type Filter = 'peak' | 'starting' | 'near' | 'easy';

export const FILTERS: { id: Filter; label: string; title: string }[] = [
  { id: 'peak', label: 'Peak now', title: 'Peak now' },
  { id: 'starting', label: 'Starting', title: 'Starting' },
  { id: 'near', label: 'Near me', title: 'Closest first' },
  { id: 'easy', label: 'Easy hikes', title: 'Easy hikes' },
];

export function AreaPicker({ label, tone = 'surface' }: { label: string; tone?: 'surface' | 'glass' }) {
  return (
    <Link to="/settings/home-area" className={cx('area-picker label', tone === 'glass' && 'is-glass')} aria-label={`${label}. Change home area`}>
      <Icon name="map-pin" size={20} />
      <span>{label}</span>
      <Icon name="chevron-down" size={18} />
    </Link>
  );
}

/** "Five meadows are at peak this weekend." */
export function peakLine(n: number, asOf: string, weekend: boolean): string {
  const day = weekdayName(asOf);
  const when = weekend && ['Friday', 'Saturday', 'Sunday'].includes(day) ? ' this weekend' : '';
  if (n === 0) return `No meadows are at peak near you${when}.`;
  return `${countWord(n)} ${n === 1 ? 'meadow is' : 'meadows are'} at peak${when}.`;
}

export function Headline({ count, asOf, weekend, className }: { count: number; asOf: string; weekend: boolean; className?: string }) {
  return (
    <h1 className={cx('disc-title', className)}>
      <span className="disc-title-q">Where’s it blooming?</span>{' '}
      <span className="disc-title-a">{peakLine(count, asOf, weekend)}</span>
    </h1>
  );
}

/** Desktop and tablet landscape: one row of counts with the update time. */
export function StageCounts({ counts, updated, compact }: { counts: { peak: number; starting: number; fading: number }; updated: string; compact?: boolean }) {
  return (
    <div className={cx('stage-counts', compact && 'is-compact')}>
      {(['peak', 'starting', 'fading'] as const).map((s) => (
        <span key={s} className={cx('stage-count caption', `fw-pin-${s}`)}>
          <StatusGlyph status={s} size={12} />
          <span className="stage-count-word">{STAGE_WORD[s]}</span>
          <b className="fw-num">{counts[s]}</b>
        </span>
      ))}
      {!compact && <span className="grow" />}
      {!compact && <span className="caption muted">{updated}</span>}
    </div>
  );
}

/** Phone and tablet portrait: "This weekend across BC" with the three counts as big numbers. */
export function WeekendCard({ counts, updated, peopleCount, sightings }: { counts: { peak: number; starting: number; fading: number }; updated: string; peopleCount: number; sightings: number }) {
  return (
    <section className="weekend-card" aria-label="Bloom across BC">
      <div className="weekend-card-head">
        <h2 className="title-sm">This weekend across BC</h2>
        <span className="caption muted">{updated}</span>
      </div>
      <div className="weekend-card-counts">
        {(['peak', 'starting', 'fading'] as const).map((s) => (
          <div key={s} className={cx('weekend-count', `fw-pin-${s}`)}>
            <span className="weekend-count-word caption">
              <StatusGlyph status={s} size={12} />
              {STAGE_WORD[s]}
            </span>
            <span className="stat-xl fw-num">{counts[s]}</span>
          </div>
        ))}
      </div>
      {peopleCount > 0 && (
        <p className="caption muted">
          {people(peopleCount)} posted {sightings.toLocaleString('en-CA')} sightings this week
        </p>
      )}
    </section>
  );
}

export function FilterChips({ value, onChange, scroll }: { value: Filter; onChange: (f: Filter) => void; scroll?: boolean }) {
  return (
    <div className={cx('chip-row', scroll && 'is-scroll')} role="group" aria-label="Show meadows">
      {FILTERS.map((f) => (
        <Chip key={f.id} selected={value === f.id} onClick={() => onChange(f.id)}>
          {f.label}
        </Chip>
      ))}
    </div>
  );
}

export function RegionNotices({ notices }: { notices: ConditionsNotice[] }) {
  if (!notices.length) return null;
  const n = notices[0]!;
  return (
    <Notice title={n.title}>
      {n.text}
      {n.kind === 'fire-ban' && ' Check BC Parks before you go.'}
    </Notice>
  );
}
