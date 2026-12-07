/** A meadow's own pages: why this date, this week's sightings, what's flowering, and directions. */
import { Suspense, use, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Button, Icon, IconButton, Notice, StatusGlyph, UsualTiming, type IconName } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { NotFound } from '../../app/Placeholder.tsx';
import { BackButton, PageTitle, useTitle } from '../../components/page.tsx';
import { loadCore, loadPeakYears, loadSightings, resetData, sightingPhotoSrc, type CoreData } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { pastRange, peakLengths, PeakYears, thisYearPeak } from './PeakYears.tsx';
import { findView, homeArea, type MeadowView } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { FLOWERING_PEOPLE, LIVE_PEOPLE, STAGE_WORD, badgeStage, stageSpan, stageStart, stageWeeks, weekCounts } from '../../lib/bloom.ts';
import { addDays, isoInZone, now, partOfMonth, shortDate, updatedAgo, weekdayShort } from '../../lib/dates.ts';
import { count, cx, driveTime, people, sightings } from '../../lib/format.ts';
import { convertText, dist } from '../../lib/units.ts';
import type { BadgeStage, MeadowFlower, SightingRecord, Species } from '../../lib/types.ts';
import { Group } from '../settings/controls.tsx';
import '../settings/settings.css';
import './subpages.css';

function useMeadow(): { data: CoreData; v: MeadowView | null } {
  const { meadowId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  return { data, v: findView(data, settings, meadowId) };
}

function SubLayout({ title, sub, caption, back, children, className }: { title: string; sub: string; caption?: ReactNode; back: string; children: ReactNode; className?: string }) {
  const layout = useLayout();
  return (
    <div className={cx('page set-page sub-page', `is-${layout}`, className)}>
      <div className="set-wrap">
        <div className="set-intro">
          <BackButton fallback={back} />
          <PageTitle title={title} sub={sub} className={layout === 'phone' ? 'is-phone' : undefined} />
          {caption && <div className="sub-caption">{caption}</div>}
        </div>
        <div className="set-body set-columns">{children}</div>
      </div>
    </div>
  );
}

function Loading() {
  return <div className="page" aria-busy="true" />;
}

/* ---------- Why this date ---------- */

export function WhyPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Why />
    </Suspense>
  );
}

function weeksText(n: number): string {
  return n === 1 ? '1 week' : `${n} weeks`;
}

function Why() {
  const { data, v } = useMeadow();
  useTitle(v ? `Why this date · ${v.meadow.name}` : 'Why this date');
  if (!v) return <NotFound />;
  const asOf = data.status.asOf;
  const year = asOf.slice(0, 4);
  const s = v.status;
  const t = v.timing;
  const live = s.source === 'live';
  const peakFrom = stageStart(t, 'peak', year);
  // Each of the last five seasons' peak, once the backfill has written them.
  const past = use(loadPeakYears())?.meadows[v.meadow.id] ?? null;
  const span = (st: 'starting' | 'peak' | 'fading') => {
    const [a, b] = stageSpan(t, st, year);
    return [a, b ?? a] as [string, string];
  };
  const now = thisYearPeak(s, span('peak'), Number(year));
  const pastLine = past ? pastRange(past, s.stage === 'peak' || s.stage === 'fading' ? 'ended' : 'began') : null;
  const lengths = past ? peakLengths(past) : null;
  // A chart of mostly empty seasons says little: it needs three seasons with a peak, else the usual timing shows.
  const hasPast = (past?.filter((y) => y.from).length ?? 0) >= 3;
  const head: { title: string; label: string; date: string | null } =
    s.stage === 'peak'
      ? { title: `Peak until about ${shortDate(s.likelyUntil ?? peakFrom)}.`, label: 'Likely end of peak', date: s.likelyUntil }
      : s.stage === 'starting'
        ? { title: `Peak from about ${shortDate(peakFrom)}.`, label: 'Likely start of peak', date: peakFrom }
        : s.stage === 'not-yet'
          ? { title: `Starting from about ${shortDate(stageStart(t, 'starting', year))}.`, label: 'Likely first flowers', date: stageStart(t, 'starting', year) }
          : s.stage === 'fading'
            ? { title: `Last flowers until about ${shortDate(s.likelyUntil ?? asOf)}.`, label: 'Likely last flowers', date: s.likelyUntil }
            : { title: `Flowers again from about ${shortDate(stageStart(t, 'starting', Number(year) + 1))}.`, label: 'Likely first flowers next year', date: stageStart(t, 'starting', Number(year) + 1) };
  const range = s.stage === 'peak' && s.window ? `Could be any day from ${shortDate(s.window[0])} to ${shortDate(s.window[1])}.` : 'Give or take a week, depending on the weather.';
  const sure = live ? 2 : 1;
  const counts = weekCounts(v.weekly, asOf);
  const i = v.weekly?.weekStarts.indexOf(counts?.weekOf ?? '') ?? -1;
  const lastYear = i >= 0 ? (v.weekly!.peopleLastYear[i] ?? 0) : null;
  const reasons: { icon: IconName; title: string; text: string }[] = [];
  if (live && counts) {
    const word = lastYear == null ? null : counts.people > lastYear ? 'More people than last year' : counts.people < lastYear ? 'Fewer people than last year' : 'As many people as last year';
    reasons.push({
      icon: lastYear != null && counts.people < lastYear ? 'trending-down' : 'trending-up',
      title: word ?? `${people(counts.people)} posted this week`,
      text: `${people(counts.people)} posted this week${lastYear != null ? `, against ${lastYear} at this point last year` : ''}.`,
    });
  } else {
    reasons.push({
      icon: 'users',
      title: 'Not many people post here',
      text: `Fewer than ${LIVE_PEOPLE} people posted this week, so the stage comes from the usual timing.`,
    });
  }
  if (s.floweringTags != null) {
    reasons.push(
      s.floweringTags >= FLOWERING_PEOPLE
        ? { icon: 'tag', title: 'Flowering tags agree', text: `${s.floweringTags} people tagged flowers in the last 2 weeks, so the stage stays at ${STAGE_WORD[badgeStage(s.stage)]}.` }
        : { icon: 'tag', title: 'Too few flowering tags to move it', text: `${s.floweringTags} ${s.floweringTags === 1 ? 'person' : 'people'} tagged flowers in the last 2 weeks; it takes ${FLOWERING_PEOPLE} to move the stage.` },
    );
  }
  const stageForWeeks = s.stage === 'starting' || s.stage === 'peak' || s.stage === 'fading' ? s.stage : 'peak';
  if (lengths && stageForWeeks === 'peak') reasons.push({ icon: 'history', ...lengths });
  else reasons.push({ icon: 'history', title: `${STAGE_WORD[stageForWeeks]} usually lasts ${weeksText(stageWeeks(t, stageForWeeks, year))} here`, text: 'From sightings in 2016 to 2025.' });
  return (
    <SubLayout title={head.title} sub="How we got there." back={`/meadows/${v.meadow.id}`}>
      <section className="m-card why-card" aria-label={head.label}>
        <div className="why-card-head caption">
          <span className="label">{head.label}</span>
          <span className="muted">{updatedAgo(data.status.updated)}</span>
        </div>
        <p className="why-date">{head.date ? shortDate(head.date) : '–'}</p>
        <p className="body-sm muted">{range}</p>
        <div className="why-sure">
          <span className="why-meter" aria-hidden="true">
            {[0, 1, 2].map((k) => (
              <span key={k} className={cx(k < sure && 'is-on')} />
            ))}
          </span>
          <span>
            <span className="label">{live ? 'Fairly sure' : 'Less sure'}</span>
            <span className="caption muted">
              {live ? `This week’s sightings agree with the usual timing at ${v.meadow.name}, from 2016 to 2025.` : `From the usual timing at ${v.meadow.name}, 2016 to 2025. This week’s sightings are too few to check it.`}
              {pastLine && ` ${pastLine}`}
            </span>
          </span>
        </div>
      </section>
      {hasPast && <PeakYears years={past!} now={now} today={asOf} />}
      <Group title="What it’s based on" id="why-basis">
        <ul className="set-list why-list">
          {reasons.map((r) => (
            <li key={r.title} className="set-row">
              <span className="spot-icon" aria-hidden="true">
                <Icon name={r.icon} size={18} />
              </span>
              <span className="set-text">
                <span className="label">{r.title}</span>
                <span className="caption muted">{r.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Group>
      {!hasPast && (
        <section className="m-card" aria-label="Usual timing">
          <UsualTiming starting={span('starting')} peak={span('peak')} fading={span('fading')} today={asOf} title={`Usual timing at ${v.meadow.name}`} period="From 2016 to 2025" />
        </section>
      )}
      <div className="note-card">
        <Icon name="cloud-sun" size={20} />
        <div className="body-sm">
          <p className="label">Weather can still move it</p>
          <p className="muted">A hot, dry spell can end peak days early. Cool, wet weather can stretch it.</p>
        </div>
      </div>
      <Link to="/about/how-bloom-works" className="text-link body-sm why-more">
        How bloom status works <Icon name="arrow-right" size={16} />
      </Link>
    </SubLayout>
  );
}

/* ---------- This week's sightings ---------- */

export function SightingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Sightings />
    </Suspense>
  );
}

type Grade = 'all' | 'research' | 'needs_id';
const PAGE = 6;

function gradeOf(r: SightingRecord): { key: Grade | 'sample' | 'other'; label: string; icon: IconName } {
  if (r.grade === 'research') return { key: 'research', label: 'Research grade', icon: 'badge-check' };
  if (r.grade === 'needs_id') return { key: 'needs_id', label: 'Needs ID', icon: 'circle-help' };
  if (r.grade === 'sample') return { key: 'sample', label: 'Sample from the designs', icon: 'info' };
  return { key: 'other', label: r.grade, icon: 'info' };
}

/** "Today, 8:42 am", "Yesterday, 6:15 pm", "Thu, 4:47 pm" in Pacific time. */
function when(iso: string): string {
  const d = new Date(iso);
  const day = isoInZone(d);
  const today = isoInZone(now());
  const time = d.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' }).replace(/\./g, '').toLowerCase();
  const label = day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : weekdayShort(day);
  return `${label}, ${time}`;
}

function Sightings() {
  const { data, v } = useMeadow();
  useTitle(v ? `This week’s sightings · ${v.meadow.name}` : 'Sightings');
  if (!v) return <NotFound />;
  return (
    <Suspense fallback={<Loading />}>
      <SightingsList data={data} v={v} />
    </Suspense>
  );
}

function SightingsList({ data, v }: { data: CoreData; v: MeadowView }) {
  const file = use(loadSightings(v.meadow.id));
  const [grade, setGrade] = useState<Grade>('all');
  const [shown, setShown] = useState(PAGE);
  const records = useMemo(() => [...(file?.records ?? [])].sort((a, b) => b.observedAt.localeCompare(a.observedAt)), [file]);
  const filtered = records.filter((r) => grade === 'all' || gradeOf(r).key === grade);
  // The week's count: live status has it; otherwise the weekly counts (the file keeps only the newest 120 records).
  const total = v.status.sightings ?? weekCounts(v.weekly, data.status.asOf)?.sightings ?? records.length;
  const sample = records.some((r) => r.grade === 'sample');
  const byFlower = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of data.flowers?.meadows[v.meadow.id]?.species ?? []) if (f.sightingsThisWeek) m.set(f.id, f.sightingsThisWeek);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [data, v]);
  const species = new Map(data.species.species.map((s) => [s.id, s]));
  const iNatUrl = `https://www.inaturalist.org/observations?lat=${v.meadow.point.lat}&lng=${v.meadow.point.lon}&radius=${v.meadow.radiusKm}&iconic_taxa=Plantae&d1=${addDays(data.status.asOf, -6)}`;
  return (
    <SubLayout
      title={`${count(total)} ${total === 1 ? 'sighting' : 'sightings'} this week.`}
      sub={`${v.meadow.name}.`}
      back={`/meadows/${v.meadow.id}`}
      caption={
        <div className="sub-source">
          <Icon name="cloud" size={20} />
          <span className="caption">
            <span className="label">From iNaturalist</span>
            <span className="muted">{updatedAgo(data.status.updated)} · checks once a night</span>
          </span>
          <IconButton
            icon="refresh-cw"
            label="Check again"
            variant="surface"
            size="sm"
            onClick={() => {
              resetData();
              window.location.reload();
            }}
          />
        </div>
      }
    >
      <section aria-labelledby="sg-list">
        <div className="chip-row sg-filters" role="group" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['research', 'Research grade'],
              ['needs_id', 'Needs ID'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" className="fw-chip label" aria-pressed={grade === k} onClick={() => (setGrade(k), setShown(PAGE))}>
              {label}
            </button>
          ))}
        </div>
        <div className="section-head sg-head">
          <h2 className="title-sm" id="sg-list">
            Newest first
          </h2>
          <span className="caption muted">{filtered.length}</span>
        </div>
        {sample && <p className="caption muted sg-sample">These are the designs’ sample photos until the nightly job writes this week’s records.</p>}
        {file != null && !sample && records.length < total && (
          <p className="caption muted sg-sample">The newest {count(records.length)} of the week’s {count(total)}, as the nightly job keeps them.</p>
        )}
        {file == null ? (
          <p className="body-sm muted">This week’s records aren’t written yet: the nightly job adds them.</p>
        ) : filtered.length === 0 ? (
          <p className="body-sm muted">No {grade === 'all' ? 'sightings' : grade === 'research' ? 'research-grade sightings' : 'sightings that need an ID'} this week.</p>
        ) : (
          <ul className="row-list sg-list">
            {filtered.slice(0, shown).map((r, i) => (
              <SightingRow key={`${r.url}-${i}`} r={r} species={species} />
            ))}
          </ul>
        )}
        {filtered.length > shown && (
          <Button variant="outline" block className="sg-more" onClick={() => setShown(shown + 20)}>
            Show {Math.min(20, filtered.length - shown)} more
          </Button>
        )}
      </section>
      {byFlower.length > 0 && (
        <section aria-labelledby="sg-by">
          <div className="section-head sg-head">
            <h2 className="title-sm" id="sg-by">
              By flower
            </h2>
            <span className="caption muted">Sightings this week</span>
          </div>
          <ul className="set-list sg-by">
            {byFlower.map(([id, n]) => (
              <li key={id} className="set-row">
                <span className="set-text body-sm">{species.get(id)?.common ?? id}</span>
                <span className="sg-bar" aria-hidden="true">
                  <span style={{ width: `${(n / byFlower[0]![1]) * 100}%` }} />
                </span>
                <span className="label sg-count">{n}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="note-card">
        <Icon name="database" size={20} />
        <div className="body-sm">
          <p className="label">Fast, and kind to iNaturalist</p>
          <p className="muted">We check for new sightings once a night and keep a copy, so pages open quickly and we stay well within iNaturalist’s request limits.</p>
        </div>
      </div>
      <p className="caption muted">Plant sightings at this meadow from the last 7 days. Casual records are left out. Each photo belongs to its observer and keeps their licence.</p>
      <a className="text-link body-sm" href={iNatUrl} target="_blank" rel="noreferrer">
        Open these on iNaturalist <Icon name="external-link" size={16} />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </SubLayout>
  );
}

function SightingRow({ r, species }: { r: SightingRecord; species: Map<string, Species> }) {
  const g = gradeOf(r);
  const name = r.species ? (species.get(r.species)?.common ?? r.species) : 'Sample photo';
  const src = r.photo ? sightingPhotoSrc(r.photo.url) : null;
  return (
    <li>
      <a href={r.url} target="_blank" rel="noreferrer" className="sg-row">
        {src ? <img className="sg-thumb" src={src} alt="" loading="lazy" /> : <span className="sg-thumb thumb-ph" aria-hidden="true" />}
        <span className="set-text">
          <span className="body sg-name">{name}</span>
          <span className="caption muted">
            {r.observer.startsWith('@') || /\s/.test(r.observer) ? r.observer : `@${r.observer}`} · {when(r.observedAt)}
          </span>
          <span className="caption sg-grade">
            <Icon name={g.icon} size={14} />
            {g.label}
          </span>
        </span>
        <Icon name="external-link" size={18} className="muted" />
        <span className="sr-only">, opens on {/inaturalist/.test(r.url) ? 'iNaturalist' : 'the photo’s source'}</span>
      </a>
    </li>
  );
}

/* ---------- What's flowering ---------- */

export function FlowersAllPage() {
  return (
    <Suspense fallback={<Loading />}>
      <FlowersAll />
    </Suspense>
  );
}

const COLOURS = ['purple', 'pink', 'red', 'orange', 'yellow', 'white', 'blue', 'green'];

function FlowersAll() {
  const { data, v } = useMeadow();
  const [colour, setColour] = useState('all');
  useTitle(v ? `What’s flowering · ${v.meadow.name}` : 'What’s flowering');
  if (!v) return <NotFound />;
  const entry = data.flowers?.meadows[v.meadow.id];
  const species = new Map(data.species.species.map((s) => [s.id, s]));
  const items = (entry?.species ?? []).filter((f) => species.has(f.id));
  const present = COLOURS.filter((c) => items.some((f) => species.get(f.id)!.colour === c));
  const shown = items.filter((f) => colour === 'all' || species.get(f.id)!.colour === colour);
  const groups: { stage: BadgeStage; items: MeadowFlower[] }[] = (['peak', 'starting', 'fading', 'not-yet'] as const)
    .map((stage) => ({ stage, items: shown.filter((f) => f.stage === stage).sort((a, b) => b.sightingsThisWeek - a.sightingsThisWeek) }))
    .filter((g) => g.items.length > 0);
  // The week's sightings from the weekly counts, the number the sightings page shows too.
  const week = weekCounts(v.weekly, data.status.asOf)?.sightings ?? entry?.sightingsThisWeek ?? 0;
  const caption = entry ? `${entry.speciesThisSeason} species this season · ${sightings(week)} this week` : 'No flowers recorded here yet this season.';
  return (
    <SubLayout
      title="What’s flowering"
      sub={`at ${v.meadow.name}`}
      back={`/meadows/${v.meadow.id}`}
      className="flowers-all"
      caption={
        <>
          <p className="caption muted">{caption}</p>
          {present.length > 1 && (
            <div className="chip-row fa-colours" role="group" aria-label="Flower colour">
              {['all', ...present].map((c) => (
                <button key={c} type="button" className="fw-chip label" aria-pressed={colour === c} onClick={() => setColour(c)}>
                  {c === 'all' ? 'All' : c[0]!.toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
          )}
        </>
      }
    >
      {groups.map((g) => (
        <section key={g.stage} aria-labelledby={`fa-${g.stage}`}>
          <h2 className="fa-head label" id={`fa-${g.stage}`}>
            <span className={`tone-${g.stage}`}>
              <StatusGlyph status={g.stage} size={12} />
            </span>
            {STAGE_WORD[g.stage]}
            <span className="muted">{g.items.length}</span>
          </h2>
          <ul className="row-list">
            {g.items.map((f) => {
              const s = species.get(f.id)!;
              const meta = f.sightingsThisWeek
                ? `${f.sightingsThisWeek} this week`
                : f.usually
                  ? `Expected ${f.usually}`
                  : f.stage === 'not-yet'
                    ? `Usually ${s.flowers.toLowerCase()}`
                    : `Last seen ${shortDate(f.lastSeen)}`;
              return (
                <li key={f.id}>
                  <Link to={`/flowers/${s.id}`} className="result-row fa-row">
                    <PhotoImg className="result-thumb" file={s.photo.file} size="thumb" alt="" loading="lazy" />
                    <span className="set-text">
                      <span className="body">{s.common}</span>
                      <span className="caption muted">
                        <i>{s.latin.split(' ')[0]}</i> · {meta}
                      </span>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="caption muted">From iNaturalist sightings at this meadow.</p>
    </SubLayout>
  );
}

/* ---------- Directions ---------- */

export function DirectionsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Directions />
    </Suspense>
  );
}

/** A link that opens the person's maps app with the drive from the home area to the trailhead. */
function mapsUrl(from: { lat: number; lon: number }, to: { lat: number; lon: number }): string {
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;
  if (apple) return `https://maps.apple.com/?saddr=${from.lat},${from.lon}&daddr=${to.lat},${to.lon}&dirflg=d`;
  return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=driving`;
}

function Directions() {
  const { data, v } = useMeadow();
  const settings = useSettings();
  useTitle(v ? `Directions · ${v.meadow.name}` : 'Directions');
  if (!v) return <NotFound />;
  const area = homeArea(data, settings);
  const th = v.meadow.trailhead;
  const facts = v.facts;
  const notices = v.conditions?.notices ?? [];
  const closed = v.conditions?.access === 'closed-for-winter';
  const know: { icon: IconName; title: string; text: string }[] = [
    ...(closed ? [{ icon: 'snowflake' as IconName, title: 'Closed for winter', text: `The road or park is shut until the snow clears. ${partOfMonth(stageStart(v.timing, 'starting', Number(data.status.asOf.slice(0, 4)) + 1))} is usual for flowers.` }] : []),
    ...(facts?.lastStretch ? [{ icon: 'car' as IconName, title: facts.lastStretch.label, text: convertText(facts.lastStretch.value) }] : []),
    ...(facts?.rows.filter((r) => r.label === 'Access').map((r) => ({ icon: 'route' as IconName, title: 'Access', text: convertText(r.value) })) ?? []),
    { icon: 'trees', title: `Managed by ${v.meadow.managedBy}`, text: 'Check their page for closures and passes before you go.' },
  ];
  return (
    <SubLayout title="Directions to" sub={v.meadow.name} back={`/meadows/${v.meadow.id}`} className="directions">
      <section className="m-card dir-card" aria-label="The drive">
        <div className="dir-stats">
          <div>
            <p className="caption muted">Drive</p>
            <p className="dir-big">{v.driveMinutes != null ? driveTime(v.driveMinutes) : '–'}</p>
          </div>
          <div>
            <p className="caption muted">Distance</p>
            <p className="dir-big">{v.driveKm != null ? dist(v.driveKm) : '–'}</p>
          </div>
        </div>
        <p className="caption muted">
          From {area.routedFrom} to {th.name}
          {v.ferry ? ', with the ferry crossing but not the wait' : ''}.
        </p>
        <a className="fw-btn fw-btn-primary fw-btn-lg fw-btn-block label dir-open" href={mapsUrl(area, th)} target="_blank" rel="noreferrer">
          <Icon name="navigation" size={20} />
          <span>Open in Maps</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </section>
      <Group title="Know before you go" id="dir-know">
        <ul className="set-list">
          {know.map((k) => (
            <li key={k.title} className="set-row">
              <Icon name={k.icon} size={20} className="set-icon" />
              <span className="set-text">
                <span className="body-sm">{k.title}</span>
                <span className="caption muted">{k.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Group>
      {notices.map((n) => (
        <Notice key={n.title} title={n.title}>
          {n.text}
        </Notice>
      ))}
      {facts?.tips.map((t) => (
        <Notice key={t.title} title={t.title} icon="paw-print">
          {t.text}
        </Notice>
      ))}
      <p className="caption muted">Drive times © OpenStreetMap contributors, routed with OSRM. Traffic, roadwork and ferry waits aren’t included.</p>
    </SubLayout>
  );
}
