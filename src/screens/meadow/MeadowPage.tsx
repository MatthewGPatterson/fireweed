import { Suspense, use, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { Button, Icon, IconButton, StatusBadge } from '../../ds/components.tsx';
import { useLayout, type Layout } from '../../app/layout.ts';
import { NotFound } from '../../app/Placeholder.tsx';
import { loadCore, photoUrl } from '../../lib/data.ts';
import { findView, homeArea, type MeadowView } from '../../lib/derive.ts';
import { setSetting, toggleSaved, useSettings } from '../../lib/settings.ts';
import { badgeSource, badgeStage } from '../../lib/bloom.ts';
import { cx, driveTime } from '../../lib/format.ts';
import { Flowering, GettingThere, MeadowNotices, PeopleOrTiming, RecentPhotos, Reminder, StageCard } from './sections.tsx';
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
  const sections = (
    <>
      <StageCard v={v} asOf={asOf} />
      {layout === 'tablet' && <Actions v={v} />}
      <PeopleOrTiming v={v} asOf={asOf} />
      <GettingThere v={v} areaName={area.routedFrom.replace(/^Downtown /, '')} />
      <Flowering v={v} data={data} carousel={layout === 'phone'} />
      <MeadowNotices v={v} />
      <RecentPhotos v={v} />
      <Reminder v={v} />
      <p className="caption muted m-credit">Bloom data from iNaturalist. Drive times © OpenStreetMap contributors.</p>
    </>
  );
  return (
    <article className={cx('m-page', `is-${layout}`)} aria-label={v.meadow.name}>
      {header}
      <div className="m-content">
        <div className="m-columns">{sections}</div>
      </div>
      {layout === 'phone' && (
        <div className="m-actionbar">
          <Actions v={v} />
        </div>
      )}
      {toast && <Toast text={toast} onUndo={() => toggleSaved(v.meadow.id)} onDone={() => setToast(null)} />}
      <Outlet />
    </article>
  );
}

function PhotoHeader({ v, layout, areaName, onSave }: { v: MeadowView; layout: Layout; areaName: string; onSave: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const stage = badgeStage(v.status.stage);
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/'));
  const actionsInHeader = layout === 'desktop' || layout === 'large' || layout === 'tablet-landscape';
  return (
    <header className="m-photo">
      {v.meadow.photo ? <img className="m-photo-img" src={photoUrl(v.meadow.photo.file)} alt={v.meadow.photo.alt} /> : <span className="m-photo-img thumb-ph" aria-hidden="true" />}
      <span className="m-photo-scrim" aria-hidden="true" />
      <div className="m-photo-top">
        <IconButton icon="chevron-left" label="Back" onClick={back} />
        <span className="grow" />
        <IconButton icon="bookmark" label={v.saved ? 'Saved. Remove from your meadows' : 'Save to your meadows'} aria-pressed={v.saved} className={cx(v.saved && 'is-saved')} onClick={onSave} />
        <MoreMenu v={v} />
      </div>
      <div className="m-photo-body">
        <StatusBadge status={stage} source={badgeSource(v.status)} />
        <p className="caption m-photo-park">{v.meadow.park}</p>
        <h1 className="m-photo-name">{v.meadow.name}</h1>
        {v.driveMinutes != null && (
          <p className="body-sm m-photo-drive">
            <Icon name="clock" size={18} />
            {driveTime(v.driveMinutes)} drive from {areaName}
            {v.ferry && ', with ferry'}
          </p>
        )}
        {actionsInHeader && <Actions v={v} stacked={layout === 'tablet-landscape'} />}
      </div>
    </header>
  );
}

/** Directions, then Plan a visit: the screen's one Ember button. */
function Actions({ v, stacked }: { v: MeadowView; stacked?: boolean }) {
  const navigate = useNavigate();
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
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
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

/** "Saved to your meadows" with Undo, for about 6 seconds. */
function Toast({ text, onUndo, onDone }: { text: string; onUndo: () => void; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => done.current(), 6000);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <div className="m-toast body-sm" role="status">
      <span>{text}</span>
      <button
        type="button"
        className="label m-toast-undo"
        onClick={() => {
          onUndo();
          onDone();
        }}
      >
        Undo
      </button>
      <Link to="/saved" className="sr-only">
        Open Saved
      </Link>
    </div>
  );
}
