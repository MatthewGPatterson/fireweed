/**
 * The Fireweed design system's components, ported from its bundle (components/bundle.js) to typed React.
 * Markup and class names match the design system, so ds.css (its bundle.css) styles them unchanged.
 */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { ICONS, type IconName } from './icons.ts';
import type { BadgeStage } from '../lib/types.ts';
import { cx } from '../lib/format.ts';

export type { IconName };

const STATUS: Record<BadgeStage, string> = { 'not-yet': 'Not yet', starting: 'Starting', peak: 'Peak', fading: 'Fading' };
const STAGES: BadgeStage[] = ['not-yet', 'starting', 'peak', 'fading'];

export interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  /** Only when the icon stands alone and means something; otherwise it is hidden from assistive tech. */
  label?: string;
  className?: string;
}

export function Icon({ name, size = 24, strokeWidth = 1.75, label, className }: IconProps) {
  const Cmp = ICONS[name];
  return (
    <Cmp
      className={cx('fw-icon', className)}
      size={size}
      strokeWidth={strokeWidth}
      focusable="false"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

/** The four bloom-status glyphs: empty, quarter, full, half. */
export function StatusGlyph({ status, size = 14 }: { status: BadgeStage; size?: number }) {
  return (
    <svg className="fw-glyph" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <GlyphParts status={status} />
    </svg>
  );
}

export function GlyphParts({ status }: { status: BadgeStage }) {
  return (
    <>
      <circle cx={7} cy={7} r={5.25} fill="none" stroke="currentColor" strokeWidth={1.5} />
      {status === 'peak' && <circle cx={7} cy={7} r={5.25} fill="currentColor" />}
      {status === 'starting' && <path d="M7 7 L7 1.75 A5.25 5.25 0 0 1 12.25 7 Z" fill="currentColor" />}
      {status === 'fading' && <path d="M7 1.75 A5.25 5.25 0 0 0 7 12.25 Z" fill="currentColor" />}
    </>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = Ember, once per screen; secondary (default) = Ink fill; glass = over photos; ghost = text only;
   *  outline = a bordered pill for quieter actions on plain backgrounds, as the Saved and empty-state boards draw it. */
  variant?: 'primary' | 'secondary' | 'glass' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconRight?: IconName;
  block?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant = 'secondary', size = 'md', icon, iconRight, block, className, children, type, ...rest }: ButtonProps) {
  const iconSize = size === 'sm' ? 18 : 20;
  return (
    <button
      type={type ?? 'button'}
      className={cx('fw-btn', `fw-btn-${variant}`, size !== 'md' && `fw-btn-${size}`, block && 'fw-btn-block', 'label', className)}
      {...rest}
    >
      {icon && <Icon name={icon} size={iconSize} />}
      <span>{children}</span>
      {iconRight && <Icon name={iconRight} size={iconSize} />}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Becomes the aria-label and tooltip. */
  label: string;
  /** glass (default, over photos) | surface (on bg) | solid (Ink) | ember (one per screen). */
  variant?: 'glass' | 'surface' | 'solid' | 'ember';
  size?: 'sm' | 'md';
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ icon, label, variant = 'glass', size, className, ...rest }: IconButtonProps) {
  const small = size === 'sm';
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('fw-iconbtn', `fw-iconbtn-${variant}`, small && 'fw-iconbtn-sm', className)}
      {...rest}
    >
      <Icon name={icon} size={small ? 18 : 22} />
    </button>
  );
}

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: IconName;
  tone?: 'default' | 'glass';
}

export function Chip({ selected, icon, tone, className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected ? 'true' : 'false'}
      className={cx('fw-chip', tone === 'glass' && 'fw-chip-glass', 'label', className)}
      {...rest}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export interface SegmentedControlProps {
  options: { value: string; label: string }[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label: string;
  className?: string;
}

export function SegmentedControl({ options, value, defaultValue, onChange, label, className }: SegmentedControlProps) {
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value ?? '');
  const current = value ?? own;
  const pick = (v: string) => {
    if (value == null) setOwn(v);
    onChange?.(v);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = Math.max(0, options.findIndex((o) => o.value === current));
    const next = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length];
    if (!next) return;
    pick(next.value);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className={cx('fw-seg', className)}>
      {options.map((o) => {
        const sel = o.value === current;
        return (
          <button key={o.value} type="button" role="tab" data-value={o.value} aria-selected={sel} tabIndex={sel ? 0 : -1} className="label" onClick={() => pick(o.value)}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export interface SearchFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  onFilter?: () => void;
  label?: string;
  ref?: Ref<HTMLInputElement>;
}

export function SearchField({ onFilter, className, label, placeholder, ...rest }: SearchFieldProps) {
  return (
    <div className={cx('fw-search', className)}>
      <Icon name="search" size={20} />
      <input type="search" aria-label={label ?? placeholder ?? 'Search'} placeholder={placeholder} className="body" {...rest} />
      {onFilter && <IconButton icon="sliders-horizontal" label="Filters" variant="solid" size="sm" onClick={onFilter} />}
    </div>
  );
}

export interface StatusBadgeProps {
  status: BadgeStage;
  /** 'seen' = "Seen this week" (5 or more people posted in the last 7 days), 'usual' = "Usual timing". With 'seen', Peak reads "Peak now". */
  source?: 'seen' | 'usual';
  children?: ReactNode;
  className?: string;
}

export function StatusBadge({ status, source, children, className }: StatusBadgeProps) {
  const s = STATUS[status] ? status : 'not-yet';
  const src = source === 'seen' ? 'Seen this week' : source === 'usual' ? 'Usual timing' : null;
  const word = children ?? (s === 'peak' && source === 'seen' ? 'Peak now' : STATUS[s]);
  return (
    <span className={cx('fw-status', `fw-status-${s}`, 'label', className)}>
      <StatusGlyph status={s} />
      <span className="fw-status-text">{word}</span>
      {src && <span className="fw-status-sep" aria-hidden="true" />}
      {src && <span className="fw-status-source">{src}</span>}
    </span>
  );
}

export interface BloomMeterProps {
  stage: BadgeStage;
  title?: string;
  note?: string;
  className?: string;
}

export function BloomMeter({ stage, title, note, className }: BloomMeterProps) {
  const at = Math.max(0, STAGES.indexOf(stage));
  return (
    <div className={cx('fw-meter', className)} role="img" aria-label={`${title ?? 'Bloom stage'}: ${STATUS[STAGES[at]!]}${note ? `. ${note}` : ''}`}>
      {title && (
        <div className="fw-meter-head">
          <span className="title-sm">{title}</span>
          {note && <span className="body-sm fw-muted">{note}</span>}
        </div>
      )}
      <div className="fw-meter-track" aria-hidden="true">
        {STAGES.map((s, i) => (
          <span key={s} className={cx('fw-meter-seg', `fw-seg-${s}`, i <= at && 'is-on', i === at && 'is-current')} />
        ))}
      </div>
      <div className="fw-meter-labels caption" aria-hidden="true">
        {STAGES.map((s, i) => (
          <span key={s} className={cx(`fw-seg-${s}`, i === at && 'is-current')}>
            {i === at && <StatusGlyph status={s} size={12} />}
            {STATUS[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface NoticeProps {
  title: string;
  children?: ReactNode;
  icon?: IconName;
  /** Announces immediately (role="alert"); for closures in force today. */
  urgent?: boolean;
  className?: string;
}

export function Notice({ title, children, icon = 'triangle-alert', urgent, className }: NoticeProps) {
  return (
    <div className={cx('fw-notice', className)} role={urgent ? 'alert' : 'status'}>
      <span className="fw-notice-icon">
        <Icon name={icon} size={20} />
      </span>
      <div className="fw-notice-text">
        <div className="title-sm">{title}</div>
        {children && <div className="body-sm fw-muted">{children}</div>}
      </div>
    </div>
  );
}

export interface BottomNavItem {
  id: string;
  label: string;
  icon: IconName;
}

export interface SpotCardProps {
  name: string;
  region?: string;
  image?: string;
  imageAlt?: string;
  status?: BadgeStage;
  meta?: { icon?: IconName; text: string }[];
  onOpen?: () => void;
  height?: number;
  className?: string;
}

export function SpotCard({ name, region, image, imageAlt, status, meta = [], onOpen, height = 420, className }: SpotCardProps) {
  return (
    <article className={cx('fw-card', className)} style={{ height }}>
      {image && <img className="fw-card-img" src={image} alt={imageAlt ?? ''} />}
      <div className="fw-card-top">
        {status ? <StatusBadge status={status} /> : <span />}
        {onOpen && <IconButton icon="arrow-up-right" label={`Open ${name}`} onClick={onOpen} />}
      </div>
      <div className="fw-card-body">
        {region && <div className="fw-card-region body-sm">{region}</div>}
        <h3 className="fw-card-title title-lg">{name}</h3>
        {meta.length > 0 && (
          <div className="fw-card-meta body-sm">
            {meta.map((m, i) => (
              <span key={i} className="fw-meta">
                {m.icon && <Icon name={m.icon} size={18} />}
                {m.text}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export interface StatTileProps {
  label: string;
  value: ReactNode;
  unit?: string;
  caption?: string;
  icon?: IconName;
  tone?: 'surface' | 'glass' | 'growth' | 'ember';
  className?: string;
}

export function StatTile({ label, value, unit, caption, icon, tone = 'surface', className }: StatTileProps) {
  return (
    <div className={cx('fw-stat', `fw-stat-${tone}`, className)}>
      <div className="fw-stat-head">
        <span className="fw-stat-label label">{label}</span>
        {icon && (
          <span className="fw-stat-icon">
            <Icon name={icon} size={18} />
          </span>
        )}
      </div>
      <div className="fw-stat-foot">
        <div className="fw-stat-value">
          <span className="stat-xl fw-num">{value}</span>
          {unit && <span className="fw-stat-unit body-sm">{unit}</span>}
        </div>
        {caption && <div className="fw-stat-caption body-sm">{caption}</div>}
      </div>
    </div>
  );
}

export interface SightingsChartDatum {
  label: string;
  /** The week in full, for its tooltip and screen readers: "Week of June 8", "This week, July 13". */
  name?: string;
  value?: number;
  /** Sightings posted that week, shown beside the people in its tooltip. */
  sightings?: number;
  lastYear?: number;
  future?: boolean;
}

export interface SightingsChartProps {
  data: SightingsChartDatum[];
  highlight?: number;
  title?: string;
  period?: string;
  total?: ReactNode;
  delta?: number;
  totalLabel?: string;
  peak?: [number, number];
  peakLabel?: string;
  thisLabel?: string;
  lastLabel?: string;
  lead?: ReactNode;
  /** The chart's text summary. Defaults to the trend in words (see chartTrend). */
  ariaLabel?: string;
  /** What the bars count, one and many: people by default, or sightings. */
  unit?: [string, string];
  /** What the change is measured from: "last week" by default, or a month ("October"). */
  deltaFrom?: string;
  /** The steps' name for screen readers: "Week by week" by default. */
  stepsLabel?: string;
  className?: string;
  /** Extra content under the lead, such as the source line. */
  children?: ReactNode;
}

function niceStep(mx: number): number {
  for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 3000, 5000, 10000, 20000, 25000, 50000]) if (s * 3 >= mx) return s;
  return 100000;
}

/** Axis numbers stay short: 1500 is "1.5k". */
const tickText = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n));

const PLOT_W = 318;
const PLOT_H = 124;
const pctX = (x: number) => `${(x / PLOT_W) * 100}%`;
const pctY = (y: number) => `${(y / PLOT_H) * 100}%`;
const PEOPLE: [string, string] = ['person', 'people'];
const peopleWord = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;
const unitWord = (n: number, unit: [string, string]) => `${n.toLocaleString('en-CA')} ${n === 1 ? unit[0] : unit[1]}`;
const sightingsWord = (n: number) => `${n} ${n === 1 ? 'sighting' : 'sightings'}`;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * One step in words, as its column reads to screen readers: "Week of June 8: 0 people, last year 0", or with
 * another unit, "December 2025: 10 sightings, last year 8".
 */
export function chartWeekText(d: SightingsChartDatum, unit: [string, string] = PEOPLE): string {
  const name = d.name ?? d.label;
  if (d.future || d.value == null) return d.lastYear != null ? `${name}: last year ${unitWord(d.lastYear, unit)}` : `${name}: no count yet`;
  const posted = d.sightings != null && d.value > 0;
  const now = posted ? `${peopleWord(d.value)} posted ${sightingsWord(d.sightings!)}` : unitWord(d.value, unit);
  if (d.lastYear == null) return `${name}: ${now}`;
  return `${name}: ${now}, last year ${posted ? unitWord(d.lastYear, unit) : d.lastYear.toLocaleString('en-CA')}`;
}

/** The trend in words, the chart's text summary (build spec: Accessibility, "Charts get a text summary"). */
export function chartTrend(data: SightingsChartDatum[], hi: number): string {
  const seen = data.slice(0, hi + 1).filter((d) => !d.future && d.value != null);
  const vals = seen.map((d) => d.value ?? 0);
  if (!vals.length) return 'No counts yet.';
  const now = vals[vals.length - 1]!;
  const first = vals[0]!;
  const top = Math.max(...vals);
  const weeks = vals.length - 1;
  let line: string;
  if (top === 0) line = weeks ? `No one posted sightings in the last ${weeks + 1} weeks.` : 'No one posted sightings this week.';
  else if (weeks === 0) line = `${peopleWord(now)} posted this week.`.replace(/^./, (c) => c.toUpperCase());
  else if (now === top && now > first) line = `Rising, from ${peopleWord(first)} ${weeks === 1 ? 'last week' : `${weeks} weeks earlier`} to ${now} this week.`;
  else if (now < top) {
    const at = seen[vals.indexOf(top)]!;
    line = `${peopleWord(now)} this week, down from ${top} in the ${at.name ? lowerFirst(at.name) : `week of ${at.label}`}.`.replace(/^./, (c) => c.toUpperCase());
  } else line = `Steady at ${peopleWord(now)} a week.`;
  const ly = data[hi]?.lastYear;
  if (ly != null && top > 0) {
    line += now > ly ? ` More than last year, when ${peopleWord(ly)} posted that week.` : now < ly ? ` Fewer than last year, when ${peopleWord(ly)} posted that week.` : ' The same as last year.';
  }
  return line;
}

/**
 * People posting sightings by week. Pointing at or focusing a week tints its column and shows that week's numbers in
 * a tooltip that keeps its size at any width (build spec: Interactions, Charts). The weeks are one tab stop; the
 * arrow keys, Home and End move between them, and Esc or a tap elsewhere closes the tooltip.
 */
export function SightingsChart(props: SightingsChartProps) {
  const { data, title, period, total, delta, totalLabel, peak, peakLabel, thisLabel, lastLabel, lead, ariaLabel, className, children } = props;
  const unit = props.unit ?? PEOPLE;
  const from = props.deltaFrom ?? 'last week';
  const n = Math.max(1, data.length);
  const W = PLOT_W;
  const X0 = 22;
  const B = 104;
  const slot = (W - X0) / n;
  const bw = Math.min(18, slot * 0.5);
  let hi = props.highlight ?? -1;
  if (props.highlight == null) data.forEach((d, i) => !d.future && d.value != null && (hi = i));
  const [shown, setShown] = useState<number | null>(null);
  const [stop, setStop] = useState(Math.max(0, hi));
  const plotRef = useRef<HTMLDivElement>(null);
  const weekRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tip = shown != null && shown < data.length ? shown : null;
  useEffect(() => {
    if (tip == null) return;
    const away = (e: PointerEvent) => {
      if (!plotRef.current?.contains(e.target as Node)) setShown(null);
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setShown(null);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [tip]);
  let mx = 1;
  for (const d of data) {
    if (d.value != null && d.value > mx) mx = d.value;
    if (d.lastYear != null && d.lastYear > mx) mx = d.lastYear;
  }
  const step = niceStep(mx);
  const k = 96 / (3 * step);
  const cxAt = (i: number) => X0 + slot * i + slot / 2;
  const fut = data.findIndex((d) => d.future);
  const tops = data.map((d) => (d.future || d.value == null || d.value <= 0 ? B : B - d.value * k));
  const hasLast = data.some((d) => d.lastYear != null);
  const pts = data.map((d, i) => [cxAt(i), B - (d.lastYear ?? 0) * k] as const);
  const dpath = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  let bracket: ReactNode = null;
  let bracketLabel: { x: number; y: number; text: string } | null = null;
  if (peak) {
    const [a, b] = peak;
    const xa = cxAt(a) - bw / 2 - 2;
    const xb = cxAt(b) + bw / 2 + 2;
    let top = B;
    for (let q = a; q <= b; q++) top = Math.min(top, tops[q] ?? B, hasLast ? (pts[q]?.[1] ?? B) : B);
    const yb = Math.max(26.6, top - 8);
    bracket = <path d={`M${xa} ${yb + 4}V${yb}H${xb}V${yb + 4}`} className="fw-chart-bracket" vectorEffect="non-scaling-stroke" />;
    bracketLabel = { x: (xa + xb) / 2, y: yb - 5, text: peakLabel ?? 'Usual peak' };
  }
  const summary = ariaLabel ?? chartTrend(data, hi);
  const deltaText =
    delta == null
      ? null
      : delta > 0
        ? `Up ${delta.toLocaleString('en-CA')} from ${from}`
        : delta < 0
          ? `Down ${(-delta).toLocaleString('en-CA')} from ${from}`
          : `Same as ${from}`;
  const moveTo = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = data.length - 1;
    const to = e.key === 'ArrowRight' ? Math.min(last, stop + 1) : e.key === 'ArrowLeft' ? Math.max(0, stop - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (to == null) return;
    e.preventDefault();
    weekRefs.current[to]?.focus();
  };
  const td = tip != null ? data[tip] : undefined;
  const tipAt: CSSProperties | undefined =
    tip == null
      ? undefined
      : tip < n / 4
        ? { left: pctX(X0 + slot * tip) }
        : tip >= n - n / 4
          ? { right: pctX(W - X0 - slot * (tip + 1)) }
          : { left: pctX(cxAt(tip)), transform: 'translateX(-50%)' };
  return (
    <figure className={cx('fw-chart', className)}>
      <figcaption className="fw-chart-head">
        <span className="title-sm">{title ?? 'People posting sightings'}</span>
        <span className="caption fw-muted">{period ?? 'By week'}</span>
      </figcaption>
      {total != null && (
        <div className="fw-chart-total">
          <span className="stat-xl fw-num">{total}</span>
          {deltaText ? (
            <span className="body-sm fw-muted fw-chart-delta">
              {delta !== 0 && <Icon name={delta! > 0 ? 'trending-up' : 'trending-down'} size={18} />}
              {deltaText}
            </span>
          ) : (
            totalLabel && <span className="body-sm fw-muted">{totalLabel}</span>
          )}
        </div>
      )}
      {hasLast && (
        <div className="fw-chart-legend caption" aria-hidden="true">
          <span>
            <span className="fw-chart-key-bar" />
            {thisLabel ?? 'This year'}
          </span>
          <span>
            <span className="fw-chart-key-line" />
            {lastLabel ?? 'Last year'}
          </span>
        </div>
      )}
      <div
        className="fw-chart-plot"
        ref={plotRef}
        onPointerLeave={(e) => {
          if (e.pointerType === 'touch') return;
          setShown(plotRef.current?.contains(document.activeElement) ? stop : null);
        }}
      >
        <svg className="fw-chart-svg" viewBox={`0 0 ${W} ${PLOT_H}`} preserveAspectRatio="none" role="img" aria-label={summary}>
          {[72.5, 40.5, 8.5].map((y) => (
            <line key={y} x1={X0} x2={W} y1={y} y2={y} className="fw-chart-grid" vectorEffect="non-scaling-stroke" />
          ))}
          {fut >= 0 && <rect x={X0 + slot * fut} y={0} width={W - (X0 + slot * fut)} height={B} className="fw-chart-future" />}
          {tip != null && <rect x={X0 + slot * tip + 1} y={0} width={Math.max(0, slot - 2)} height={B} className="fw-chart-col" />}
          <line x1={X0} x2={W} y1={B + 0.5} y2={B + 0.5} className="fw-chart-base" vectorEffect="non-scaling-stroke" />
          {data.map((d, i) => {
            if (d.future || d.value == null || d.value <= 0) return null;
            const hh = d.value * k;
            const x0 = cxAt(i) - bw / 2;
            const x1 = cxAt(i) + bw / 2;
            const r = Math.min(4, hh / 2);
            const yt = B - hh;
            return (
              <path
                key={i}
                className={cx('fw-chart-bar', i === hi && 'is-hi', i === tip && 'is-active')}
                d={`M${x0} ${B}V${yt + r}Q${x0} ${yt} ${x0 + r} ${yt}H${x1 - r}Q${x1} ${yt} ${x1} ${yt + r}V${B}Z`}
              />
            );
          })}
          {hasLast && (
            <>
              <path d={dpath} className="fw-chart-halo" vectorEffect="non-scaling-stroke" />
              <path d={dpath} className="fw-chart-last" vectorEffect="non-scaling-stroke" />
            </>
          )}
          {bracket}
        </svg>
        <ChartLabels data={data} hi={hi} active={tip} slot={slot} x0={X0} step={step} bracket={bracketLabel} />
        {tip != null && hasLast && td?.lastYear != null && (
          <span className="fw-chart-dot" style={{ left: pctX(cxAt(tip)), top: pctY(pts[tip]![1]) }} aria-hidden="true" />
        )}
        <div
          className="fw-chart-weeks"
          role="toolbar"
          aria-label={props.stepsLabel ?? 'Week by week'}
          onKeyDown={moveTo}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setShown(null);
          }}
        >
          {data.map((d, i) => (
            <button
              key={i}
              ref={(el) => {
                weekRefs.current[i] = el;
              }}
              type="button"
              className="fw-chart-week"
              tabIndex={i === stop ? 0 : -1}
              aria-label={chartWeekText(d, unit)}
              style={{ left: pctX(X0 + slot * i), width: pctX(slot) }}
              onFocus={() => {
                setStop(i);
                setShown(i);
              }}
              onClick={() => setShown(i)}
              onPointerEnter={(e) => e.pointerType !== 'touch' && setShown(i)}
            />
          ))}
        </div>
        {td && (
          <div className="fw-chart-tip" style={tipAt} aria-hidden="true">
            <span className="caption fw-muted">{td.name ?? td.label}</span>
            {!td.future && td.value != null && (
              <span className="fw-chart-tip-row body-sm">
                <span className={cx('fw-chart-tip-key', tip === hi && 'is-hi')} />
                <span>
                  <strong className="fw-num">{td.value.toLocaleString('en-CA')}</strong> {td.value === 1 ? unit[0] : unit[1]}
                  {td.sightings != null && td.value > 0 && <span className="fw-muted"> · {sightingsWord(td.sightings)}</span>}
                </span>
              </span>
            )}
            {td.lastYear != null && (
              <span className="fw-chart-tip-row body-sm">
                <span className="fw-chart-tip-key is-last" />
                <span>
                  <strong className="fw-num">{td.lastYear.toLocaleString('en-CA')}</strong> {lowerFirst(lastLabel ?? 'Last year')}
                </span>
              </span>
            )}
          </div>
        )}
      </div>
      {lead && <p className="body fw-chart-lead">{lead}</p>}
      {children}
    </figure>
  );
}

/**
 * Axis text sits in HTML over the stretched SVG, so labels keep their size at any card width while bars, lines
 * and shaded ranges scale (build spec: Charts stretch with their card).
 */
function ChartLabels(props: {
  data: SightingsChartDatum[];
  hi: number;
  active: number | null;
  slot: number;
  x0: number;
  step: number;
  bracket: { x: number; y: number; text: string } | null;
}) {
  const { data, hi, active, slot, x0, step, bracket } = props;
  return (
    <div className="fw-chart-labels" aria-hidden="true">
      {[107.5, 75.5, 43.5, 11.5].map((y, i) => (
        <span key={y} className="fw-chart-ytick" style={{ top: pctY(y), width: pctX(16) }}>
          {tickText(i * step)}
        </span>
      ))}
      {data.map((d, i) => (
        <span key={i} className={cx('fw-chart-xtick', i === hi && 'is-hi', i === active && 'is-active')} style={{ left: pctX(x0 + slot * i + slot / 2), top: pctY(120) }}>
          {d.label}
        </span>
      ))}
      {bracket && (
        <span className="fw-chart-peaklabel" style={{ left: pctX(bracket.x), top: pctY(bracket.y) }}>
          {bracket.text}
        </span>
      )}
    </div>
  );
}

export interface UsualTimingProps {
  starting?: [string, string];
  peak?: [string, string];
  fading?: [string, string];
  today?: string;
  title?: string;
  period?: string;
  note?: ReactNode;
  className?: string;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function timingShort(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
function dayX(iso: string): number {
  const d = new Date(`${iso}T00:00:00Z`);
  return 108 + ((d.getTime() - Date.UTC(d.getUTCFullYear(), 5, 1)) / 864e5) * 1.99;
}

/** The usual Starting, Peak and Fading weeks on a June-to-mid-September track. */
export function UsualTiming({ starting, peak, fading, today, title, period, note, className }: UsualTimingProps) {
  const rows = (
    [
      ['starting', starting],
      ['peak', peak],
      ['fading', fading],
    ] as const
  ).filter((r): r is readonly ['starting' | 'peak' | 'fading', [string, string]] => !!r[1]);
  const H = today ? 152 : 136;
  const year = (rows[0]?.[1][0] ?? '2026-06-01').slice(0, 4);
  const summary = rows.map(([st, [a, b]]) => `${STATUS[st]}: usually ${timingShort(a)} to ${timingShort(b)}`).join('; ');
  return (
    <figure className={cx('fw-chart', className)}>
      <figcaption className="fw-chart-head">
        <span className="title-sm">{title ?? 'Usual timing'}</span>
        {period && <span className="caption fw-muted">{period}</span>}
      </figcaption>
      <svg className="fw-chart-svg" viewBox={`0 0 318 ${H}`} role="img" aria-label={summary}>
        {(
          [
            ['Jun', '06-01'],
            ['Jul', '07-01'],
            ['Aug', '08-01'],
            ['Sep', '09-01'],
          ] as const
        ).map(([m, md], i) => {
          const x = dayX(`${year}-${md}`);
          return (
            <g key={m}>
              <text x={x + 3} y={11} className="fw-chart-tick">
                {m}
              </text>
              {i > 0 && <line x1={x - 0.5} x2={x - 0.5} y1={14} y2={136} className="fw-chart-grid" />}
            </g>
          );
        })}
        {rows.map(([st, [from, to]], i) => {
          const y = 21.5 + 40 * i;
          const xa = Math.max(108, dayX(from));
          const xb = Math.min(318, dayX(to) + 1.99);
          return (
            <g key={st}>
              <svg x={-1} y={y} width={14} height={14} viewBox="0 0 14 14" className={`fw-timing-glyph fw-status-${st}`}>
                <GlyphParts status={st} />
              </svg>
              <text x={18} y={33 + 40 * i} className="fw-timing-word">
                {STATUS[st]}
              </text>
              <text x={18} y={50 + 40 * i} className="fw-chart-tick fw-timing-dates">
                {timingShort(from)} to {timingShort(to)}
              </text>
              <rect x={108} y={33 + 40 * i} width={210} height={10} rx={5} className="fw-timing-track" />
              <rect x={xa} y={33 + 40 * i} width={Math.max(4, xb - xa)} height={10} rx={5} className={`fw-timing-bar fw-timing-${st}`} />
            </g>
          );
        })}
        {today && (
          <>
            <line x1={dayX(today)} x2={dayX(today)} y1={16} y2={138} className="fw-timing-today" />
            <text x={dayX(today)} y={150} textAnchor="middle" className="fw-timing-today-label">
              Today
            </text>
          </>
        )}
      </svg>
      {note && <p className="body-sm fw-chart-lead">{note}</p>}
    </figure>
  );
}

export interface MapPinProps {
  status: BadgeStage;
  label?: string;
  image?: string;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}

export function MapPin({ status, label, image, selected, onClick, className }: MapPinProps) {
  const s = STATUS[status] ? status : 'not-yet';
  const inner = (
    <>
      <span className="fw-pin-ring">{image ? <img className="fw-pin-img" src={image} alt="" /> : <span className="fw-pin-dot" />}</span>
      {label && (
        <span className="fw-pin-label caption" aria-hidden="true">
          <StatusGlyph status={s} size={12} />
          {label}
        </span>
      )}
    </>
  );
  const cls = cx('fw-pin', `fw-pin-${s}`, selected && 'is-selected', className);
  const aria = label ? `${label}, ${STATUS[s]}` : STATUS[s];
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={aria} aria-pressed={selected} className={cls}>
      {inner}
    </button>
  ) : (
    <div aria-label={aria} className={cls}>
      {inner}
    </div>
  );
}
