import { createBrowserRouter, createHashRouter } from 'react-router';
import { Shell } from './app/Shell.tsx';
import { NotFound, RouteError } from './app/Placeholder.tsx';
import { Discover } from './screens/discover/Discover.tsx';
import { MapScreen } from './screens/discover/MapScreen.tsx';
import { MeadowPage } from './screens/meadow/MeadowPage.tsx';
import { PlanVisit } from './screens/plan/PlanVisit.tsx';
import { ComingPage, PeakNowPage } from './screens/lists/Lists.tsx';
import { PlanTripPage, SavedPage } from './screens/saved/Saved.tsx';
import { FeedbackPage, SettingsPage, SettingsSubPage } from './screens/settings/Settings.tsx';
import { AboutPage } from './screens/about/About.tsx';
import { SearchPage } from './screens/search/Search.tsx';
import { FlowerPage } from './screens/flower/Flower.tsx';
import { TrailPage, TrailsPage } from './screens/trail/Trail.tsx';
import { DirectionsPage, FlowersAllPage, SightingsPage, WhyPage } from './screens/meadow/subpages.tsx';
import { PhotoViewerPage } from './screens/meadow/PhotoViewer.tsx';
import { WelcomePage } from './screens/welcome/Welcome.tsx';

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
      children: [
        {
          // Errors inside a page show within the frame, so the navigation stays.
          errorElement: <RouteError />,
          children: [
            { index: true, element: <Discover /> },
            { path: 'map', element: <MapScreen /> },
            {
              path: 'meadows/:meadowId',
              element: <MeadowPage />,
              children: [{ path: 'plan', element: <PlanVisit /> }],
            },
            { path: 'meadows/:meadowId/why', element: <WhyPage /> },
            { path: 'meadows/:meadowId/sightings', element: <SightingsPage /> },
            { path: 'meadows/:meadowId/flowers', element: <FlowersAllPage /> },
            { path: 'meadows/:meadowId/directions', element: <DirectionsPage /> },
            { path: 'meadows/:meadowId/trails', element: <TrailsPage /> },
            { path: 'meadows/:meadowId/photos/:n', element: <PhotoViewerPage /> },
            { path: 'peak-now', element: <PeakNowPage /> },
            { path: 'coming', element: <ComingPage /> },
            { path: 'search', element: <SearchPage /> },
            { path: 'plan', element: <PlanTripPage /> },
            { path: 'trails/:trailId', element: <TrailPage /> },
            { path: 'flowers/:speciesId', element: <FlowerPage /> },
            { path: 'saved', element: <SavedPage /> },
            { path: 'settings', element: <SettingsPage /> },
            { path: 'settings/:page', element: <SettingsSubPage /> },
            { path: 'about/:page', element: <AboutPage /> },
            { path: 'feedback', element: <FeedbackPage /> },
            { path: 'welcome', element: <WelcomePage /> },
            { path: '*', element: <NotFound /> },
          ],
        },
      ],
    },
  ],
  // Paths sit under the site's base (/fireweed/ on GitHub Pages); hash routes start at the hash, whatever the base.
  { basename: import.meta.env.VITE_TARGET === 'artifact' ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);
