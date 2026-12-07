/**
 * Saved: saved meadows sorted by bloom, plans coming up and past trips. Phone splits them into Meadows and Plans tabs;
 * wider windows show both. Plan a trip (/plan) opens over this page.
 */
import { Suspense, use, useId, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Icon, IconButton, SegmentedControl, StatusGlyph } from '../../ds/components.tsx';
import { useLayout, type Layout } from '../../app/layout.ts';
import { Dialog } from '../../components/Dialog.tsx';
import { driveText, MeadowCard, MeadowRow, SectionHead, untilLine } from '../../components/meadows.tsx';
import { ButtonLink, PageTitle, Toast, useTitle } from '../../components/page.tsx';
import { loadCore } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { peakNotSaved, planViews, savedViews, type MeadowView, type PlanView } from '../../lib/derive.ts';
import { toggleSaved, useSettings } from '../../lib/settings.ts';
import { badgeStage } from '../../lib/bloom.ts';
import { addDays, dayOfMonth, longDate, monthName, shortDate, weekdayName, weekdayShort } from '../../lib/dates.ts';
import { countWord, cx } from '../../lib/format.ts';
import type { Stage } from '../../lib/types.ts';
import { temp } from '../../lib/units.ts';
import './saved.css';

export function SavedPage() {
  return (
    <Suspense fallback={<div className="page" aria-busy="true" aria-label="Loading saved meadows" />}>
      <Saved pick={false} />
    </Suspense>
  );
}

/** Plan a trip: "Which meadow?" over Saved. */
export function PlanTripPage() {
  return (
    <Suspense fallback={<div className="page" aria-busy="true" aria-label="Loading saved meadows" />}>
      <Saved pick />
    </Suspense>
  );
}

type Tab = 'meadows' | 'plans';

/** "Two are at peak." for the saved meadows. */
function savedSub(saved: MeadowView[]): string {
  if (saved.length === 0) return 'None saved yet.';
  const n = (s: Stage) => saved.filter((v) => badgeStage(v.status.stage) === s).length;
  const say = (k: number, rest: string) => `${countWord(k)} ${k === 1 ? 'is' : 'are'} ${rest}.`;
  if (n('peak')) return say(n('peak'), 'at peak');
  if (n('starting')) return say(n('starting'), 'starting');
  if (n('fading')) return say(n('fading'), 'fading');
  return 'None in flower yet.';
}

/** "Two trips coming up." */
function plansSub(coming: number, past: number): string {
  if (coming === 0) return past ? 'Nothing coming up.' : 'Nothing planned yet.';
  return `${countWord(coming)} ${coming === 1 ? 'trip' : 'trips'} coming up.`;
}

function Saved({ pick }: { pick: boolean }) {
  const data = use(loadCore());
  const settings = useSettings();
  const layout = useLayout();
  const [params, setParams] = useSearchParams();
  useTitle(pick ? 'Plan a trip' : 'Saved');
  const saved = useMemo(() => savedViews(data, settings), [data, settings]);
  const plans = useMemo(() => planViews(data, settings), [data, settings]);
  const nearPeak = useMemo(() => peakNotSaved(data, settings), [data, settings]);
  const [toast, setToast] = useState<{ text: string; id: string } | null>(null);
  const phone = layout === 'phone';
  const tab: Tab = pick || params.get('tab') === 'plans' ? 'plans' : 'meadows';
  const setTab = (t: string) => setParams(t === 'plans' ? { tab: 'plans' } : {}, { replace: true });

  const save = (id: string) => {
    const now = toggleSaved(id);
    setToast({ text: now ? 'Saved to your meadows' : 'Removed from your meadows', id });
  };
  const nearList = (n: number) => (
    <ul className="row-list">
      {nearPeak.slice(0, n).map((v) => (
        <MeadowRow
          key={v.meadow.id}
          v={v}
          meta={null}
          action={<IconButton icon="bookmark" label={`Save ${v.meadow.name}`} variant="surface" size="sm" onClick={() => save(v.meadow.id)} />}
        />
      ))}
    </ul>
  );

  const meadowsSection =
    saved.length === 0 ? (
      <section className="saved-empty-wrap" aria-label="Saved meadows">
        <EmptyState
          icon="bookmark"
          title="Save the meadows you love"
          text="Use the bookmark on any meadow to keep it here, with its bloom stage at a glance."
          action={
            <ButtonLink to={phone ? '/map' : '/'} icon="map">
              Explore the map
            </ButtonLink>
          }
        />
        {phone && nearPeak.length > 0 && (
          <>
            <SectionHead title="At peak near you" />
            {nearList(2)}
          </>
        )}
      </section>
    ) : (
      <section className="saved-meadows" aria-labelledby="saved-head">
        <SectionHead id="saved-head" title={`${saved.length} saved ${saved.length === 1 ? 'meadow' : 'meadows'}`} count="Sorted by bloom" />
        {phone ? (
          <ul className="row-list">
            {saved.map((v) => (
              <MeadowRow key={v.meadow.id} v={v} meta={null} />
            ))}
          </ul>
        ) : (
          <div className="saved-cards">
            {saved.map((v) => (
              <MeadowCard key={v.meadow.id} v={v} meta="drive" />
            ))}
          </div>
        )}
      </section>
    );

  const planButton = (block: boolean) => (
    <ButtonLink to="/plan" icon="plus" size={block ? 'lg' : 'sm'} block={block}>
      Plan a trip
    </ButtonLink>
  );

  const plansSection = (
    <section className={cx('saved-plans', plans.past.length === 0 && 'has-no-past')} aria-label="Plans">
      <div className="saved-plans-coming">
        <SectionHead title="Coming up" action={!phone ? planButton(false) : undefined} />
        {plans.coming.length === 0 ? (
          <p className="body-sm muted saved-plans-none">Pick a meadow and a date, and Fireweed shows what should be in flower that day.</p>
        ) : (
          <ul className="plan-list">
            {plans.coming.map((p) => (
              <PlanItem key={`${p.plan.meadowId}-${p.plan.date}`} p={p} asOf={data.status.asOf} />
            ))}
          </ul>
        )}
        {phone && planButton(true)}
      </div>
      {plans.past.length > 0 && (
        <div className="saved-plans-past">
          <SectionHead title="Past trips" />
          <ul className="plan-list is-past">
            {plans.past.slice(0, 6).map((p) => (
              <PastTrip key={`${p.plan.meadowId}-${p.plan.date}`} p={p} />
            ))}
          </ul>
        </div>
      )}
      {!phone && saved.length === 0 && nearPeak.length > 0 && (
        <div className="saved-near">
          <SectionHead title="At peak near you" />
          {nearList(2)}
        </div>
      )}
    </section>
  );

  const noPlans = plans.coming.length === 0 && plans.past.length === 0;
  const nearSection =
    nearPeak.length > 0 ? (
      <section className="saved-plans" aria-labelledby="near-head">
        <SectionHead id="near-head" title="At peak near you" />
        {nearList(2)}
      </section>
    ) : null;

  return (
    <div className={cx('page saved-page', `is-${layout}`)}>
      <div className="saved-wrap">
        <div className="saved-intro">
          {phone && tab === 'plans' ? (
            <PageTitle title="Your plans." sub={plansSub(plans.coming.length, plans.past.length)} className="is-phone" />
          ) : (
            <PageTitle title="Your meadows." sub={savedSub(saved)} className={phone ? 'is-phone' : undefined} />
          )}
        </div>
        {phone ? (
          <div className="saved-body">
            <SegmentedControl
              label="Show"
              className="saved-tabs"
              options={[
                { value: 'meadows', label: 'Meadows' },
                { value: 'plans', label: 'Plans' },
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === 'meadows' ? (
              <>
                {saved.length > 0 && plans.coming[0] && <NextTrip p={plans.coming[0]} />}
                {meadowsSection}
              </>
            ) : noPlans ? (
              <EmptyState
                icon="calendar"
                title="Plan your first trip"
                text="Pick a meadow and a date. We’ll show what should be in flower that day."
                action={
                  <ButtonLink to="/plan" icon="plus">
                    Plan a trip
                  </ButtonLink>
                }
              />
            ) : (
              plansSection
            )}
          </div>
        ) : (
          <div className="saved-body">
            {meadowsSection}
            {saved.length === 0 && noPlans ? nearSection : plansSection}
          </div>
        )}
      </div>
      {pick && <PlanPick saved={saved} nearPeak={nearPeak} asOf={data.status.asOf} layout={layout} />}
      {toast && <Toast text={toast.text} onUndo={() => toggleSaved(toast.id)} onDone={() => setToast(null)} />}
    </div>
  );
}

function EmptyState({ icon, title, text, action }: { icon: 'bookmark' | 'calendar'; title: string; text: string; action: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden="true">
        <Icon name={icon} size={24} />
      </span>
      <h2 className="title-md">{title}</h2>
      <p className="body-sm muted">{text}</p>
      {action}
    </div>
  );
}

/** "Likely at peak", the stage a plan's day should bring. */
function likelyWord(stage: Stage): string {
  switch (stage) {
    case 'peak':
      return 'Likely at peak';
    case 'starting':
      return 'Likely starting';
    case 'fading':
      return 'Likely fading';
    case 'not-yet':
      return 'Not likely in flower';
    case 'over':
      return 'Flowers over';
  }
}

/** Past trips: "Starting that day". */
function pastWord(stage: Stage): string {
  switch (stage) {
    case 'peak':
      return 'Peak that day';
    case 'starting':
      return 'Starting that day';
    case 'fading':
    case 'over':
      return 'Fading that day';
    case 'not-yet':
      return 'Not yet in flower that day';
  }
}

function planLink(p: PlanView): string {
  return `/meadows/${p.view.meadow.id}/plan?day=${p.plan.date}&from=saved`;
}

function weatherText(p: PlanView): string | null {
  const f = p.forecast;
  if (!f || f.high == null) return null;
  return `${f.summary ? `${f.summary}, ` : ''}${temp(f.high)}`;
}

/** When a day's forecast should show up: about five days ahead, or not yet for a day that close already. */
function forecastWhen(day: string, asOf: string): string {
  const from = addDays(day, -5);
  return from > asOf ? `forecast from about ${shortDate(from)}` : 'no forecast yet';
}

function PlanItem({ p, asOf }: { p: PlanView; asOf: string }) {
  const stage = badgeStage(p.stage);
  const weather = weatherText(p);
  const drive = driveText(p.view, true);
  return (
    <li>
      <Link to={planLink(p)} className="plan-item">
        <span className="sr-only">{longDate(p.plan.date)}: </span>
        <span className="plan-date" aria-hidden="true">
          <span>{monthName(p.plan.date).slice(0, 3)}</span>
          <b>{dayOfMonth(p.plan.date)}</b>
          <span>{weekdayShort(p.plan.date)}</span>
        </span>
        <span className="plan-item-text">
          <span className="title-sm">{p.view.meadow.name}</span>
          <span className="plan-item-stage body-sm">
            <span className={`tone-${stage}`}>
              <StatusGlyph status={stage} size={12} />
            </span>
            <span className="plan-item-word">{likelyWord(p.stage)}</span>
            {weather && <span className="muted">· {weather}</span>}
          </span>
          <span className="caption muted">{weather ? drive : [drive, forecastWhen(p.plan.date, asOf)].filter(Boolean).join(' · ')}</span>
        </span>
        <Icon name="chevron-right" size={20} className="muted" />
      </Link>
    </li>
  );
}

function PastTrip({ p }: { p: PlanView }) {
  const m = p.view.meadow;
  return (
    <li>
      <Link to={`/meadows/${m.id}`} className="past-trip">
        {m.photo ? <PhotoImg className="past-trip-thumb" file={m.photo.file} size="thumb" alt="" loading="lazy" /> : <span className="past-trip-thumb thumb-ph" aria-hidden="true" />}
        <span className="plan-item-text">
          <span className="title-sm">{m.name}</span>
          <span className="body-sm muted">
            {weekdayShort(p.plan.date)}, {shortDate(p.plan.date)} · {pastWord(p.stage)}
          </span>
        </span>
        <Icon name="chevron-right" size={20} className="muted" />
      </Link>
    </li>
  );
}

/** Phone's Meadows tab leads with the next plan. */
function NextTrip({ p }: { p: PlanView }) {
  const m = p.view.meadow;
  const stage = badgeStage(p.stage);
  const weather = weatherText(p);
  return (
    <Link to={planLink(p)} className="next-trip">
      {m.photo ? <PhotoImg className="next-trip-thumb" file={m.photo.file} size="thumb" alt="" /> : <span className="next-trip-thumb thumb-ph" aria-hidden="true" />}
      <span className="plan-item-text">
        <span className="caption muted next-trip-when">
          <Icon name="calendar" size={14} />
          Next trip · {longDate(p.plan.date)}
        </span>
        <span className="title-sm">{m.name}</span>
        <span className="plan-item-stage body-sm">
          <span className={`tone-${stage}`}>
            <StatusGlyph status={stage} size={12} />
          </span>
          <span className="plan-item-word">{likelyWord(p.stage)}</span>
          {weather && <span className="muted">· {weather}</span>}
        </span>
      </span>
      <Icon name="chevron-right" size={20} className="muted" />
    </Link>
  );
}

/** Plan a trip: pick a saved meadow, or one at peak this weekend, then Plan a visit opens on it. */
function PlanPick({ saved, nearPeak, asOf, layout }: { saved: MeadowView[]; nearPeak: MeadowView[]; asOf: string; layout: Layout }) {
  const year = asOf.slice(0, 4);
  const when = ['Friday', 'Saturday', 'Sunday'].includes(weekdayName(asOf)) ? 'this weekend' : 'this week';
  const navigate = useNavigate();
  const titleId = useId();
  const close = () => navigate('/saved?tab=plans', { replace: true });
  const to = (v: MeadowView) => `/meadows/${v.meadow.id}/plan?from=saved`;
  const also = nearPeak.slice(0, 3);
  return (
    <Dialog onClose={close} labelledBy={titleId} sheet={layout === 'phone'} className="pick-dialog">
      <div className="dialog-head">
        <div>
          <h2 className="title-md" id={titleId}>
            Plan a trip
          </h2>
          <p className="caption muted">Which meadow?</p>
        </div>
        <IconButton icon="x" label="Close" variant="surface" onClick={close} />
      </div>
      {saved.length > 0 && (
        <section aria-labelledby="pick-saved">
          <div className="pick-head caption">
            <h3 id="pick-saved">Saved meadows</h3>
            <span className="muted">{saved.length}</span>
          </div>
          <ul className="row-list">
            {saved.map((v) => (
              <MeadowRow key={v.meadow.id} v={v} detail={untilLine(v, year)} meta={null} to={to(v)} />
            ))}
          </ul>
        </section>
      )}
      {also.length > 0 && (
        <section aria-labelledby="pick-also">
          <div className="pick-head caption">
            <h3 id="pick-also">{saved.length > 0 ? `Also at peak ${when}` : `At peak ${when}`}</h3>
          </div>
          <ul className="row-list">
            {also.map((v) => (
              <MeadowRow key={v.meadow.id} v={v} meta={null} to={to(v)} />
            ))}
          </ul>
        </section>
      )}
      {saved.length === 0 && (
        <p className="caption muted">
          Save meadows with the bookmark on their pages to plan trips to them from here, or <Link to="/search" className="text-link">find a meadow</Link>.
        </p>
      )}
    </Dialog>
  );
}
