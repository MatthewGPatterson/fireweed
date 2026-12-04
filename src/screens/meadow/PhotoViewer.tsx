/** One photo full screen, with its flower, when and where, and its credit. Arrow keys move between photos; Esc closes. */
import { Suspense, use, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon, IconButton } from '../../ds/components.tsx';
import { NotFound } from '../../app/Placeholder.tsx';
import { useTitle } from '../../components/page.tsx';
import { assetUrl, loadCore, loadSightings } from '../../lib/data.ts';
import { now } from '../../lib/dates.ts';
import { cx } from '../../lib/format.ts';
import type { SightingRecord } from '../../lib/types.ts';
import './photo.css';

export function PhotoViewerPage() {
  return (
    <Suspense fallback={<div className="pv" aria-busy="true" />}>
      <PhotoViewer />
    </Suspense>
  );
}

/** The photos Recent photos shows: Creative Commons ones only, never all rights reserved. */
export function shownPhotos(records: SightingRecord[]): SightingRecord[] {
  return records.filter((r) => r.photo && !/all rights reserved/i.test(r.photo.licence)).slice(0, 12);
}

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((now().getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return mins <= 1 ? 'Just now' : `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
}

function sourceName(url: string): string {
  if (/inaturalist\.org/.test(url)) return 'iNaturalist';
  if (/pexels\.com/.test(url)) return 'Pexels';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Source';
  }
}

function PhotoViewer() {
  const { meadowId = '', n = '1' } = useParams();
  const data = use(loadCore());
  const file = use(loadSightings(meadowId));
  const navigate = useNavigate();
  const close = useRef<HTMLButtonElement>(null);
  const meadow = data.meadows.meadows.find((m) => m.id === meadowId);
  const photos = shownPhotos(file?.records ?? []);
  const i = Math.min(Math.max(1, Number(n) || 1), Math.max(1, photos.length)) - 1;
  const r = photos[i];
  const species = r?.species ? data.species.species.find((s) => s.id === r.species) : undefined;
  const title = species?.common ?? (r?.grade === 'sample' ? 'Sample photo' : 'Plant sighting');
  useTitle(`${title} · ${meadow?.name ?? 'Photo'}`);
  const go = (k: number) => navigate(`/meadows/${meadowId}/photos/${k + 1}`, { replace: true });
  const exit = () => navigate(`/meadows/${meadowId}`, { replace: true });

  useEffect(() => {
    close.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit();
      else if (e.key === 'ArrowRight' && i < photos.length - 1) go(i + 1);
      else if (e.key === 'ArrowLeft' && i > 0) go(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!meadow || !r?.photo) return <NotFound />;
  const src = /^https?:/.test(r.photo.url) ? r.photo.url : assetUrl(r.photo.url);
  const alt = r.photo.alt ?? (species ? `${species.common} in flower` : `A photo from ${meadow.name}`);
  return (
    <div className="pv" role="dialog" aria-modal="true" aria-label={`${title}, photo ${i + 1} of ${photos.length}`}>
      <div className="pv-top">
        <IconButton ref={close} icon="x" label="Close photo" variant="glass" onClick={exit} />
        <p className="label pv-count" aria-live="polite">
          {i + 1} of {photos.length}
        </p>
        <span className="pv-spacer" />
      </div>
      <div className="pv-stage">
        <img src={src} alt={alt} className="pv-img" />
        {i > 0 && <IconButton icon="chevron-left" label="Previous photo" variant="glass" className="pv-prev" onClick={() => go(i - 1)} />}
        {i < photos.length - 1 && <IconButton icon="chevron-right" label="Next photo" variant="glass" className="pv-next" onClick={() => go(i + 1)} />}
      </div>
      <div className="pv-info">
        <h1 className="title-lg pv-title">{title}</h1>
        {species && <p className="body pv-latin">{species.latin}</p>}
        <p className="body-sm pv-meta">
          <span>
            <Icon name="map-pin" size={18} />
            At {meadow.name}
          </span>
          <span>
            <Icon name="clock" size={18} />
            {ago(r.observedAt)}
          </span>
        </p>
        <div className="pv-credit">
          <Icon name="camera" size={20} />
          <span className="pv-credit-text">
            <span className="label">
              Photo: {r.photo.credit} / {sourceName(r.url)}
            </span>
            <span className="caption">{r.photo.licence}</span>
          </span>
          <a href={r.url} target="_blank" rel="noreferrer" className="fw-iconbtn fw-iconbtn-glass" aria-label={`Open on ${sourceName(r.url)} (opens in a new tab)`}>
            <Icon name="external-link" size={22} />
          </a>
        </div>
        {photos.length > 1 && (
          <ul className="pv-thumbs" aria-label="Photos">
            {photos.map((p, k) => (
              <li key={k}>
                <Link to={`/meadows/${meadowId}/photos/${k + 1}`} replace className={cx('pv-thumb', k === i && 'is-current')} aria-current={k === i ? 'true' : undefined} aria-label={`Photo ${k + 1}`}>
                  <img src={/^https?:/.test(p.photo!.url) ? p.photo!.url : assetUrl(p.photo!.url)} alt="" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
