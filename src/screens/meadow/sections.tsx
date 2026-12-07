/** The meadow page's sections, shared by every size. */
import { convertText } from '../../lib/units.ts';
import { Suspense, use, useMemo } from 'react';
import { Link } from 'react-router';
import { BloomMeter, chartTrend, Icon, Notice, SightingsChart, StatusBadge, UsualTiming, type IconName } from '../../ds/components.tsx';
import type { CoreData } from '../../lib/data.ts';
import { shownPhotos, sightingPhotoSrc, sightingsIfLoaded } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import type { MeadowView } from '../../lib/derive.ts';
import { badgeStage, stageDateLine, stageSpan, LIVE_PEOPLE } from '../../lib/bloom.ts';
import { addDays, mondayOf, monthDay, partOfMonth, shortDate, toUTC } from '../../lib/dates.ts';
import { count, cx, driveTime, people } from '../../lib/format.ts';
import type { ConditionsNotice, MeadowFlower, Species } from '../../lib/types.ts';

/** "Bloom stage": the date line worded for the stage, then the four-step track. */
export function StageCard({ v, asOf, heading: H = 'h2', why = true }: { v: MeadowView; asOf: string; heading?: 'h2' | 'h3'; why?: boolean }) {
  const year = asOf.slice(0, 4);
  const line = stageDateLine(v.timing, v.status, year);
  const stage = badgeStage(v.status.stage);
  return (
    <section className="m-card stage-card" aria-labelledby={`stage-${v.meadow.id}`}>
      <div className="m-card-head">
        <H className="title-sm" id={`stage-${v.meadow.id}`}>
          Bloom stage
        </H>
        <span className="caption muted">{line.note}</span>
      </div>
      <p className="caption muted stage-card-label">{line.label}</p>
      <div className="stage-card-date">
        <span className="stat-xl fw-num">{line.date ? shortDate(line.date) : '–'}</span>
        {why && (
          <Link to={`/meadows/${v.meadow.id}/why`} className="text-link body-sm">
            Why this date <Icon name="chevron-right" size={18} />
          </Link>
        )}
      </div>
      <BloomMeter stage={stage} />
    </section>
  );
}

/** Closed for winter: next season's usual timing leads the page (build spec: States, Closed for winter). */
export function NextSeasonCard({ v, asOf }: { v: MeadowView; asOf: string }) {
  const month = Number(asOf.slice(5, 7));
  const year = Number(asOf.slice(0, 4)) + (month >= 8 ? 1 : 0);
  const span = (st: 'starting' | 'peak' | 'fading') => {
    const [a, b] = stageSpan(v.timing, st, year);
    return [a, b ?? a] as [string, string];
  };
  const closure = v.conditions?.notices.find((n) => n.kind === 'closure');
  return (
    <section className="m-card next-season" aria-labelledby={`ns-${v.meadow.id}`}>
      <div className="m-card-head">
        <h2 className="title-sm" id={`ns-${v.meadow.id}`}>
          Next season
        </h2>
        <span className="caption muted">From 2016 to 2025</span>
      </div>
      <p className="caption muted stage-card-label">Usually at peak</p>
      <p className="stat-xl next-season-when">{partOfMonth(stageSpan(v.timing, 'peak', year)[0]).replace(/^./, (c) => c.toUpperCase())}</p>
      <UsualTiming starting={span('starting')} peak={span('peak')} fading={span('fading')} note={closure?.text} />
    </section>
  );
}

/** Eight weeks: five before this one, this week, and two ahead. Month names only where the month changes. */
export function chartWeeks(v: MeadowView, asOf: string) {
  const w = v.weekly!;
  const at = w.weekStarts.indexOf(mondayOf(asOf));
  const from = Math.max(0, at - 5);
  const to = Math.min(w.weekStarts.length - 1, at + 2);
  const year = asOf.slice(0, 4);
  const [peakFrom, peakTo] = stageSpan(v.timing, 'peak', year);
  const data = [];
  let peak: [number, number] | undefined;
  let lastMonth = -1;
  for (let i = from; i <= to; i++) {
    const day = w.weekStarts[i]!;
    const d = toUTC(day);
    const label = d.getUTCMonth() !== lastMonth ? shortDate(day) : String(d.getUTCDate());
    lastMonth = d.getUTCMonth();
    const future = i > at;
    data.push({
      label,
      name: i === at ? `This week, ${monthDay(day)}` : `Week of ${monthDay(day)}`,
      value: future ? undefined : (w.people[i] ?? 0),
      sightings: future ? undefined : (w.sightings[i] ?? 0),
      lastYear: w.peopleLastYear[i] ?? 0,
      future,
    });
    const weekEnd = addDays(day, 6);
    if (peakTo && weekEnd >= peakFrom && day <= peakTo) {
      const k = data.length - 1;
      peak = peak ? [peak[0], k] : [k, k];
    }
  }
  const highlight = at - from;
  const usual = peakFrom && peakTo ? ` Usual peak: ${monthDay(peakFrom)} to ${monthDay(peakTo)}.` : '';
  return { data, peak, highlight, summary: chartTrend(data, highlight) + usual };
}

/** Live meadows chart people per week; the rest show their usual timing. */
export function PeopleOrTiming({ v, asOf }: { v: MeadowView; asOf: string }) {
  const s = v.status;
  const hasChart = v.meadow.coverage !== 'usual-timing' && !!v.weekly && v.weekly.weekStarts.includes(mondayOf(asOf));
  if (!hasChart) {
    const year = asOf.slice(0, 4);
    const span = (st: 'starting' | 'peak' | 'fading') => {
      const [a, b] = stageSpan(v.timing, st, year);
      return [a, b ?? a] as [string, string];
    };
    return (
      <section className="m-card" aria-label="Usual timing">
        <UsualTiming
          starting={span('starting')}
          peak={span('peak')}
          fading={span('fading')}
          today={asOf}
          period="From 2016 to 2025"
          note={
            v.meadow.coverage === 'usual-timing'
              ? 'Not many people post sightings here, so this is the usual timing.'
              : 'This week’s counts aren’t in yet, so this is the usual timing.'
          }
        />
      </section>
    );
  }
  const { data, peak, highlight, summary } = chartWeeks(v, asOf);
  const p = s.people ?? 0;
  const lead =
    p >= LIVE_PEOPLE ? `${people(p)} posted ${count(s.sightings ?? 0)} sightings this week.` : `Only ${people(p)} posted this week, so the stage is the usual timing.`;
  return (
    <section className="m-card" aria-label="People posting sightings">
      <SightingsChart
        data={data}
        highlight={highlight}
        total={p}
        delta={s.peopleLastWeek != null ? p - s.peopleLastWeek : undefined}
        {...(peak ? { peak } : {})}
        ariaLabel={summary}
        lead={lead}
      >
        <Link to={`/meadows/${v.meadow.id}/sightings`} className="text-link caption m-chart-source">
          From iNaturalist observers at this meadow <Icon name="chevron-right" size={16} />
        </Link>
      </SightingsChart>
    </section>
  );
}

const FACT_ICONS: Record<string, IconName> = {
  mountain: 'mountain',
  footprints: 'footprints',
  car: 'car',
  'trending-up': 'trending-up',
  'cable-car': 'cable-car',
  bus: 'bus',
  route: 'route',
  clock: 'clock',
  'map-pin': 'map-pin',
};

/** The meadow's facts card (elevation, trails, access), with no heading: the designs' facts where a meadow has them, else the drive and the trailhead. */
export function GettingThere({ v, areaName }: { v: MeadowView; areaName: string }) {
  const rows: { icon: IconName; label: string; value: string; to?: string }[] = v.facts?.rows.length
    ? v.facts.rows.map((r) => {
        const row: { icon: IconName; label: string; value: string; to?: string } = { icon: FACT_ICONS[r.icon] ?? 'map-pin', label: r.label, value: convertText(r.value) };
        if (r.to === 'trails') row.to = `/meadows/${v.meadow.id}/trails`;
        return row;
      })
    : [
        ...(v.driveMinutes != null ? [{ icon: 'clock' as IconName, label: `Drive from ${areaName}`, value: driveTime(v.driveMinutes) }] : []),
        { icon: 'map-pin' as IconName, label: 'Trailhead', value: v.meadow.trailhead.name },
        { icon: 'trees' as IconName, label: 'Managed by', value: v.meadow.managedBy },
      ];
  return (
    <section className="getting-there" aria-label={`${v.meadow.name} facts`}>
      <ul className="m-card fact-list">
        {rows.map((r) => {
          const inner = (
            <>
              <Icon name={r.icon} size={20} className="muted" />
              <span className="fact-label body-sm muted">{r.label}</span>
              <span className="fact-value body-sm">{r.value}</span>
              {r.to && <Icon name="chevron-right" size={18} className="muted" />}
            </>
          );
          return <li key={r.label}>{r.to ? <Link to={r.to}>{inner}</Link> : <div>{inner}</div>}</li>;
        })}
      </ul>
    </section>
  );
}

/** "What's flowering": species tiles with their stage and sightings this week. */
/** "What's flowering" while sightings come in, "What usually flowers now" on usual timing, "What flowers here" out of bloom. */
export function floweringHeading(v: MeadowView): string {
  if (v.status.stage === 'not-yet' || v.status.stage === 'over' || v.conditions?.access === 'closed-for-winter') return 'What flowers here';
  return v.status.source === 'live' ? 'What’s flowering' : 'What usually flowers now';
}

export function Flowering({ v, data, carousel }: { v: MeadowView; data: CoreData; carousel?: boolean }) {
  const entry = data.flowers?.meadows[v.meadow.id];
  const species = useMemo(() => new Map(data.species.species.map((s) => [s.id, s])), [data.species.species]);
  if (!entry || entry.species.length === 0) return null;
  const heading = floweringHeading(v);
  const items = entry.species.filter((f) => species.has(f.id)).slice(0, 4);
  return (
    <section className="flowering" aria-labelledby={`fl-${v.meadow.id}`}>
      <div className="m-section-head">
        <h2 className="title-sm" id={`fl-${v.meadow.id}`}>
          {heading}
        </h2>
        {entry.speciesThisSeason > items.length && (
          <Link to={`/meadows/${v.meadow.id}/flowers`} className="text-link body-sm">
            All {entry.speciesThisSeason} <Icon name="arrow-right" size={16} />
          </Link>
        )}
      </div>
      <ul className={cx('flower-tiles', carousel && 'is-carousel')}>
        {items.map((f) => (
          <FlowerTile key={f.id} f={f} s={species.get(f.id)!} />
        ))}
      </ul>
    </section>
  );
}

function FlowerTile({ f, s }: { f: MeadowFlower; s: Species }) {
  const meta = f.usually
    ? `${f.lastYear ?? 0} in ${'2025'}`
    : f.sightingsThisWeek
      ? `${count(f.sightingsThisWeek)} ${f.sightingsThisWeek === 1 ? 'sighting' : 'sightings'}`
      : `Last seen ${shortDate(f.lastSeen)}`;
  return (
    <li className="flower-tile">
      <PhotoImg file={s.photo.file} size="tile" alt={s.photo.alt} loading="lazy" />
      <span className="flower-tile-scrim" aria-hidden="true" />
      {f.usually ? (
        <span className="fw-status fw-status-not-yet label flower-tile-badge">
          <span className="fw-status-text">{f.usually}</span>
        </span>
      ) : (
        <StatusBadge status={f.stage} className="flower-tile-badge" />
      )}
      <span className="flower-tile-body">
        <Link to={`/flowers/${s.id}`} className="flower-tile-name title-sm">
          {s.common}
        </Link>
        <span className="caption flower-tile-meta">{meta}</span>
      </span>
    </li>
  );
}

/** A notice from conditions.json: closures show as alerts, and one with a source links to the whole notice there. */
export function ConditionsNoticeView({ n, after, className }: { n: ConditionsNotice; after?: string; className?: string }) {
  return (
    <Notice title={n.title} icon="triangle-alert" urgent={n.urgent ?? n.kind === 'closure'} className={className}>
      {n.text}
      {after}
      {n.url && (
        <>
          {' '}
          <a href={n.url} className="text-link notice-source" target="_blank" rel="noopener noreferrer">
            More from {n.source ?? 'the park'}
            <Icon name="external-link" size={14} />
          </a>
        </>
      )}
    </Notice>
  );
}

/** Notices in force (fire bans, closures) first, then the meadow's standing advice. */
export function MeadowNotices({ v }: { v: MeadowView }) {
  const notices = v.conditions?.notices ?? [];
  const tips = v.facts?.tips ?? [];
  if (!notices.length && !tips.length) return null;
  return (
    <div className="m-notices">
      {notices.map((n) => (
        <ConditionsNoticeView key={n.title} n={n} />
      ))}
      {tips.map((t) => (
        <Notice key={t.title} title={t.title} icon={'triangle-alert' as IconName}>
          {t.text}
        </Notice>
      ))}
    </div>
  );
}

/** "Recent photos": the newest three Creative Commons photos from this week's records. */
export function RecentPhotos({ v }: { v: MeadowView }) {
  return (
    <Suspense fallback={null}>
      <RecentPhotosInner id={v.meadow.id} name={v.meadow.name} />
    </Suspense>
  );
}

function RecentPhotosInner({ id, name }: { id: string; name: string }) {
  const file = use(sightingsIfLoaded(id));
  const photos = shownPhotos(file?.records ?? []).slice(0, 3);
  if (!photos.length) return null;
  const sample = photos.some((r) => r.grade === 'sample');
  return (
    <section className="recent-photos" aria-labelledby={`rp-${id}`}>
      <div className="m-section-head">
        <h2 className="title-sm" id={`rp-${id}`}>
          Recent photos
        </h2>
        <span className="caption muted">{sample ? 'Sample photos from the designs' : 'From iNaturalist observers'}</span>
      </div>
      <ul className="photo-strip">
        {photos.map((r, i) => {
          const url = sightingPhotoSrc(r.photo!.url)!;
          return (
            <li key={i}>
              <Link to={`/meadows/${id}/photos/${i + 1}`} aria-label={`Photo ${i + 1} of ${photos.length} at ${name}, by ${r.photo!.credit}`}>
                <img src={url} alt="" loading="lazy" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Reminder({ v }: { v: MeadowView }) {
  return (
    <p className="m-reminder body-sm muted">
      <Icon name="leaf" size={18} />
      {v.facts?.reminder ?? 'Stay on the trail to keep the meadow blooming.'}
    </p>
  );
}
