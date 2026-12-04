import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { Button } from '../ds/components.tsx';
import { DataError, resetData } from '../lib/data.ts';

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

/** Couldn't load: says what failed and offers Try again (build spec: States, LoadError). */
export function RouteError() {
  const error = useRouteError();
  const offline = error instanceof DataError && error.offline;
  const title = isRouteErrorResponse(error) && error.status === 404 ? 'Nothing here' : offline ? "You're offline" : "Couldn't load this page";
  return (
    <section className="page-narrow placeholder">
      <h1 className="title-lg">{title}</h1>
      <p className="body muted">{offline ? 'Fireweed will try again once you are back online.' : 'Something went wrong while loading Fireweed.'}</p>
      <Button
        variant="secondary"
        icon="refresh-cw"
        onClick={() => {
          resetData();
          window.location.reload();
        }}
      >
        Try again
      </Button>
    </section>
  );
}
