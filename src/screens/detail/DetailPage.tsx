/**
 * The photo-led layout flower, trail and trail-list pages share with the meadow page: the photo on top (phone,
 * tablet), in a column on the left (tablet landscape) or a panel on the right (desktop, large), and the sections in
 * columns beside or below it. Styles come from the meadow page.
 */
import type { ReactNode } from 'react';
import { IconButton } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { useBack } from '../../components/page.tsx';
import { cx } from '../../lib/format.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import '../meadow/meadow.css';
import './detail.css';

export interface DetailPhoto {
  /** A file in public/photos, or null for the placeholder. */
  file: string | null;
  alt: string;
}

export function DetailPage({
  label,
  photo,
  badge,
  eyebrow,
  overline,
  title,
  sub,
  headerActions,
  phoneActions,
  topActions,
  backTo,
  className,
  children,
}: {
  label: string;
  photo: DetailPhoto;
  badge?: ReactNode;
  /** Above the title: "Erigeron peregrinus", "Meadows in the Sky · Summit trails · Easy". */
  eyebrow?: ReactNode;
  /** Above the eyebrow, on the photo's top line of text. */
  overline?: ReactNode;
  title: string;
  sub?: ReactNode;
  /** Buttons in the photo panel on tablet landscape and wider. */
  headerActions?: ReactNode;
  /** The floating action bar on phone. */
  phoneActions?: ReactNode;
  /** Extra buttons beside Back, such as Save. */
  topActions?: ReactNode;
  backTo: string;
  className?: string;
  children: ReactNode;
}) {
  const layout = useLayout();
  const back = useBack(backTo);
  const wide = layout === 'desktop' || layout === 'large' || layout === 'tablet-landscape';
  return (
    <article className={cx('m-page detail-page', `is-${layout}`, phoneActions != null && 'has-actionbar', className)} aria-label={label}>
      <header className="m-photo">
        {photo.file ? <PhotoImg className="m-photo-img" file={photo.file} size="hero" alt={photo.alt} fetchPriority="high" /> : <span className="m-photo-img thumb-ph" aria-hidden="true" />}
        <span className="m-photo-scrim" aria-hidden="true" />
        <div className="m-photo-top">
          <IconButton icon="chevron-left" label="Back" onClick={back} />
          <span className="grow" />
          {topActions}
        </div>
        <div className="m-photo-body">
          {badge}
          {overline && <p className="caption detail-overline">{overline}</p>}
          {eyebrow && <p className="caption m-photo-park">{eyebrow}</p>}
          <h1 className="m-photo-name detail-title">{title}</h1>
          {sub && <p className="body-sm m-photo-drive">{sub}</p>}
          {wide && headerActions}
        </div>
      </header>
      <div className="m-content">
        <div className="m-columns">{children}</div>
      </div>
      {layout === 'phone' && phoneActions && <div className="m-actionbar">{phoneActions}</div>}
    </article>
  );
}
