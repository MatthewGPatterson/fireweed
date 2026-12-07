import { createBrowserRouter, createHashRouter } from 'react-router';
import { Shell } from './app/Shell.tsx';
import { NotFound, RouteError } from './app/Placeholder.tsx';
import type { ComponentType } from 'react';
import { Discover } from './screens/discover/Discover.tsx';
import { MeadowPage } from './screens/meadow/MeadowPage.tsx';
import { PlanVisit } from './screens/plan/PlanVisit.tsx';

/**
 * Discover and the meadow page, where most visits start, come with the app. Every other screen loads the first time
 * it's opened, as a chunk of its own, so the first page needs less code before it can draw.
 */
function screen<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] });
}
const lists = () => import('./screens/lists/Lists.tsx');
const saved = () => import('./screens/saved/Saved.tsx');
const settings = () => import('./screens/settings/Settings.tsx');
const trail = () => import('./screens/trail/Trail.tsx');
const subpages = () => import('./screens/meadow/subpages.tsx');

/**
 * Routes from the build spec's "Screens and routes". Panels, menus and dialogs have no route of their own.
 * Built as a Claude artifact (VITE_TARGET=artifact), the app routes on the hash: the artifact is served under a path
 * of its own and its frame keeps only the hash.
 */
const createRouter = import.meta.env.VITE_TARGET === 'artifact' ? createHashRouter : createBrowserRouter;

export const router = createRouter(
  [
    {
      path: '/',
      element: <Shell />,
      errorElement: <RouteError />,
      // While a separately loaded screen's code arrives on the first visit: the page's own background, marked busy.
      hydrateFallbackElement: <div className="page" aria-busy="true" />,
      children: [
        {
          // Errors inside a page show within the frame, so the navigation stays.
          errorElement: <RouteError />,
          children: [
            { index: true, element: <Discover /> },
            { path: 'map', lazy: screen(() => import('./screens/discover/MapScreen.tsx'), 'MapScreen') },
            {
              path: 'meadows/:meadowId',
              element: <MeadowPage />,
              children: [{ path: 'plan', element: <PlanVisit /> }],
            },
            { path: 'meadows/:meadowId/why', lazy: screen(subpages, 'WhyPage') },
            { path: 'meadows/:meadowId/sightings', lazy: screen(subpages, 'SightingsPage') },
            { path: 'meadows/:meadowId/flowers', lazy: screen(subpages, 'FlowersAllPage') },
            { path: 'meadows/:meadowId/directions', lazy: screen(subpages, 'DirectionsPage') },
            { path: 'meadows/:meadowId/trails', lazy: screen(trail, 'TrailsPage') },
            { path: 'meadows/:meadowId/photos/:n', lazy: screen(() => import('./screens/meadow/PhotoViewer.tsx'), 'PhotoViewerPage') },
            { path: 'peak-now', lazy: screen(lists, 'PeakNowPage') },
            { path: 'coming', lazy: screen(lists, 'ComingPage') },
            { path: 'search', lazy: screen(() => import('./screens/search/Search.tsx'), 'SearchPage') },
            { path: 'plan', lazy: screen(saved, 'PlanTripPage') },
            { path: 'trails/:trailId', lazy: screen(trail, 'TrailPage') },
            { path: 'flowers/:speciesId', lazy: screen(() => import('./screens/flower/Flower.tsx'), 'FlowerPage') },
            { path: 'saved', lazy: screen(saved, 'SavedPage') },
            { path: 'settings', lazy: screen(settings, 'SettingsPage') },
            { path: 'settings/:page', lazy: screen(settings, 'SettingsSubPage') },
            { path: 'about/:page', lazy: screen(() => import('./screens/about/About.tsx'), 'AboutPage') },
            { path: 'feedback', lazy: screen(settings, 'FeedbackPage') },
            { path: 'welcome', lazy: screen(() => import('./screens/welcome/Welcome.tsx'), 'WelcomePage') },
            { path: '*', element: <NotFound /> },
          ],
        },
      ],
    },
  ],
  // Paths sit under the site's base (/fireweed/ on GitHub Pages); hash routes start at the hash, whatever the base.
  { basename: import.meta.env.VITE_TARGET === 'artifact' ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);
