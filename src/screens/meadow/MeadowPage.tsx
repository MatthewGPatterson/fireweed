import { Suspense, use, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { Button, Icon, IconButton, StatusBadge } from '../../ds/components.tsx';
import { useLayout, type Layout } from '../../app/layout.ts';
import { NotFound } from '../../app/Placeholder.tsx';
import { loadCore } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { findView, homeArea, type MeadowView } from '../../lib/derive.ts';
import { setSetting, toggleSaved, useSettings } from '../../lib/settings.ts';
import { badgeSource, badgeStage } from '../../lib/bloom.ts';
import { cx, driveTime } from '../../lib/format.ts';
import { Toast } from '../../components/page.tsx';
import { Flowering, GettingThere, MeadowNotices, NextSeasonCard, PeopleOrTiming, RecentPhotos, Reminder, StageCard } from './sections.tsx';
import './meadow.css';

export function MeadowPage() {
  return (
    <Suspense fallback={<div className="m-loading" aria-busy="true" />}>
      <MeadowContent />
    </Suspense>
  );
}

function MeadowContent() {
  const { meadowId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  const layout = useLayout();
  const v = findView(data, settings, meadowId);
  const area = homeArea(data, settings);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (v) document.title = `${v.meadow.name} · Fireweed`;
    return () => {
      document.title = 'Fireweed';
    };
  }, [v]);
  if (!v) return <NotFound />;
  const asOf = data.status.asOf;
  const onSave = () => {
    const nowSaved = toggleSaved(v.meadow.id);
    setToast(nowSaved ? 'Saved to your meadows' : 'Removed from your meadows');
  };
  const header = <PhotoHeader v={v} layout={layout} areaName={area.routedFrom.replace(/^Downtown /, '')} onSave={onSave} />;
  const closed = v.conditions?.access === 'closed-for-winter';
  const sections = (
    <>
      {closed ? <NextSeasonCard v={v} asOf={asOf} /> : <StageCard v={v} asOf={asOf} />}
      {layout === 'tablet' && <Actions v={v} onSave={onSave} />}
      {!closed && <PeopleOrTiming v={v} asOf={asOf} />}
      <GettingThere v={v} areaName={area.routedFrom.replace(/^Downtown /, '')} />
      <Flowering v={v} data={data} carousel={layout === 'phone'} />
      <MeadowNotices v={v} />
      <RecentPhotos v={v} />
      <Reminder v={v} />
      <p className="caption muted m-credit">Bloom data from iNaturalist. Drive times © OpenStreetMap contributors.</p>
    </>
  );
  return (
    <div className={cx('m-room', `is-${layout}`)}>
      <article className={cx('m-page', `is-${layout}`)} aria-label={v.meadow.name}>
        {header}
        <div className="m-content">
          <div className="m-columns">{sections}</div>
        </div>
        {layout === 'phone' && (
          <div className="m-actionbar">
            <Actions v={v} onSave={onSave} />
          </div>
        )}
        {toast && <Toast text={toast} onUndo={() => toggleSaved(v.meadow.id)} onDone={() => setToast(null)} link={{ to: '/saved', label: 'Open Saved' }} />}
        <Outlet />
      </article>
    </div>
  );
}

function PhotoHeader({ v, layout, areaName, onSave }: { v: MeadowView; layout: Layout; areaName: string; onSave: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const stage = badgeStage(v.status.stage);
  const closed = v.conditions?.access === 'closed-for-winter';
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/'));
  const actionsInHeader = layout === 'desktop' || layout === 'large' || layout === 'tablet-landscape';
  return (
    <header className="m-photo">
      {v.meadow.photo ? <PhotoImg className="m-photo-img" file={v.meadow.photo.file} size="hero" alt={v.meadow.photo.alt} fetchPriority="high" /> : <span className="m-photo-img thumb-ph" aria-hidden="true" />}
      <span className="m-photo-scrim" aria-hidden="true" />
      <div className="m-photo-top">
        <IconButton icon="chevron-left" label="Back" onClick={back} />
        <span className="grow" />
        <IconButton icon="bookmark" label={v.saved ? 'Saved. Remove from your meadows' : 'Save to your meadows'} aria-pressed={v.saved} className={cx(v.saved && 'is-saved')} onClick={onSave} />
        <MoreMenu v={v} />
      </div>
      <div className="m-photo-body">
        {closed ? (
          <span className="m-winter">
            <span className="fw-status label m-winter-badge">
              <Icon name="snowflake" size={14} />
              <span className="fw-status-text">Closed for winter</span>
            </span>
            <span className="caption m-photo-park">Photo from July</span>
          </span>
        ) : (
          <StatusBadge status={stage} source={badgeSource(v.status)} />
        )}
        <p className="caption m-photo-park">{v.meadow.park}</p>
        <h1 className="m-photo-name">{v.meadow.name}</h1>
        {closed ? (
          <p className="body-sm m-photo-drive">
            <Icon name="lock" size={18} />
            {v.conditions?.notices.find((n) => n.kind === 'closure')?.title ?? 'Closed until the snow melts'}
          </p>
        ) : v.driveMinutes != null && (
          <p className="body-sm m-photo-drive">
            <Icon name="clock" size={18} />
            {driveTime(v.driveMinutes)} drive from {areaName}
            {v.ferry && ', with ferry'}
          </p>
        )}
        {actionsInHeader && <Actions v={v} stacked={layout === 'tablet-landscape'} onSave={onSave} />}
      </div>
    </header>
  );
}

/** Directions, then Plan a visit: the screen's one Ember button. Closed for winter: Plan next summer saves it. */
function Actions({ v, stacked, onSave }: { v: MeadowView; stacked?: boolean; onSave: () => void }) {
  const navigate = useNavigate();
  if (v.conditions?.access === 'closed-for-winter')
    return (
      <div className={cx('m-actions', stacked && 'is-stacked')}>
        <Button variant="primary" icon={v.saved ? 'calendar-check' : 'calendar'} size="lg" aria-pressed={v.saved} onClick={onSave}>
          {v.saved ? 'Saved for next summer' : 'Plan next summer'}
        </Button>
      </div>
    );
  return (
    <div className={cx('m-actions', stacked && 'is-stacked')}>
      {stacked ? (
        <>
          <Button variant="primary" icon="calendar" size="lg" onClick={() => navigate(`/meadows/${v.meadow.id}/plan`)}>
            Plan a visit
          </Button>
          <Button variant="secondary" icon="navigation" size="lg" className="m-directions" onClick={() => navigate(`/meadows/${v.meadow.id}/directions`)}>
            Directions
          </Button>
        </>
      ) : (
        <>
          <Button variant="secondary" icon="navigation" size="lg" className="m-directions" onClick={() => navigate(`/meadows/${v.meadow.id}/directions`)}>
            Directions
          </Button>
          <Button variant="primary" icon="calendar" size="lg" onClick={() => navigate(`/meadows/${v.meadow.id}/plan`)}>
            Plan a visit
          </Button>
        </>
      )}
    </div>
  );
}

/** The meadow menu: Copy link, Report a wrong status, Hide from Discover. */
function MoreMenu({ v }: { v: MeadowView }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const settings = useSettings();
  useEffect(() => {
    if (!open) return;
    const trigger = () => box.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
    // The menu pattern: arrows (and Home, End) move between items, Escape closes back to More, and Tab closes it
    // and carries on from More to the next thing on the page.
    const onKey = (e: KeyboardEvent) => {
      const items = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const move = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
      if (move !== undefined && items.length) {
        e.preventDefault();
        items[(move + items.length) % items.length]?.focus();
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        trigger()?.focus();
        setOpen(false);
      }
    };
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);
  const hidden = settings.hidden.includes(v.meadow.id);
  return (
    <div className="m-menu" ref={box}>
      <IconButton icon="ellipsis" label="More" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div className="m-menu-list" role="menu" aria-label={`${v.meadow.name} menu`}>
          <button
            type="button"
            role="menuitem"
            className="body-sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href.replace(/\/plan$/, ''));
                setCopied(true);
              } catch {
                setCopied(false);
              }
              setTimeout(() => setOpen(false), 600);
            }}
          >
            <Icon name="link" size={18} /> {copied ? 'Link copied' : 'Copy link'}
          </button>
          <button type="button" role="menuitem" className="body-sm" onClick={() => navigate(`/feedback?about=wrong-status&meadow=${v.meadow.id}`)}>
            <Icon name="flag" size={18} /> Report a wrong status
          </button>
          <button
            type="button"
            role="menuitem"
            className="body-sm"
            onClick={() => {
              setSetting('hidden', hidden ? settings.hidden.filter((id) => id !== v.meadow.id) : [...settings.hidden, v.meadow.id]);
              setOpen(false);
            }}
          >
            <Icon name="eye-off" size={18} /> {hidden ? 'Show on Discover' : 'Hide from Discover'}
          </button>
        </div>
      )}
    </div>
  );
}
