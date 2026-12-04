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
