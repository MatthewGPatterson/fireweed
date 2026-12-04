/** Pieces Discover shares across sizes: area picker, headline, stage counts, filters, meadow cards and rows. */
import { Link } from 'react-router';
import { Chip, Icon, IconButton, Notice, StatusBadge, StatusGlyph } from '../../ds/components.tsx';
import type { MeadowView } from '../../lib/derive.ts';
import { shortPark } from '../../lib/derive.ts';
import { badgeSource, badgeStage, STAGE_WORD } from '../../lib/bloom.ts';
import { photoUrl } from '../../lib/data.ts';
import { countWord, cx, driveTime, people } from '../../lib/format.ts';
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
    <Link to="/settings" className={cx('area-picker label', tone === 'glass' && 'is-glass')} aria-label={`${label}. Change home area`}>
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

/** "11 people" for live meadows, "Usual timing" for the rest. */
export function peopleOrUsual(v: MeadowView): string {
  return v.status.source === 'live' && v.status.people != null ? people(v.status.people) : 'Usual timing';
}

export function driveText(v: MeadowView, withWord: boolean): string {
  if (v.driveMinutes == null) return '';
  return `${driveTime(v.driveMinutes)}${v.ferry ? ' with ferry' : withWord ? ' drive' : ''}`;
}

/** A photo card that opens the meadow. Featured cards are taller and say "drive". */
export function MeadowCard({ v, featured, height, selected, onFocusPin }: { v: MeadowView; featured?: boolean; height?: number; selected?: boolean; onFocusPin?: (id: string) => void }) {
  const stage = badgeStage(v.status.stage);
  const to = `/meadows/${v.meadow.id}`;
  return (
    <article
      className={cx('meadow-card', featured && 'is-featured', selected && 'is-selected')}
      style={height ? { height } : undefined}
      onMouseEnter={onFocusPin ? () => onFocusPin(v.meadow.id) : undefined}
    >
      {v.meadow.photo ? <img className="meadow-card-img" src={photoUrl(v.meadow.photo.file)} alt={v.meadow.photo.alt} /> : <span className="meadow-card-img thumb-ph" aria-hidden="true" />}
      <span className="meadow-card-scrim" aria-hidden="true" />
      <StatusBadge status={stage} className="meadow-card-badge" />
      <span className="meadow-card-open fw-iconbtn fw-iconbtn-glass" aria-hidden="true">
        <Icon name="arrow-up-right" size={22} />
      </span>
      <div className="meadow-card-body">
        <span className="meadow-card-park caption">{v.meadow.park}</span>
        <h3 className="meadow-card-name">
          <Link to={to} className="meadow-card-link">
            {v.meadow.name}
          </Link>
        </h3>
        <div className="meadow-card-meta caption">
          {v.driveMinutes != null && (
            <span>
              <Icon name="clock" size={16} />
              {driveText(v, !!featured)}
            </span>
          )}
          <span>
            <Icon name={v.status.source === 'live' ? 'users' : 'history'} size={16} />
            {peopleOrUsual(v)}
          </span>
        </div>
      </div>
    </article>
  );
}

/** A list row: thumbnail, name, stage and park, drive and people. */
export function MeadowRow({ v, selected, people: showPeople = true }: { v: MeadowView; selected?: boolean; people?: boolean }) {
  const stage = badgeStage(v.status.stage);
  return (
    <li className={cx('meadow-row', selected && 'is-selected')}>
      <Link to={`/meadows/${v.meadow.id}`} className="meadow-row-link">
        {v.meadow.photo ? <img className="meadow-row-thumb" src={photoUrl(v.meadow.photo.file)} alt="" /> : <span className="meadow-row-thumb thumb-ph" aria-hidden="true" />}
        <span className="meadow-row-text">
          <span className="meadow-row-name">{v.meadow.name}</span>
          <span className="meadow-row-stage caption">
            <span className={cx('meadow-row-glyph', `fw-pin-${stage}`)}>
              <StatusGlyph status={stage} size={12} />
            </span>
            <span>{STAGE_WORD[stage]}</span>
            <span className="muted">· {shortPark(v.meadow.park)}</span>
          </span>
          <span className="meadow-row-meta caption muted">
            {driveText(v, true)}
            {showPeople && ` · ${v.status.source === 'live' && v.status.people != null ? `${people(v.status.people)} this week` : 'Usual timing'}`}
          </span>
        </span>
        <Icon name="chevron-right" size={20} className="muted" />
      </Link>
    </li>
  );
}

/** The card for the pin selected on the map. */
export function MapMeadowCard({ v, onClose }: { v: MeadowView; onClose?: () => void }) {
  const stage = badgeStage(v.status.stage);
  return (
    <div className="map-meadow-card">
      <Link to={`/meadows/${v.meadow.id}`} className="map-meadow-card-link">
        {v.meadow.photo ? <img src={photoUrl(v.meadow.photo.file)} alt="" /> : <span className="thumb-ph" aria-hidden="true" />}
        <span className="map-meadow-card-text">
          <span className={cx('map-meadow-card-stage caption', `fw-pin-${stage}`)}>
            <StatusGlyph status={stage} size={12} />
            <span>{v.status.source === 'live' && stage === 'peak' ? 'Peak now' : STAGE_WORD[stage]}</span>
            {badgeSource(v.status) === 'usual' && <span className="muted">· Usual timing</span>}
          </span>
          <span className="title-sm">{v.meadow.name}</span>
          <span className="caption muted">
            {shortPark(v.meadow.park)}
            {v.driveMinutes != null && ` · ${driveText(v, false)}`}
          </span>
        </span>
        <Icon name="chevron-right" size={20} className="muted" />
      </Link>
      {onClose && <IconButton icon="x" label="Close" variant="surface" size="sm" className="map-meadow-card-close" onClick={onClose} />}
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

export function SectionHead({ title, count, to, id }: { title: string; count?: string; to?: string; id?: string }) {
  return (
    <div className="section-head">
      <h2 className="title-sm" id={id}>
        {title}
      </h2>
      {to ? (
        <Link to={to} className="text-link caption">
          {count ?? 'See all'}
          <Icon name="arrow-right" size={16} />
        </Link>
      ) : (
        count && <span className="caption muted">{count}</span>
      )}
    </div>
  );
}
