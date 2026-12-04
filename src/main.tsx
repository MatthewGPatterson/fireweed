import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
// Global styles first, so each screen's stylesheet comes after them in the cascade.
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/type.css';
import './ds/ds.css';
import './styles/app.css';
import { router } from './router.tsx';
import { applyAccessibility, applyAppearance, getSettings } from './lib/settings.ts';
import { warmData } from './lib/data.ts';
import { registerSW } from 'virtual:pwa-register';

applyAppearance(getSettings().appearance);
applyAccessibility(getSettings());
// Settings that follow the device update when the device's own setting changes.
for (const q of ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)']) {
  window.matchMedia?.(q).addEventListener?.('change', () => applyAccessibility(getSettings()));
}

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

// Draw the first page once its data has been read, so it appears whole: a page that starts as a loading state is held
// back by React for 300 ms after it. index.html asked for the data before this code arrived, so the wait is usually
// only for reading the JSON, and never longer than a fifth of a second.
Promise.race([warmData(location.pathname + location.hash), new Promise((done) => setTimeout(done, 200))]).then(render, render);

// The service worker keeps the app and the last bloom data on the device, and updates itself on the next visit.
// Not in a Claude artifact, whose sandboxed frame refuses service workers.
if (import.meta.env.PROD && import.meta.env.VITE_TARGET !== 'artifact' && 'serviceWorker' in navigator) registerSW({ immediate: true });
