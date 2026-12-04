/** Discover's other states: offline, and out of season ("Resting under snow"). */
import { Suspense, use } from 'react';
import { Link } from 'react-router';
import { Button, Icon, Notice, SightingsChart } from '../../ds/components.tsx';
import type { Layout } from '../../app/layout.ts';
import { loadBcMonths, refreshData, type CoreData } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { savedViews, type MeadowView, allViews, byDrive } from '../../lib/derive.ts';
import type { Settings } from '../../lib/settings.ts';
import { usuallyPeaks } from '../../lib/bloom.ts';
import { isoInZone, longDate, monthName, shortDate, weekdayShort } from '../../lib/dates.ts';
import { cx } from '../../lib/format.ts';
import { SectionHead } from '../../components/meadows.tsx';
import { AreaButton } from './panels.tsx';
import './states.css';

/** "Fri, Jul 17 at 8:40 pm" */
function updatedAt(timestamp: string): string {
  const d = new Date(timestamp);
  const day = isoInZone(d);
  const time = d.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' }).replace(/\./g, '').toLowerCase();
  return `${weekdayShort(day)}, ${shortDate(day)} at ${time}`;
}

/** No connection: what's shown is the copy on the device, and it refreshes by itself once back online. */
export function OfflineCard({ updated }: { updated: string }) {
  return (
    <div className="offline-card" role="status">
      <Icon name="wifi-off" size={22} />
      <div>
        <p className="label">No connection</p>
        <p className="body-sm muted">Bloom status is from {updatedAt(updated)}. It refreshes on its own when you’re back online.</p>
        <Button variant="outline" size="sm" icon="refresh-cw" onClick={() => refreshData()}>
          Try again
        </Button>
      </div>
    </div>
  );
}

/** Nothing is flowering anywhere in BC: the off-season page. */
export function isOffSeason(counts: { peak: number; starting: number; fading: number }): boolean {
  return counts.peak + counts.starting + counts.fading === 0;
}

const SNOW_MONTHS = new Set([10, 11, 0, 1, 2, 3, 4]);

export function OffSeason({ data, settings, area, layout }: { data: CoreData; settings: Settings; area: string; layout: Layout }) {
  const asOf = data.status.asOf;
  const year = Number(asOf.slice(0, 4));
  const month = Number(asOf.slice(5, 7)) - 1;
  // Next summer's peaks: this year's if the season hasn't started yet, else next year's.
  const nextYear = month >= 7 ? year + 1 : year;
  const saved = savedViews(data, settings);
  const plan: MeadowView[] = saved.length ? saved : allViews(data, settings).sort(byDrive).slice(0, 3);
  const portrait = layout === 'phone' || layout === 'tablet';
  return (
    <div className={cx('off-season', `is-${layout}`)}>
      <header className="off-hero">
        <PhotoImg className="off-hero-img" file="fireweed-light-03-alpenglow-peak.jpg" size="hero" alt="" fetchPriority="high" />
        <div className="off-hero-scrim" aria-hidden="true" />
        <div className="off-hero-top">
          <AreaButton label={area} tone="glass" />
          {portrait && (
            <Link to="/search" className="fw-iconbtn fw-iconbtn-glass" aria-label="Search meadows or trails">
              <Icon name="search" size={22} />
            </Link>
          )}
        </div>
        <div className="off-hero-text">
          <p className="caption">{longDate(asOf)}</p>
          <h1 className="off-title">Resting under snow.</h1>
          <p className="body off-sub">
            Nothing’s in bloom {area.replace(/^Near/, 'near')}.
            <br />
            Valley flowers usually open by April.
          </p>
        </div>
      </header>
      <div className="off-body">
        <section className="off-card off-peaks" aria-labelledby="off-peaks">
          <div className="off-card-head caption">
            <h2 className="label" id="off-peaks">
              When meadows usually peak
            </h2>
            <span className="muted">Southern BC</span>
          </div>
          <dl className="off-months">
            {(
              [
                ['Valleys', 'May'],
                ['Subalpine', 'Jul'],
                ['Alpine', 'Aug'],
              ] as const
            ).map(([where, m]) => (
              <div key={where}>
                <dt className="caption muted">{where}</dt>
                <dd>{m}</dd>
              </div>
            ))}
          </dl>
          <p className="caption muted">Tracking picks up again when the first flowers open.</p>
        </section>
        {SNOW_MONTHS.has(month) && (
          <Notice title="Avalanche season in the alpine" icon="mountain-snow">
            Snow lingers on high trails into summer. Check Avalanche Canada before you go.
          </Notice>
        )}
        <Suspense fallback={null}>
          <BcMonths />
        </Suspense>
        <section aria-labelledby="off-plan">
          <SectionHead id="off-plan" title="Plan next summer" to="/saved" count={saved.length ? 'Saved' : undefined} />
          <ul className="row-list">
            {plan.map((v) => (
              <li key={v.meadow.id} className="meadow-row">
                <Link to={`/meadows/${v.meadow.id}`} className="meadow-row-link">
                  {v.meadow.photo ? <PhotoImg className="meadow-row-thumb" file={v.meadow.photo.file} size="thumb" alt="" loading="lazy" /> : <span className="meadow-row-thumb thumb-ph" aria-hidden="true" />}
                  <span className="meadow-row-text">
                    <span className="meadow-row-name">{v.meadow.name}</span>
                    <span className="caption muted">{usuallyPeaks(v.timing, nextYear)}</span>
                  </span>
                  <Icon name="chevron-right" size={20} className="muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/**
 * Flowering sightings across BC by month, this year's 12 against the year before (DiscoverOffSeason board): when
 * the season peaked, and when it usually picks up again, from the months just past.
 */
function BcMonths() {
  const file = use(loadBcMonths());
  const months = file?.months ?? [];
  if (months.length < 2) return null;
  const last = months[months.length - 1]!;
  const before = months[months.length - 2]!;
  const name = (m: string) => monthName(`${m}-01`);
  const top = months.reduce((a, b) => (b.count > a.count ? b : a));
  // It picks up in the first month that reached a quarter of the peak, a year ago; only worth saying while it's quiet.
  const quiet = last.count < top.count / 4;
  const again = quiet ? months.find((m) => m.count >= top.count / 4) : undefined;
  const lead = `Peaked in ${name(top.month)}.${again ? ` Picks up again in ${name(again.month)}.` : ''}`;
  const data = months.map((m) => ({ label: name(m.month).charAt(0), name: `${name(m.month)} ${m.month.slice(0, 4)}`, value: m.count, lastYear: m.lastYear }));
  return (
    <section className="off-card off-chart" aria-label="Flowering sightings in BC">
      <SightingsChart
        data={data}
        highlight={months.length - 1}
        title="Flowering sightings in BC"
        period="By month"
        total={last.count.toLocaleString('en-CA')}
        delta={last.count - before.count}
        deltaFrom={name(before.month)}
        unit={['sighting', 'sightings']}
        stepsLabel="Month by month"
        ariaLabel={`${lead} ${last.count.toLocaleString('en-CA')} flowering sightings across BC in ${name(last.month)}, against ${last.lastYear.toLocaleString('en-CA')} a year before.`}
        lead={lead}
      >
        <p className="caption muted">From iNaturalist observations across BC</p>
      </SightingsChart>
    </section>
  );
}
