import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

/** The theme in effect: data-theme on <html> when Settings picked one, otherwise the device's setting. */
function current(): Theme {
  const set = document.documentElement.getAttribute('data-theme');
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function subscribe(cb: () => void): () => void {
  const mq = window.matchMedia?.('(prefers-color-scheme: light)');
  mq?.addEventListener('change', cb);
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    mq?.removeEventListener('change', cb);
    mo.disconnect();
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, () => 'dark');
}
