import { Suspense, use, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icon, StatusGlyph, type IconName } from '../ds/components.tsx';
import { hasBottomNav, hasSideNav, useLayout, type Layout } from './layout.ts';
import { Logo } from './Logo.tsx';
import { DEMO_DATE, longDate } from '../lib/dates.ts';
import { loadCore, refreshData, useDataVersion, useOnline } from '../lib/data.ts';
import { PhotoImg } from '../components/PhotoImg.tsx';
import { useSettings } from '../lib/settings.ts';
import { badgeStage, STAGE_WORD } from '../lib/bloom.ts';
import { cx } from '../lib/format.ts';
import { clearToast, useToast } from '../lib/toast.ts';
import { notePage } from '../lib/history.ts';
import { Toast } from '../components/page.tsx';
import { InstallOffer } from '../components/InstallSheet.tsx';

/** The page frame: skip link, the navigation for the window size, and the screen. */
export function Shell() {
  const layout = useLayout();
  const { pathname, search } = useLocation();
  useSlashToSearch();
  useEffect(() => {
    if (!pathname.startsWith('/feedback')) notePage(pathname + search);
  }, [pathname, search]);
  const version = useDataVersion();
  useRefreshWhenBackOnline();
  return (
    <div className={cx('shell', `layout-${layout}`, DEMO_DATE && 'has-banner')}>
      <a className="skip-link label" href="#content">
        Skip to content
      </a>
      {hasSideNav(layout) && <SideNav large={layout === 'large'} />}
      {layout === 'tablet-landscape' && <Rail />}
      <div className="shell-main">
        {DEMO_DATE && <DemoBanner />}
        <main id="content" tabIndex={-1}>
          <Outlet key={version} />
        </main>
      </div>
      {hasBottomNav(layout) && <BottomNav layout={layout} />}
      <ToastHost />
      <InstallOffer />
    </div>
  );
}

/** Toasts a screen leaves behind as it moves on, such as "Thanks. Your feedback is on its way". */
function ToastHost() {
  const t = useToast();
  if (!t) return null;
  return <Toast key={t.id} text={t.text} {...(t.undo ? { onUndo: t.undo } : {})} onDone={clearToast} />;
}

function DemoBanner() {
  const text = `Preview data for ${longDate(DEMO_DATE!)}, ${DEMO_DATE!.slice(0, 4)}. Notices, weather, and the flowers and photos at the nine meadows the designs show are samples from the designs; the rest is real.`;
  return (
    <aside className="demo-banner caption" aria-label="About this preview" title={text}>
      {text}
    </aside>
  );
}

/** Coming back online fetches the latest bloom status and redraws the page (build spec: States, Offline). */
function useRefreshWhenBackOnline() {
  const online = useOnline();
  const was = useRef(online);
  useEffect(() => {
    if (online && !was.current) refreshData();
    was.current = online;
  }, [online]);
}

/** `/` focuses search, from anywhere but a text field (build spec: Keys). */
function useSlashToSearch() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      navigate('/search');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}

type Section = 'discover' | 'map' | 'saved' | 'settings' | 'search' | null;

/** Which destination a page belongs to, so its nav item stays lit on the pages under it. */
function sectionOf(pathname: string, layout: Layout): Section {
  if (pathname === '/map') return layout === 'phone' || layout === 'tablet' ? 'map' : 'discover';
  if (pathname === '/saved' || pathname === '/plan') return 'saved';
  if (pathname === '/search') return 'search';
  if (/^\/(settings|about|feedback)(\/|$)/.test(pathname)) return 'settings';
  if (pathname === '/' || /^\/(peak-now|coming|meadows|trails|flowers)(\/|$)/.test(pathname)) return 'discover';
  return null;
}

function useSection(): Section {
  const { pathname } = useLocation();
  return sectionOf(pathname, useLayout());
}

function SideLink({ to, icon, label, on }: { to: string; icon: IconName; label: string; on: boolean }) {
  return (
    <Link to={to} className={cx('sidenav-link', on && 'is-active')} aria-current={on ? 'page' : undefined}>
      <Icon name={icon} size={22} />
      <span className="grow">{label}</span>
    </Link>
  );
}

function SideNav({ large }: { large: boolean }) {
  const section = useSection();
  return (
    <nav className="sidenav" aria-label="Main">
      <div className="sidenav-in">
        <Link to="/" className="sidenav-logo" aria-label="Fireweed, Discover">
          <Logo height={24} />
        </Link>
        <Link to="/search" className={cx('sidenav-search body-sm', section === 'search' && 'is-active')} aria-current={section === 'search' ? 'page' : undefined}>
          <Icon name="search" size={20} />
          <span className="grow">Search</span>
          <kbd className="caption" aria-label="Shortcut: slash">
            /
          </kbd>
        </Link>
        <div className="sidenav-links">
          <SideLink to="/" icon="compass" label="Discover" on={section === 'discover'} />
          <SideLink to="/saved" icon="bookmark" label="Saved" on={section === 'saved'} />
        </div>
        {large && (
          <Suspense fallback={null}>
            <SavedMeadows />
          </Suspense>
        )}
        <div className="grow sidenav-spacer" />
        <div className="sidenav-foot">
          <SideLink to="/settings" icon="settings" label="Settings" on={section === 'settings'} />
        </div>
      </div>
    </nav>
  );
}

/** Large screens list saved meadows under the nav, each with its stage. */
function SavedMeadows() {
  const data = use(loadCore());
  const settings = useSettings();
  const saved = settings.saved
    .map((id) => data.meadows.meadows.find((m) => m.id === id))
    .filter((m) => m != null)
    .slice(0, 6);
  return (
    <div className="sidenav-saved">
      <span className="sidenav-saved-title caption">Saved meadows</span>
      {saved.length === 0 ? (
        <p className="caption fw-muted sidenav-saved-empty">Save a meadow with the bookmark on its page.</p>
      ) : (
        <ul>
          {saved.map((m) => {
            const st = data.status.meadows[m.id];
            const stage = st ? badgeStage(st.stage) : 'not-yet';
            return (
              <li key={m.id}>
                <NavLink to={`/meadows/${m.id}`} className={({ isActive }) => cx('sidenav-saved-item', isActive && 'is-active')}>
                  {m.photo ? <PhotoImg file={m.photo.file} size="thumb" alt="" /> : <span className="thumb-ph" aria-hidden="true" />}
                  <span className="sidenav-saved-text">
                    <span className="sidenav-saved-name">{m.name}</span>
                    <span className={cx('sidenav-saved-stage caption', `fw-pin-${stage}`)}>
                      <StatusGlyph status={stage} size={12} />
                      <span>{STAGE_WORD[stage]}</span>
                    </span>
                  </span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Rail() {
  const section = useSection();
  const items: [string, string, IconName, Section][] = [
    ['/', 'Discover', 'compass', 'discover'],
    ['/saved', 'Saved', 'bookmark', 'saved'],
    ['/settings', 'Settings', 'settings', 'settings'],
  ];
  return (
    <nav className="rail" aria-label="Main">
      <div className="rail-in">
        <Link to="/" className="rail-logo" aria-label="Fireweed, Discover">
          <Logo kind="symbol" height={22} />
        </Link>
        {items.map(([to, label, icon, sec]) => (
          <Link key={to} to={to} className={cx('rail-link', section === sec && 'is-active')} aria-current={section === sec ? 'page' : undefined}>
            <span className="rail-icon">
              <Icon name={icon} size={22} />
            </span>
            <span className="rail-label">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

function BottomNav({ layout }: { layout: Layout }) {
  const section = useSection();
  const items: [string, string, IconName, Section][] = [
    ['/', 'Discover', 'compass', 'discover'],
    ['/map', 'Map', 'map', 'map'],
    ['/saved', 'Saved', 'bookmark', 'saved'],
    ['/settings', 'Settings', 'settings', 'settings'],
  ];
  return (
    <nav className={cx('fw-nav', 'bottomnav', `bottomnav-${layout}`)} aria-label="Main">
      {items.map(([to, label, icon, sec]) => (
        <Link key={to} to={to} aria-current={section === sec ? 'page' : undefined}>
          <Icon name={icon} size={22} />
          <span className="micro">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
