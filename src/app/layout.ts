import { useSyncExternalStore } from 'react';

/** The five layouts, by window width (build spec: Layout and breakpoints). */
export type Layout = 'phone' | 'tablet' | 'tablet-landscape' | 'desktop' | 'large';

const QUERIES: [Layout, string][] = [
  ['large', '(min-width: 1680px)'],
  ['desktop', '(min-width: 1200px)'],
  ['tablet-landscape', '(min-width: 1024px)'],
  ['tablet', '(min-width: 600px)'],
];

function current(): Layout {
  if (typeof window === 'undefined' || !window.matchMedia) return 'desktop';
  for (const [layout, q] of QUERIES) if (window.matchMedia(q).matches) return layout;
  return 'phone';
}

function subscribe(cb: () => void): () => void {
  const lists = QUERIES.map(([, q]) => window.matchMedia(q));
  lists.forEach((l) => l.addEventListener('change', cb));
  return () => lists.forEach((l) => l.removeEventListener('change', cb));
}

export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, current, () => 'desktop' as Layout);
}

/** Phone and tablet portrait use the floating bottom nav and a separate Map tab. */
export function hasBottomNav(l: Layout): boolean {
  return l === 'phone' || l === 'tablet';
}

/** Desktop and large screens use the side nav. */
export function hasSideNav(l: Layout): boolean {
  return l === 'desktop' || l === 'large';
}
