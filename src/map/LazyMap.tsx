import { lazy, Suspense } from 'react';
import type { MeadowMapProps } from './MeadowMap.tsx';

/** MapLibre is most of the app's code, so it loads only where a map shows. */
const Impl = lazy(() => import('./MeadowMap.tsx').then((m) => ({ default: m.MeadowMap })));

export function MeadowMap(props: MeadowMapProps) {
  return (
    <Suspense fallback={<div className="meadow-map" aria-busy="true" aria-label="Loading the map" />}>
      <Impl {...props} />
    </Suspense>
  );
}
