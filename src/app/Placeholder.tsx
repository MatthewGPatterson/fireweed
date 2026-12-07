import { useEffect } from 'react';
import { Link, isRouteErrorResponse, useLocation, useRouteError } from 'react-router';
import { Button, Icon } from '../ds/components.tsx';
import { DataError, refreshData } from '../lib/data.ts';
import '../components/components.css';

export function NotFound() {
  return (
    <section className="page-narrow placeholder">
      <h1 className="title-lg">Nothing here</h1>
      <p className="body muted">This address doesn’t match a page in Fireweed.</p>
      <Link to="/" className="fw-btn fw-btn-secondary label">
        <span>Go to Discover</span>
      </Link>
    </section>
  );
}

/** True unless the page reloaded for this in the last 10 seconds; then Try again is left to the person. */
function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem('fireweed.reloaded') ?? 0);
    if (Date.now() - last < 10_000) return false;
    sessionStorage.setItem('fireweed.reloaded', String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/** Couldn't load: says what failed and offers Try again (build spec: States, LoadError). Shows inside the frame. */
export function RouteError() {
  const error = useRouteError();
  const { pathname } = useLocation();
  const offline = (error instanceof DataError && error.offline) || (typeof navigator !== 'undefined' && !navigator.onLine);
  // A screen's code that failed to download (offline before it was ever opened). The browser remembers a failed
  // module, so only reloading the page fetches it again: Try again does, and so does coming back online.
  const code = error instanceof Error && /Unable to preload CSS|dynamically imported module|Importing a module script failed/i.test(error.message);
  const retry = code ? () => window.location.reload() : () => refreshData();
  useEffect(() => {
    if (!code) return;
    if (navigator.onLine) {
      // Online already (back from offline, or a release replaced the code): reload once, not in a loop.
      if (reloadOnce()) window.location.reload();
      return;
    }
    const back = () => window.location.reload();
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, [code]);
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  const meadow = pathname.startsWith('/meadows/');
  const title = meadow ? 'Couldn’t load this meadow.' : offline ? 'You’re offline.' : 'Couldn’t load this page.';
  const sub = offline || meadow ? 'Check your connection.' : 'Something went wrong on our side.';
  return (
    <section className="page-narrow placeholder load-error" role="alert">
      <span className="empty-state-icon" aria-hidden="true">
        <Icon name="cloud-off" size={28} />
      </span>
      <h1 className="page-title">
        <span>{title}</span>
        <span className="page-title-sub">{sub}</span>
      </h1>
      <p className="body muted">{offline ? 'Fireweed tries again by itself once you’re back online.' : 'Try again in a moment. If it keeps happening, tell us in Send feedback.'}</p>
      <Button variant="primary" size="lg" icon="refresh-cw" onClick={retry}>
        Try again
      </Button>
    </section>
  );
}
