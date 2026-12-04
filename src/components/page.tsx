/** Page furniture: the back button, two-part titles, footnotes and the toast. */
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Icon, IconButton, type IconName } from '../ds/components.tsx';
import { cx } from '../lib/format.ts';
import './components.css';

/** Sets the tab title while a page is open. */
export function useTitle(title: string, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    document.title = `${title} · Fireweed`;
    return () => {
      document.title = 'Fireweed';
    };
  }, [title, enabled]);
}

/** Goes back when there is somewhere to go back to in Fireweed, else to `fallback`. */
export function useBack(fallback = '/'): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => (location.key !== 'default' ? navigate(-1) : navigate(fallback));
}

export function BackButton({ fallback = '/', className }: { fallback?: string; className?: string }) {
  const back = useBack(fallback);
  return <IconButton icon="chevron-left" label="Back" variant="surface" className={cx('back-button', className)} onClick={back} />;
}

/** "Peak now." in ink, "Five meadows this weekend." muted underneath. */
export function PageTitle({ title, sub, id, className }: { title: string; sub?: string; id?: string; className?: string }) {
  return (
    <h1 className={cx('page-title', className)} id={id}>
      <span>{title}</span>
      {sub && <span className="page-title-sub">{sub}</span>}
    </h1>
  );
}

export function Footnote({ children, icon = 'info' }: { children: ReactNode; icon?: 'info' | 'circle-help' }) {
  return (
    <p className="footnote caption">
      <Icon name={icon} size={16} />
      <span>{children}</span>
    </p>
  );
}

/** "Saved to your meadows" with Undo, for about 6 seconds (build spec: Save). */
export function Toast({ text, onUndo, onDone, link }: { text: string; onUndo?: () => void; onDone: () => void; link?: { to: string; label: string } }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => done.current(), 6000);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <div className="toast body-sm" role="status">
      <span>{text}</span>
      {onUndo && (
        <button
          type="button"
          className="label toast-undo"
          onClick={() => {
            onUndo();
            onDone();
          }}
        >
          Undo
        </button>
      )}
      {link && (
        <Link to={link.to} className="sr-only">
          {link.label}
        </Link>
      )}
    </div>
  );
}

/** A link that looks like a button, for actions that go to another page. */
export function ButtonLink({
  to,
  icon,
  variant = 'outline',
  size = 'md',
  block,
  className,
  children,
}: {
  to: string;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'glass' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={cx('fw-btn', `fw-btn-${variant}`, size !== 'md' && `fw-btn-${size}`, block && 'fw-btn-block', 'label', className)}>
      {icon && <Icon name={icon} size={size === 'sm' ? 18 : 20} />}
      <span>{children}</span>
    </Link>
  );
}
