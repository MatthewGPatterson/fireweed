import { Link, isRouteErrorResponse, useLocation, useRouteError } from 'react-router';
import { Button, Icon } from '../ds/components.tsx';
import { DataError, refreshData } from '../lib/data.ts';
import '../components/components.css';

/** A screen from the build spec that isn't built yet. */
export function Placeholder({ title }: { title: string }) {
  return (
    <section className="page-narrow placeholder">
      <h1 className="title-lg">{title}</h1>
      <p className="body muted">This screen comes in the next development pass. Discover, the meadow pages and Plan a visit work now.</p>
      <Link to="/" className="fw-btn fw-btn-secondary label">
        <span>Back to Discover</span>
      </Link>
    </section>
  );
}

export function NotFound() {
  return (
    <section className="page-narrow placeholder">
      <h1 className="title-lg">Nothing here</h1>
      <p className="body muted">This address doesn't match a page in Fireweed.</p>
      <Link to="/" className="fw-btn fw-btn-secondary label">
        <span>Go to Discover</span>
      </Link>
    </section>
  );
}

/** Couldn't load: says what failed and offers Try again (build spec: States, LoadError). Shows inside the frame. */
export function RouteError() {
  const error = useRouteError();
  const { pathname } = useLocation();
  const offline = (error instanceof DataError && error.offline) || (typeof navigator !== 'undefined' && !navigator.onLine);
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
      <Button variant="primary" size="lg" icon="refresh-cw" onClick={() => refreshData()}>
        Try again
      </Button>
    </section>
  );
}
