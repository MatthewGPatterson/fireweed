/** A trail: distance, climb and time, its elevation profile, the flowers along it and the trailhead. And a meadow's trails. */
import { Suspense, use } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, Icon, Notice, StatusBadge, StatusGlyph } from '../../ds/components.tsx';
import { NotFound } from '../../app/Placeholder.tsx';
import { useTitle } from '../../components/page.tsx';
import { loadCore, type CoreData } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { findView, type MeadowView } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { badgeSource, badgeStage, STAGE_WORD } from '../../lib/bloom.ts';
import { trailTitle } from '../../lib/search.ts';
import { cx } from '../../lib/format.ts';
import { dist, height } from '../../lib/units.ts';
import type { BadgeStage, Trail } from '../../lib/types.ts';
import { DetailPage } from '../detail/DetailPage.tsx';
import './trail.css';

export function TrailPage() {
  return (
    <Suspense fallback={<div className="m-loading" aria-busy="true" />}>
      <TrailContent />
    </Suspense>
  );
}

export function TrailsPage() {
  return (
    <Suspense fallback={<div className="m-loading" aria-busy="true" />}>
      <TrailsContent />
    </Suspense>
  );
}

/** "Summit trails", "Day hike": what the meadow page's Getting there calls its trails. */
function trailsLabel(v: MeadowView): string {
  const rows = v.facts?.rows.filter((r) => r.to === 'trails') ?? [];
  return rows.length === 1 ? rows[0]!.label : 'Trails';
}

/** A flower's stage at the meadow this week, or the meadow's stage when the flower wasn't seen there. */
function flowerStage(data: CoreData, v: MeadowView, speciesId: string): BadgeStage {
  const f = data.flowers?.meadows[v.meadow.id]?.species.find((x) => x.id === speciesId);
  return f?.stage ?? badgeStage(v.status.stage);
}

function MeadowActions({ v }: { v: MeadowView }) {
  const navigate = useNavigate();
  return (
    <div className="m-actions">
      <Button variant="secondary" icon="navigation" size="lg" className="m-directions" onClick={() => navigate(`/meadows/${v.meadow.id}/directions`)}>
        Directions
      </Button>
      <Button variant="primary" icon="calendar" size="lg" onClick={() => navigate(`/meadows/${v.meadow.id}/plan`)}>
        Plan a visit
      </Button>
    </div>
  );
}

function TrailContent() {
  const { trailId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  const trail = data.trails.trails.find((t) => t.id === trailId);
  const v = trail ? findView(data, settings, trail.meadowId) : null;
  const title = trail && v ? trailTitle(trail, v.meadow.name) : 'Trail';
  useTitle(title);
  if (!trail || !v) return <NotFound />;
  const stage = badgeStage(v.status.stage);
  const species = new Map(data.species.species.map((s) => [s.id, s]));
  return (
    <DetailPage
      label={title}
      backTo={`/meadows/${v.meadow.id}/trails`}
      photo={{ file: v.meadow.photo?.file ?? null, alt: v.meadow.photo?.alt ?? '' }}
      badge={<StatusBadge status={stage} source={badgeSource(v.status)} />}
      eyebrow={[v.meadow.name, trailsLabel(v), trail.difficulty].join(' · ')}
      title={title}
      headerActions={<MeadowActions v={v} />}
      phoneActions={<MeadowActions v={v} />}
    >
      <TrailStats trail={trail} />
      <Profile trail={trail} />
      {trail.flowersAlong.length > 0 && (
        <section aria-labelledby="tr-flowers">
          <h2 className="title-sm m-section-title" id="tr-flowers">
            Flowering along it
          </h2>
          <ul className="row-list">
            {trail.flowersAlong.map((fa) => {
              const s = species.get(fa.speciesId);
              if (!s) return null;
              const st = flowerStage(data, v, s.id);
              return (
                <li key={fa.speciesId} className="meadow-row">
                  <Link to={`/flowers/${s.id}`} className="meadow-row-link">
                    <PhotoImg className="meadow-row-thumb tr-thumb" file={s.photo.file} size="thumb" alt="" loading="lazy" />
                    <span className="meadow-row-text">
                      <span className="meadow-row-name">{s.common}</span>
                      <span className="meadow-row-stage caption">
                        <span className={`tone-${st}`}>
                          <StatusGlyph status={st} size={12} />
                        </span>
                        <span>{STAGE_WORD[st]}</span>
                        <span className="meadow-row-detail">· {fa.where}</span>
                      </span>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {trail.trailhead && (
        <section aria-labelledby="tr-head">
          <h2 className="title-sm m-section-title" id="tr-head">
            Trailhead
          </h2>
          <div className="m-card tr-trailhead">
            <span className="spot-icon" aria-hidden="true">
              <Icon name="map-pin" size={18} />
            </span>
            <div>
              <p className="label">{trail.trailhead.title}</p>
              <p className="body-sm muted">{trail.trailhead.text}</p>
            </div>
          </div>
        </section>
      )}
      {trail.notice && (
        <Notice title={trail.notice.title} icon="paw-print">
          {trail.notice.text}
        </Notice>
      )}
      <p className="caption muted tr-foot">
        <Icon name="info" size={16} />
        Distances are approximate. Check with {v.meadow.managedBy}.
      </p>
    </DetailPage>
  );
}

function TrailStats({ trail }: { trail: Trail }) {
  const stats: [string, string][] = [
    [trail.kind === 'loop' ? 'Loop' : trail.kind === 'return' ? 'Return' : 'One way', dist(trail.km)],
    ...(trail.climbM != null ? [['Climb', `+${height(trail.climbM)}`] as [string, string]] : []),
    ...(trail.time ? [['Time', trail.time] as [string, string]] : trail.days ? [['Time', `${trail.days} days`] as [string, string]] : []),
  ];
  return (
    <dl className="m-card tr-stats">
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt className="caption muted">{label}</dt>
          <dd className="tr-stat">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Down and back up", "Mostly uphill on the way out": the profile's shape in a few words. */
function profileWords(trail: Trail): string {
  const p = trail.profile;
  if (p.length < 2) return '';
  const start = p[0]!.m;
  const top = Math.max(...p.map((x) => x.m));
  const low = Math.min(...p.map((x) => x.m));
  const end = p[p.length - 1]!.m;
  const back = trail.kind === 'return' ? ' and back' : '';
  if (top - start < 15 && start - low >= 15) return `Downhill first${back}`;
  if (start - low < 15 && top - start >= 15) return `Uphill first${back}`;
  if (Math.abs(end - start) < 15 && top - low < 30) return 'Nearly flat';
  return 'Up and down';
}

function Profile({ trail }: { trail: Trail }) {
  const p = trail.profile;
  if (p.length < 2) return null;
  const maxKm = p[p.length - 1]!.km || 1;
  const hi = Math.max(...p.map((x) => x.m));
  const lo = Math.min(...p.map((x) => x.m));
  const step = hi - lo > 400 ? 200 : hi - lo > 150 ? 100 : 50;
  const yMin = Math.floor((lo - 10) / step) * step;
  const yMax = Math.ceil((hi + 10) / step) * step;
  const ticks = Array.from({ length: Math.round((yMax - yMin) / step) + 1 }, (_, i) => yMin + i * step);
  const W = 300;
  const H = 120;
  const x = (km: number) => (km / maxKm) * W;
  const y = (m: number) => H - ((m - yMin) / (yMax - yMin)) * H;
  // A smooth line through the points: a cardinal spline drawn as cubic curves.
  const pts = p.map((q) => [x(q.km), y(q.m)] as const);
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  const area = `${d} L${W},${H} L0,${H} Z`;
  const top = p.reduce((a, b) => (b.m > a.m ? b : a));
  const xTicks = [0, maxKm / 2, maxKm].map((k) => Math.round(k * 10) / 10);
  return (
    <section aria-labelledby="tr-elev">
      <div className="m-section-head">
        <h2 className="title-sm" id="tr-elev">
          Elevation
        </h2>
        <span className="caption muted">{profileWords(trail)}</span>
      </div>
      <div className="m-card tr-profile">
        <div className="tr-plot">
          <div className="tr-yticks caption muted" aria-hidden="true">
            {ticks
              .slice()
              .reverse()
              .map((t) => (
                <span key={t} style={{ top: `${(y(t) / H) * 100}%` }}>
                  {height(t).replace(/ (m|ft)$/, '')}
                </span>
              ))}
          </div>
          <div className="tr-svg-wrap">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
              {ticks.map((t) => (
                <line key={t} x1="0" x2={W} y1={y(t)} y2={y(t)} className="tr-grid" vectorEffect="non-scaling-stroke" />
              ))}
              <path d={area} className="tr-area" />
              <path d={d} className="tr-line" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="tr-high caption" style={{ left: `${(x(top.km) / W) * 100}%`, top: `${(y(top.m) / H) * 100}%` }}>
              <span className="tr-dot" aria-hidden="true" />
              <span className="tr-high-label">High point {height(top.m)}</span>
            </span>
          </div>
        </div>
        <div className="tr-xticks caption muted" aria-hidden="true">
          {xTicks.map((k, i) => (
            <span key={i}>{dist(k)}</span>
          ))}
        </div>
        <ul className="sr-only">
          {p.map((q) => (
            <li key={q.km}>
              {dist(q.km)}: about {height(q.m)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function shortFlower(common: string): string {
  return common.split(' ').pop()!.toLowerCase();
}

function TrailsContent() {
  const { meadowId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  const v = findView(data, settings, meadowId);
  const label = v ? trailsLabel(v) : 'Trails';
  useTitle(v ? `${label} · ${v.meadow.name}` : 'Trails');
  if (!v) return <NotFound />;
  const trails = data.trails.trails.filter((t) => t.meadowId === v.meadow.id);
  const species = new Map(data.species.species.map((s) => [s.id, s]));
  const kms = trails.map((t) => t.km);
  const range = kms.length ? (Math.min(...kms) === Math.max(...kms) ? dist(kms[0]!) : `${dist(Math.min(...kms)).replace(/ (km|mi)$/, '')} to ${dist(Math.max(...kms))}`) : '';
  const tip = v.facts?.tips[0];
  return (
    <DetailPage
      label={`${label}, ${v.meadow.name}`}
      backTo={`/meadows/${v.meadow.id}`}
      photo={{ file: v.meadow.photo?.file ?? null, alt: v.meadow.photo?.alt ?? '' }}
      overline={v.meadow.name}
      title={label}
      sub={trails.length ? `${trails.length} ${trails.length === 1 ? 'trail' : 'trails'} · ${range}` : undefined}
      className="trails-page"
    >
      {trails.length === 0 ? (
        <p className="body-sm muted">Trails for this meadow aren’t listed yet. Check with {v.meadow.managedBy}.</p>
      ) : (
        <ul className="tr-cards">
          {trails.map((t) => {
            const st = badgeStage(v.status.stage);
            const names = t.flowersAlong
              .slice(0, 2)
              .map((fa) => species.get(fa.speciesId)?.common)
              .filter((n): n is string => !!n)
              .map(shortFlower);
            return (
              <li key={t.id} className="tr-card">
                <div className="tr-card-head">
                  <h2 className="title-sm">
                    <Link to={`/trails/${t.id}`} className="tr-card-link">
                      {trailTitle(t, v.meadow.name)}
                    </Link>
                  </h2>
                  <span className={cx('tr-level caption', t.difficulty === 'Easy' && 'is-easy')}>{t.difficulty}</span>
                </div>
                <p className="tr-card-stats body-sm">
                  <span>
                    <Icon name="footprints" size={16} />
                    {dist(t.km)} {t.kind}
                  </span>
                  {t.climbM != null && (
                    <span>
                      <Icon name="mountain" size={16} />+{height(t.climbM)}
                    </span>
                  )}
                  {(t.time || t.days) && (
                    <span>
                      <Icon name="clock" size={16} />
                      {t.time ?? `${t.days} days`}
                    </span>
                  )}
                </p>
                <p className="tr-card-flowers body-sm">
                  <span className={`tone-${st}`}>
                    <StatusGlyph status={st} size={12} />
                  </span>
                  <span>{STAGE_WORD[st]}</span>
                  {names.length > 0 && <span className="muted">· {names.join(', ')}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {tip && (
        <Notice title={tip.title} icon="paw-print">
          {tip.text}
        </Notice>
      )}
      <p className="caption muted tr-foot">
        <Icon name="info" size={16} />
        Distances are approximate. Check with {v.meadow.managedBy}.
      </p>
    </DetailPage>
  );
}
