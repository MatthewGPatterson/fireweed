/** Meadow cards and rows, and the small pieces around them, shared by Discover, the lists, Saved and Search. */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, IconButton, StatusBadge, StatusGlyph, type IconName } from '../ds/components.tsx';
import type { MeadowView } from '../lib/derive.ts';
import { shortPark } from '../lib/derive.ts';
import { badgeSource, badgeStage, stageStart, STAGE_WORD } from '../lib/bloom.ts';
import { PhotoImg } from './PhotoImg.tsx';
import { cx, driveTime, people } from '../lib/format.ts';
import { partOfMonth, shortDate } from '../lib/dates.ts';
import './components.css';

/** "11 people" for live meadows, "Usual timing" for the rest. */
export function peopleOrUsual(v: MeadowView): string {
  return v.status.source === 'live' && v.status.people != null ? people(v.status.people) : 'Usual timing';
}

/** "3 h 30 min drive", "4 h with ferry", or "3 h 30 min" without the word. */
export function driveText(v: MeadowView, withWord: boolean): string {
  if (v.driveMinutes == null) return '';
  return `${driveTime(v.driveMinutes)}${v.ferry ? ' with ferry' : withWord ? ' drive' : ''}`;
}

/** Coming into bloom: "Peak from about Jul 20" while starting, "Starts about Jul 27" before that. */
export function comingLine(v: MeadowView, year: string | number): string {
  if (v.status.stage === 'not-yet') return `Starts about ${shortDate(stageStart(v.timing, 'starting', year))}`;
  return `Peak from about ${shortDate(stageStart(v.timing, 'peak', year))}`;
}

/** Plan a trip's rows: "until about Aug 9" at peak, "peak from about Jul 28" before it. */
export function untilLine(v: MeadowView, year: string | number): string {
  const s = v.status;
  switch (s.stage) {
    case 'peak':
      return s.likelyUntil ? `until about ${shortDate(s.likelyUntil)}` : shortPark(v.meadow.park);
    case 'starting':
    case 'not-yet':
      return `peak from about ${shortDate(stageStart(v.timing, 'peak', year))}`;
    case 'fading':
      return s.likelyUntil ? `last flowers until about ${shortDate(s.likelyUntil)}` : shortPark(v.meadow.park);
    case 'over':
      return `usually peaks ${partOfMonth(stageStart(v.timing, 'peak', Number(year) + 1))}`;
  }
}

/**
 * What a card says under the name.
 * discover: Discover's cards; only the featured card says "drive".
 * list: the Peak now page, "3 h 30 min drive" and people.
 * drive: Saved, the drive alone.
 * coming: Coming into bloom, the peak or start date and the drive.
 */
export type CardMeta = 'discover' | 'list' | 'drive' | 'coming';

export function MeadowCard({
  v,
  featured,
  height,
  selected,
  onFocusPin,
  meta = 'discover',
  year,
  level = 3,
}: {
  v: MeadowView;
  /** The name's heading level: 3 under a section heading (Discover), 2 straight under the page title (the lists). */
  level?: 2 | 3;
  featured?: boolean;
  height?: number;
  selected?: boolean;
  /** Pointing at the card points out its pin on the map; leaving it passes null. */
  onFocusPin?: (id: string | null) => void;
  meta?: CardMeta;
  year?: string;
}) {
  const stage = badgeStage(v.status.stage);
  const to = `/meadows/${v.meadow.id}`;
  const withWord = meta === 'list' || meta === 'drive' || (meta === 'discover' && !!featured);
  return (
    <article
      className={cx('meadow-card', featured && 'is-featured', selected && 'is-selected')}
      style={height ? { height } : undefined}
      onMouseEnter={onFocusPin ? () => onFocusPin(v.meadow.id) : undefined}
      onMouseLeave={onFocusPin ? () => onFocusPin(null) : undefined}
    >
      {v.meadow.photo ? <PhotoImg className="meadow-card-img" file={v.meadow.photo.file} size="card" alt={v.meadow.photo.alt} /> : <span className="meadow-card-img thumb-ph" aria-hidden="true" />}
      <span className="meadow-card-scrim" aria-hidden="true" />
      <StatusBadge status={stage} className="meadow-card-badge" />
      <span className="meadow-card-open fw-iconbtn fw-iconbtn-glass" aria-hidden="true">
        <Icon name="arrow-up-right" size={22} />
      </span>
      <div className="meadow-card-body">
        <span className="meadow-card-park caption">{v.meadow.park}</span>
        <Heading level={level} className="meadow-card-name">
          <Link to={to} className="meadow-card-link">
            {v.meadow.name}
          </Link>
        </Heading>
        <div className="meadow-card-meta caption">
          {meta === 'coming' && year && (
            <span>
              <Icon name="calendar" size={16} />
              {comingLine(v, year)}
            </span>
          )}
          {v.driveMinutes != null && (
            <span>
              <Icon name="clock" size={16} />
              {driveText(v, withWord)}
            </span>
          )}
          {(meta === 'discover' || meta === 'list') && (
            <span>
              <Icon name={v.status.source === 'live' ? 'users' : 'history'} size={16} />
              {peopleOrUsual(v)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

/** "3 h 30 min drive · 15 people this week": the third line rows show by default. */
export function driveAndPeople(v: MeadowView): string {
  const who = v.status.source === 'live' && v.status.people != null ? `${people(v.status.people)} this week` : 'Usual timing';
  return [driveText(v, true), who].filter(Boolean).join(' · ');
}

/**
 * A list row: thumbnail, name, then the stage and a detail (the park unless given), then an optional third line.
 * With `action`, the row ends in that control instead of a chevron.
 */
export function MeadowRow({
  v,
  selected,
  detail,
  meta,
  to,
  action,
}: {
  v: MeadowView;
  selected?: boolean;
  detail?: string;
  /** Third line. Leave out for drive and people; pass null for none. */
  meta?: string | null;
  to?: string;
  action?: ReactNode;
}) {
  const stage = badgeStage(v.status.stage);
  const third = meta === undefined ? driveAndPeople(v) : meta;
  return (
    <li className={cx('meadow-row', selected && 'is-selected', action != null && 'has-action')}>
      <Link to={to ?? `/meadows/${v.meadow.id}`} className="meadow-row-link">
        {v.meadow.photo ? <PhotoImg className="meadow-row-thumb" file={v.meadow.photo.file} size="thumb" alt="" loading="lazy" /> : <span className="meadow-row-thumb thumb-ph" aria-hidden="true" />}
        <span className="meadow-row-text">
          <span className="meadow-row-name">{v.meadow.name}</span>
          <span className="meadow-row-stage caption">
            <span className={cx('meadow-row-glyph', `fw-pin-${stage}`)}>
              <StatusGlyph status={stage} size={12} />
            </span>
            <span>{STAGE_WORD[stage]}</span>
            <span className="meadow-row-detail">· {detail ?? shortPark(v.meadow.park)}</span>
          </span>
          {third && <span className="meadow-row-meta caption muted">{third}</span>}
        </span>
        {action == null && <Icon name="chevron-right" size={20} className="muted" />}
      </Link>
      {action != null && <span className="meadow-row-action">{action}</span>}
    </li>
  );
}

/** The card for the pin selected on the map. */
export function MapMeadowCard({ v, onClose }: { v: MeadowView; onClose?: () => void }) {
  const stage = badgeStage(v.status.stage);
  return (
    <div className="map-meadow-card">
      <Link to={`/meadows/${v.meadow.id}`} className="map-meadow-card-link">
        {v.meadow.photo ? <PhotoImg file={v.meadow.photo.file} size="thumb" alt="" /> : <span className="thumb-ph" aria-hidden="true" />}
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

export function SectionHead({ title, count, to, id, action }: { title: string; count?: string; to?: string; id?: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <h2 className="title-sm" id={id}>
        {title}
      </h2>
      {action ??
        (to ? (
          <Link to={to} className="text-link caption">
            {count ?? 'See all'}
            <Icon name="arrow-right" size={16} />
          </Link>
        ) : (
          count && <span className="caption muted">{count}</span>
        ))}
    </div>
  );
}

/** A row that leads somewhere other than a meadow, such as "6 more starting farther away". */
export function MoreRow({ icon, title, text, to }: { icon: IconName; title: string; text: string; to: string }) {
  return (
    <Link to={to} className="more-row">
      <span className="more-row-icon" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <span className="more-row-text">
        <span className="title-sm">{title}</span>
        <span className="caption muted">{text}</span>
      </span>
      <Icon name="chevron-right" size={20} className="muted" />
    </Link>
  );
}

function Heading({ level, className, children }: { level: 2 | 3; className: string; children: ReactNode }) {
  return level === 2 ? <h2 className={className}>{children}</h2> : <h3 className={className}>{children}</h3>;
}
