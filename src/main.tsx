import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './router.tsx';
import { applyAppearance, getSettings } from './lib/settings.ts';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/type.css';
import './ds/ds.css';
import './styles/app.css';

applyAppearance(getSettings().appearance);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
