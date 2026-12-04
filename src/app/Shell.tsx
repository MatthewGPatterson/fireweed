import { Suspense, use, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icon, StatusGlyph, type IconName } from '../ds/components.tsx';
import { hasBottomNav, hasSideNav, useLayout, type Layout } from './layout.ts';
import { Logo } from './Logo.tsx';
import { DEMO_DATE, longDate } from '../lib/dates.ts';
import { loadCore, photoUrl } from '../lib/data.ts';
import { useSettings } from '../lib/settings.ts';
import { badgeStage, STAGE_WORD } from '../lib/bloom.ts';
import { cx } from '../lib/format.ts';

/** The page frame: skip link, the navigation for the window size, and the screen. */
export function Shell() {
  const layout = useLayout();
  useSlashToSearch();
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
          <Outlet />
        </main>
      </div>
      {hasBottomNav(layout) && <BottomNav layout={layout} />}
    </div>
  );
}

function DemoBanner() {
  const text = `Preview data for ${longDate(DEMO_DATE!)}, ${DEMO_DATE!.slice(0, 4)}. Stages, drive times and people counts are real; flowers, photos, notices and weather are samples from the designs.`;
  return (
    <p className="demo-banner caption" title={text}>
      {text}
    </p>
  );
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

function navClass({ isActive }: { isActive: boolean }) {
  return cx('sidenav-link', isActive && 'is-active');
}

function SideNav({ large }: { large: boolean }) {
  return (
    <nav className="sidenav" aria-label="Main">
      <div className="sidenav-in">
        <Link to="/" className="sidenav-logo" aria-label="Fireweed, Discover">
          <Logo height={24} />
        </Link>
        <Link to="/search" className="sidenav-search body-sm">
          <Icon name="search" size={20} />
          <span className="grow">Search</span>
          <kbd className="caption" aria-label="Shortcut: slash">
            /
          </kbd>
        </Link>
        <div className="sidenav-links">
          <NavLink to="/" end className={navClass}>
            <Icon name="compass" size={22} />
            <span className="grow">Discover</span>
          </NavLink>
          <NavLink to="/saved" className={navClass}>
            <Icon name="bookmark" size={22} />
            <span className="grow">Saved</span>
          </NavLink>
        </div>
        {large && (
          <Suspense fallback={null}>
            <SavedMeadows />
          </Suspense>
        )}
        <div className="grow sidenav-spacer" />
        <div className="sidenav-foot">
          <NavLink to="/settings" className={navClass}>
            <Icon name="settings" size={22} />
            <span className="grow">Settings</span>
          </NavLink>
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
                  {m.photo ? <img src={photoUrl(m.photo.file)} alt="" /> : <span className="thumb-ph" aria-hidden="true" />}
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
  const items: [string, string, IconName][] = [
    ['/', 'Discover', 'compass'],
    ['/saved', 'Saved', 'bookmark'],
    ['/settings', 'Settings', 'settings'],
  ];
  return (
    <nav className="rail" aria-label="Main">
      <div className="rail-in">
        <Link to="/" className="rail-logo" aria-label="Fireweed, Discover">
          <Logo kind="symbol" height={22} />
        </Link>
        {items.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('rail-link', isActive && 'is-active')}>
            <span className="rail-icon">
              <Icon name={icon} size={22} />
            </span>
            <span className="rail-label">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function BottomNav({ layout }: { layout: Layout }) {
  const { pathname } = useLocation();
  const ref = useRef<HTMLElement>(null);
  const items: [string, string, IconName][] = [
    ['/', 'Discover', 'compass'],
    ['/map', 'Map', 'map'],
    ['/saved', 'Saved', 'bookmark'],
    ['/settings', 'Settings', 'settings'],
  ];
  const active = (to: string) => (to === '/' ? pathname === '/' || pathname.startsWith('/meadows') : pathname.startsWith(to));
  return (
    <nav ref={ref} className={cx('fw-nav', 'bottomnav', `bottomnav-${layout}`)} aria-label="Main">
      {items.map(([to, label, icon]) => (
        <Link key={to} to={to} aria-current={active(to) ? 'page' : undefined}>
          <Icon name={icon} size={22} />
          <span className="micro">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
