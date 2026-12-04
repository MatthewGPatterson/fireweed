/**
 * A flower: how to spot it, when it blooms at the meadow where it's most seen now, its peak at each meadow where it
 * grows (by elevation), and where it's flowering this week.
 */
import { Suspense, use, useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { Icon, StatusBadge, StatusGlyph, type IconName } from '../../ds/components.tsx';
import { NotFound } from '../../app/Placeholder.tsx';
import { useTitle } from '../../components/page.tsx';
import { loadCore, photoUrl, type CoreData } from '../../lib/data.ts';
import { findView, type MeadowView } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { STAGE_WORD, stageSpan } from '../../lib/bloom.ts';
import { addDays, dayOfMonth, monthName, shortDate } from '../../lib/dates.ts';
import { count, cx } from '../../lib/format.ts';
import { height } from '../../lib/units.ts';
import type { BadgeStage, MeadowFlower, Species } from '../../lib/types.ts';
import { DetailPage } from '../detail/DetailPage.tsx';
import './flower.css';

export function FlowerPage() {
  return (
    <Suspense fallback={<div className="m-loading" aria-busy="true" />}>
      <Flower />
    </Suspense>
  );
}

interface Where {
  v: MeadowView;
  f: MeadowFlower;
}

/** Meadows where the flower was seen this season, most sightings this week first. */
function whereItGrows(data: CoreData, settings: ReturnType<typeof useSettings>, speciesId: string): Where[] {
  const out: Where[] = [];
  for (const [meadowId, entry] of Object.entries(data.flowers?.meadows ?? {})) {
    const f = entry.species.find((x) => x.id === speciesId);
    const v = f && findView(data, settings, meadowId);
    if (f && v) out.push({ v, f });
  }
  const rank = (s: BadgeStage) => ({ peak: 0, starting: 1, fading: 2, 'not-yet': 3 })[s];
  return out.sort((a, b) => b.f.sightingsThisWeek - a.f.sightingsThisWeek || rank(a.f.stage) - rank(b.f.stage));
}

/** "About 1,900 m" and "1,850 to 2,152 m" in the meadow facts, as one number to the nearest 10 m. */
export function elevationOf(v: MeadowView): number | null {
  const row = v.facts?.rows.find((r) => r.label === 'Elevation');
  const nums = (row?.value.match(/\d{1,3}(?:,\d{3})+|\d+/g) ?? []).map((n) => Number(n.replace(/,/g, '')));
  if (!nums.length) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length / 10) * 10;
}

function Flower() {
  const { speciesId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  const species = data.species.species.find((s) => s.id === speciesId);
  const where = useMemo(() => (species ? whereItGrows(data, settings, species.id) : []), [data, settings, species]);
  useTitle(species?.common ?? 'Flower');
  if (!species) return <NotFound />;
  const top = where.find((w) => w.f.sightingsThisWeek > 0) ?? where[0];
  const asOf = data.status.asOf;
  return (
    <DetailPage
      label={species.common}
      backTo="/search?type=flowers"
      photo={{ src: photoUrl(species.photo.file), alt: species.photo.alt }}
      badge={top ? <StatusBadge status={top.f.stage}>{`${STAGE_WORD[top.f.stage]} at ${top.v.meadow.name}`}</StatusBadge> : undefined}
      overline={<i>{species.latin}</i>}
      title={species.common}
      sub={`${species.family} · Flowers ${species.flowers}`}
      className="flower-page"
    >
      <Spotting species={species} />
      {top && <WhenItBlooms top={top} where={where} asOf={asOf} />}
      {where.length > 0 && <FloweringNow where={where} />}
      <Credit species={species} />
      <p className="m-reminder body-sm muted">
        <Icon name="leaf" size={18} />
        Don’t pick. Meadows take years to recover.
      </p>
    </DetailPage>
  );
}

const SPOT_ICONS: IconName[] = ['flower-2', 'move-vertical', 'droplet'];

function Spotting({ species }: { species: Species }) {
  return (
    <section aria-labelledby="fl-spot">
      <h2 className="title-sm m-section-title" id="fl-spot">
        How to spot it
      </h2>
      <ul className="m-card spot-list">
        {species.spotting.map((line, i) => (
          <li key={line} className="body-sm">
            <span className="spot-icon" aria-hidden="true">
              <Icon name={SPOT_ICONS[i] ?? 'leaf'} size={18} />
            </span>
            {line}
          </li>
        ))}
      </ul>
      {species.note && (
        <div className="note-card spot-note">
          <Icon name="info" size={20} />
          <div className="body-sm">
            <p className="label">{species.note.title}</p>
            <p className="muted">{species.note.text}</p>
          </div>
        </div>
      )}
    </section>
  );
}

/** Day of the season from June 1 to September 30, as a share of the track. */
const SEASON_START = '06-01';
const SEASON_DAYS = 122;
function pos(iso: string): number {
  const start = `${iso.slice(0, 4)}-${SEASON_START}`;
  const d = (Date.parse(iso) - Date.parse(start)) / 86400000;
  return Math.min(100, Math.max(0, (d / SEASON_DAYS) * 100));
}

function span(a: string, b: string | null): string {
  if (!b) return `from ${shortDate(a)}`;
  return monthName(a) === monthName(b) ? `${shortDate(a)} to ${dayOfMonth(b)}` : `${shortDate(a)} to ${shortDate(b)}`;
}

function WhenItBlooms({ top, where, asOf }: { top: Where; where: Where[]; asOf: string }) {
  const year = asOf.slice(0, 4);
  const t = top.v.timing;
  const stages = (['starting', 'peak', 'fading'] as const).map((s) => {
    const [a, b] = stageSpan(t, s, year);
    return { s, a, b: b ? addDays(b, -1) : null };
  });
  const today = pos(asOf);
  const status = top.v.status;
  const lead =
    top.f.stage === 'peak'
      ? `At peak now${status.likelyUntil ? `, likely until ${shortDate(status.likelyUntil)}` : ''}`
      : top.f.stage === 'starting'
        ? `Starting now, peak from about ${shortDate(stageSpan(t, 'peak', year)[0])}`
        : top.f.stage === 'fading'
          ? `Fading now${status.likelyUntil ? `, last flowers until about ${shortDate(status.likelyUntil)}` : ''}`
          : `Not yet, usually starts ${shortDate(stageSpan(t, 'starting', year)[0])}`;
  const byElevation = where
    .map((w) => ({ w, m: elevationOf(w.v) }))
    .filter((x): x is { w: Where; m: number } => x.m != null)
    .sort((a, b) => a.m - b.m);
  return (
    <section aria-labelledby="fl-when">
      <div className="m-section-head">
        <h2 className="title-sm" id="fl-when">
          When it blooms
        </h2>
        <span className="caption muted">At {top.v.meadow.name}</span>
      </div>
      <div className="m-card bloom-cal">
        <p className="label">{lead}</p>
        <p className="caption muted">From the meadow’s usual timing, 2016 to 2025.</p>
        <div className="bloom-track" role="img" aria-label={stages.map((x) => `${STAGE_WORD[x.s]}: ${span(x.a, x.b)}`).join('. ')}>
          <div className="bloom-months caption muted" aria-hidden="true">
            {['Jun', 'Jul', 'Aug', 'Sep'].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
          {stages.map((x) => (
            <div key={x.s} className="bloom-row">
              <span className="bloom-row-label caption">
                <span className={`tone-${x.s}`}>
                  <StatusGlyph status={x.s} size={12} />
                </span>
                <span>
                  <span className="label">{STAGE_WORD[x.s]}</span>
                  <span className="muted bloom-row-dates">{span(x.a, x.b)}</span>
                </span>
              </span>
              <span className="bloom-bar-track" aria-hidden="true">
                <span className={cx('bloom-bar', `bar-${x.s}`)} style={{ left: `${pos(x.a)}%`, width: `${Math.max(2, pos(x.b ?? x.a) - pos(x.a))}%` }} />
              </span>
            </div>
          ))}
          <span className="bloom-today" style={{ left: `calc(var(--label-w) + (100% - var(--label-w)) * ${today / 100})` }} aria-hidden="true">
            <span className="caption">Today, {shortDate(asOf)}</span>
          </span>
        </div>
        {byElevation.length > 1 && (
          <div className="bloom-elev">
            <p className="caption muted">Typical peak by elevation</p>
            <ul>
              {byElevation.map(({ w, m }) => {
                const [a, b] = stageSpan(w.v.timing, 'peak', year);
                const here = w === top;
                return (
                  <li key={w.v.meadow.id} className={cx('bloom-row', here && 'is-here')}>
                    <span className="bloom-row-label caption">
                      <span>
                        <span className={here ? 'label' : undefined}>
                          {height(m)}
                          {here ? ' · here' : ''}
                        </span>
                        <span className="muted bloom-row-dates">{w.v.meadow.name}</span>
                      </span>
                    </span>
                    <span className="bloom-bar-track" aria-hidden="true">
                      <span className={cx('bloom-bar', here ? 'bar-here' : 'bar-other')} style={{ left: `${pos(a)}%`, width: `${Math.max(2, pos(b ?? a) - pos(a))}%` }} />
                    </span>
                    <span className="sr-only">Peak {span(a, b ? addDays(b, -1) : null)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="caption muted">Each meadow’s usual peak, from the meadows where it was seen this season.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function FloweringNow({ where }: { where: Where[] }) {
  const now = where.filter((w) => w.f.sightingsThisWeek > 0);
  const list = now.length ? now : where;
  return (
    <section aria-labelledby="fl-now">
      <div className="m-section-head">
        <h2 className="title-sm" id="fl-now">
          {now.length ? 'Flowering now' : 'Where it grows'}
        </h2>
        <span className="caption muted">{now.length ? 'Sightings this week' : 'Seen this season'}</span>
      </div>
      <ul className="flower-tiles">
        {list.slice(0, 6).map(({ v, f }) => (
          <li key={v.meadow.id} className="flower-tile">
            {v.meadow.photo ? <img src={photoUrl(v.meadow.photo.file)} alt={v.meadow.photo.alt} /> : <span className="thumb-ph flower-tile-ph" aria-hidden="true" />}
            <span className="flower-tile-scrim" aria-hidden="true" />
            <StatusBadge status={f.stage} className="flower-tile-badge" />
            <span className="flower-tile-body">
              <Link to={`/meadows/${v.meadow.id}`} className="flower-tile-name label">
                {v.meadow.name}
              </Link>
              <span className="caption flower-tile-meta">{f.sightingsThisWeek ? `${count(f.sightingsThisWeek)} ${f.sightingsThisWeek === 1 ? 'sighting' : 'sightings'}` : `Last seen ${shortDate(f.lastSeen)}`}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Credit({ species }: { species: Species }) {
  const p = species.photo;
  if (!p.credit) return null;
  return (
    <p className="caption muted flower-credit">
      <Icon name="camera" size={16} />
      <span>
        Photo: {p.credit}
        {p.licence ? `, ${p.licence}` : ''}
        {p.source && (
          <>
            {' · '}
            <a href={p.source} target="_blank" rel="noreferrer" className="text-link">
              Source<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </>
        )}
      </span>
    </p>
  );
}
