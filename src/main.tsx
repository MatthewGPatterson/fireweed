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
import { registerSW } from 'virtual:pwa-register';

applyAppearance(getSettings().appearance);
applyAccessibility(getSettings());
// Settings that follow the device update when the device's own setting changes.
for (const q of ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)']) {
  window.matchMedia?.(q).addEventListener?.('change', () => applyAccessibility(getSettings()));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

// The service worker keeps the app and the last bloom data on the device, and updates itself on the next visit.
// Not in a Claude artifact, whose sandboxed frame refuses service workers.
if (import.meta.env.PROD && import.meta.env.VITE_TARGET !== 'artifact' && 'serviceWorker' in navigator) registerSW({ immediate: true });
