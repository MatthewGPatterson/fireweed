/** Peak now and Coming into bloom: the full lists behind Discover's two sections. */
import { Suspense, use, useEffect, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../ds/components.tsx';
import { useLayout, type Layout } from '../../app/layout.ts';
import { loadCore } from '../../lib/data.ts';
import { byDrive, discoverLists, homeArea } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { weekdayName } from '../../lib/dates.ts';
import { countWord, cx, driveTime } from '../../lib/format.ts';
import { comingLine, driveText, MeadowCard, MeadowRow, MoreRow } from '../../components/meadows.tsx';
import { BackButton, Footnote, PageTitle } from '../../components/page.tsx';
import './lists.css';

export function PeakNowPage() {
  return (
    <Suspense fallback={<ListLoading />}>
      <PeakNow />
    </Suspense>
  );
}

export function ComingPage() {
  return (
    <Suspense fallback={<ListLoading />}>
      <Coming />
    </Suspense>
  );
}

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Fireweed`;
    return () => {
      document.title = 'Fireweed';
    };
  }, [title]);
}

/** "Five meadows this weekend." from Friday to Sunday, "this week" on other days. */
function peakSub(n: number, asOf: string): string {
  const when = ['Friday', 'Saturday', 'Sunday'].includes(weekdayName(asOf)) ? 'this weekend' : 'this week';
  if (n === 0) return 'None within your drive time.';
  return `${countWord(n)} ${n === 1 ? 'meadow' : 'meadows'} ${when}.`;
}

function PeakNow() {
  const data = use(loadCore());
  const settings = useSettings();
  const layout = useLayout();
  useTitle('Peak now');
  const views = useMemo(() => [...discoverLists(data, settings).peakNow].sort(byDrive), [data, settings]);
  const area = homeArea(data, settings);
  return (
    <ListLayout
      layout={layout}
      title="Peak now."
      sub={peakSub(views.length, data.status.asOf)}
      caption={`Sorted by drive time from ${area.name}.`}
      footnote="Peak means the meadow is in its usual best weeks."
    >
      {views.length === 0 ? (
        <EmptyNote text="Nothing within your drive time is at peak right now." />
      ) : layout === 'phone' ? (
        <ul className="row-list">
          {views.map((v) => (
            <MeadowRow key={v.meadow.id} v={v} />
          ))}
        </ul>
      ) : (
        <div className="list-grid">
          {views.map((v) => (
            <MeadowCard key={v.meadow.id} v={v} meta="list" height={220} />
          ))}
        </div>
      )}
    </ListLayout>
  );
}

function Coming() {
  const data = use(loadCore());
  const settings = useSettings();
  const layout = useLayout();
  useTitle('Coming into bloom');
  const lists = useMemo(() => discoverLists(data, settings), [data, settings]);
  const year = data.status.asOf.slice(0, 4);
  const views = lists.coming;
  const more = lists.farther > 0 && {
    title: `${countWord(lists.farther)} more starting farther away`,
    text: 'Change your drive time to see them',
  };
  return (
    <ListLayout layout={layout} title="Coming into bloom." sub="Starting now, or soon." caption={`Within your ${driveTime(settings.maxDrive)} drive time, soonest peak first.`}>
      {views.length === 0 && !more ? (
        <EmptyNote text="Nothing within your drive time is about to bloom." />
      ) : layout === 'phone' ? (
        <>
          {views.length > 0 && (
            <ul className="row-list">
              {views.map((v) => (
                <MeadowRow key={v.meadow.id} v={v} meta={[comingLine(v, year), driveText(v, false)].filter(Boolean).join(' · ')} />
              ))}
            </ul>
          )}
          {more && <MoreRow icon="car" title={more.title} text={more.text} to="/settings/drive-time" />}
        </>
      ) : (
        <div className="list-grid">
          {views.map((v) => (
            <MeadowCard key={v.meadow.id} v={v} meta="coming" year={year} height={220} />
          ))}
          {more && (
            <Link to="/settings/drive-time" className="more-card">
              <span className="more-card-icon" aria-hidden="true">
                <Icon name="car" size={22} />
              </span>
              <span className="more-card-open fw-iconbtn" aria-hidden="true">
                <Icon name="arrow-up-right" size={22} />
              </span>
              <span className="more-card-text">
                <span className="title-sm">{more.title}</span>
                <span className="caption muted">{more.text}</span>
              </span>
            </Link>
          )}
        </div>
      )}
    </ListLayout>
  );
}

/** Phone and tablet portrait: the title above the list. Wider: the title in a column of its own, left of the cards. */
function ListLayout({ layout, title, sub, caption, footnote, children }: { layout: Layout; title: string; sub: string; caption: string; footnote?: string; children: ReactNode }) {
  return (
    <div className={cx('page list-page', `is-${layout}`)}>
      <div className="list-wrap">
        <div className="list-intro">
          <BackButton />
          <PageTitle title={title} sub={sub} className={layout === 'phone' ? 'is-phone' : undefined} />
          <p className="body-sm page-caption">{caption}</p>
        </div>
        <div className="list-body">
          {children}
          {footnote && <Footnote>{footnote}</Footnote>}
        </div>
      </div>
    </div>
  );
}

function EmptyNote({ text }: { text: string }) {
  return (
    <div className="list-empty body">
      <p className="muted">{text}</p>
      <Link to="/settings/drive-time" className="text-link">
        Change your drive time <Icon name="arrow-right" size={16} />
      </Link>
    </div>
  );
}

function ListLoading() {
  return (
    <div className="page list-page" aria-busy="true" aria-label="Loading meadows">
      <div className="skeleton" style={{ height: 120, maxWidth: 360 }} />
      <div className="skeleton" style={{ height: 220, marginTop: 24 }} />
    </div>
  );
}
