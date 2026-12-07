/**
 * Settings: preferences kept on the device. Phone opens each preference as a page; wider windows open it as a dialog
 * over the Settings list. Accessibility is a page at every size.
 */
import { Suspense, use, useEffect, useId, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Icon, IconButton, StatusGlyph } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { NotFound } from '../../app/Placeholder.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { BackButton, PageTitle, useBack, useTitle } from '../../components/page.tsx';
import { loadCore, type CoreData } from '../../lib/data.ts';
import { homeArea, nearLabel } from '../../lib/derive.ts';
import {
  ANY_DRIVE,
  boldMapLabels,
  deviceReducesMotion,
  setSetting,
  strongOutlines,
  useSettings,
  type Appearance,
  type Motion,
  type Settings,
  type Units,
} from '../../lib/settings.ts';
import { STAGE_WORD } from '../../lib/bloom.ts';
import { cx, driveTime, withinDrive } from '../../lib/format.ts';
import { Group, InfoRow, LinkList, NoteCard, RadioList, SwitchRow } from './controls.tsx';
import { FeedbackForm } from '../feedback/Feedback.tsx';
import './settings.css';

export const VERSION = 'Fireweed 1.0';

/** "Up to 8 h", or "Any distance". */
export function driveLimit(maxDrive: number): string {
  return maxDrive >= ANY_DRIVE ? 'Any distance' : `Up to ${driveTime(maxDrive)}`;
}

const APPEARANCE: Record<Appearance, string> = { device: 'Match my device', light: 'Light', dark: 'Dark' };

function accessibilitySummary(s: Settings): string {
  return s.motion === 'device' && s.boldLabels == null && s.strongOutlines == null ? 'Matches device' : 'Your choices';
}

export function SettingsPage() {
  return (
    <Suspense fallback={<div className="page" aria-busy="true" />}>
      <SettingsHome />
    </Suspense>
  );
}

/** /settings/:page */
export function SettingsSubPage() {
  const { page = '' } = useParams();
  return (
    <Suspense fallback={<div className="page" aria-busy="true" />}>
      <SubPage page={page} />
    </Suspense>
  );
}

/** /feedback: a page on phone, a dialog over Settings wider. */
export function FeedbackPage() {
  return (
    <Suspense fallback={<div className="page" aria-busy="true" />}>
      <SubPage page="feedback" />
    </Suspense>
  );
}

function SettingsHome({ quiet }: { quiet?: boolean }) {
  const data = use(loadCore());
  const s = useSettings();
  const layout = useLayout();
  useTitle('Settings', !quiet);
  const area = homeArea(data, s);
  const prefs = (
    <Group title="Preferences" id="set-prefs">
      <LinkList
        rows={[
          { to: '/settings/home-area', icon: 'map-pin', label: 'Home area', value: s.homeAreaFrom === 'location' ? 'My location' : nearLabel(area) },
          { to: '/settings/drive-time', icon: 'car', label: 'Drive time', value: driveLimit(s.maxDrive) },
          { to: '/settings/units', icon: 'ruler', label: 'Units', value: s.units === 'metric' ? 'Metric' : 'Imperial' },
          { to: '/settings/appearance', icon: 'sun', label: 'Appearance', value: APPEARANCE[s.appearance] },
          { to: '/settings/accessibility', icon: 'person-standing', label: 'Accessibility', value: accessibilitySummary(s) },
        ]}
      />
    </Group>
  );
  const about = (
    <Group title="About" id="set-about">
      <LinkList
        rows={[
          { to: '/about/privacy', icon: 'shield', label: 'About and privacy' },
          { to: '/about/how-bloom-works', icon: 'circle-help', label: 'How bloom status works' },
          { to: '/feedback', icon: 'message-square', label: 'Send feedback' },
        ]}
      />
    </Group>
  );
  const phone = layout === 'phone';
  return (
    <div className={cx('page set-page', `is-${layout}`)} aria-hidden={quiet || undefined}>
      <div className="set-wrap">
        <div className="set-intro">
          <PageTitle title="Settings." sub="They stay on this device." className={phone ? 'is-phone' : undefined} />
        </div>
        <div className="set-body">
          {phone ? (
            <>
              {prefs}
              {about}
            </>
          ) : (
            <>
              {about}
              {prefs}
            </>
          )}
          <p className="caption muted set-foot">{VERSION} · Bloom data from iNaturalist</p>
        </div>
      </div>
    </div>
  );
}

interface Panel {
  title: string;
  sub: string;
  body: ReactNode;
}

function SubPage({ page }: { page: string }) {
  const data = use(loadCore());
  const s = useSettings();
  const layout = useLayout();
  if (page === 'accessibility') return <AccessibilityPage s={s} />;
  const panel = panelFor(page, data, s);
  if (!panel) return <NotFound />;
  if (layout === 'phone') return <PanelPage panel={panel} />;
  return (
    <>
      <SettingsHome quiet />
      <PanelDialog panel={panel} back={page === 'feedback'} />
    </>
  );
}

function panelFor(page: string, data: CoreData, s: Settings): Panel | null {
  switch (page) {
    case 'home-area':
      return { title: 'Home area', sub: 'Where you head out from.', body: <HomeAreaBody data={data} s={s} /> };
    case 'drive-time':
      return { title: 'Drive time', sub: 'How far you’ll go.', body: <DriveTimeBody data={data} s={s} /> };
    case 'units':
      return { title: 'Units', sub: 'For distance and height.', body: <UnitsBody s={s} /> };
    case 'appearance':
      return { title: 'Appearance', sub: 'Light or dark.', body: <AppearanceBody s={s} /> };
    case 'feedback':
      return { title: 'Send feedback', sub: 'We read every note.', body: <FeedbackForm data={data} /> };
    default:
      return null;
  }
}

function PanelPage({ panel }: { panel: Panel }) {
  useTitle(panel.title);
  return (
    <div className="page set-page set-sub is-phone">
      <BackButton fallback="/settings" />
      <PageTitle title={`${panel.title}.`} sub={panel.sub} className="is-phone" />
      <div className="set-sub-body">{panel.body}</div>
    </div>
  );
}

/** Closing a preference returns to Settings; closing feedback goes back to wherever it was opened from. */
function PanelDialog({ panel, back }: { panel: Panel; back: boolean }) {
  const navigate = useNavigate();
  const goBack = useBack('/settings');
  const titleId = useId();
  useTitle(panel.title);
  const close = back ? goBack : () => navigate('/settings', { replace: true });
  return (
    <Dialog onClose={close} labelledBy={titleId} className="set-dialog">
      <div className="dialog-head">
        <div>
          <h2 className="title-md" id={titleId}>
            {panel.title}
          </h2>
          <p className="body-sm muted">{panel.sub}</p>
        </div>
        <IconButton icon="x" label="Close" variant="surface" onClick={close} />
      </div>
      {panel.body}
    </Dialog>
  );
}

const DRIVE_LIMITS = [120, 240, 360, 480, ANY_DRIVE];

function DriveTimeBody({ data, s }: { data: CoreData; s: Settings }) {
  const area = homeArea(data, s);
  const minutes = Object.values(data.drive.minutes[area.id] ?? {});
  const total = data.meadows.meadows.length;
  const island = area.id === 'island';
  return (
    <>
      <p className="body-sm muted">Discover and the map only show meadows within this drive from {area.name}.</p>
      <RadioList
        label="Drive time"
        value={DRIVE_LIMITS.includes(s.maxDrive) ? s.maxDrive : 480}
        onChange={(v) => setSetting('maxDrive', v)}
        options={DRIVE_LIMITS.map((limit) => {
          const n = minutes.filter((m) => withinDrive(m, limit)).length;
          return limit >= ANY_DRIVE
            ? { value: limit, title: 'Any distance', note: `All ${total} meadows` }
            : { value: limit, title: driveLimit(limit), note: `${n} ${n === 1 ? 'meadow' : 'meadows'}` };
        })}
      />
      <NoteCard icon="ship" title="Ferries count">
        {island ? 'Drive times to the mainland include the ferry crossing, but not the wait.' : 'Drive times to Vancouver Island include the ferry crossing, but not the wait.'}
      </NoteCard>
    </>
  );
}

type Locating = 'idle' | 'busy' | 'off' | 'unsupported';

/** Straight-line distance is enough to pick the nearest of eight home areas. */
function nearestArea(data: CoreData, lat: number, lon: number): string {
  let best = data.homeAreas.areas[0]!;
  let bestD = Infinity;
  for (const a of data.homeAreas.areas) {
    const d = (a.lat - lat) ** 2 + ((a.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best.id;
}

/** Use my location, or pick one of the eight areas. With `counts`, each area says how many meadows are in reach. */
export function HomeAreaBody({ data, s, counts, onPicked }: { data: CoreData; s: Settings; counts?: boolean; onPicked?: () => void }) {
  const [state, setState] = useState<Locating>(() => ('geolocation' in navigator ? 'idle' : 'unsupported'));
  const [permission, setPermission] = useState<PermissionState | null>(null);
  useEffect(() => {
    let live = true;
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((p) => {
        if (live) setPermission(p.state);
      })
      .catch(() => {
        /* Some browsers can't say; the row still works. */
      });
    return () => {
      live = false;
    };
  }, []);
  const locate = () => {
    if (!('geolocation' in navigator)) return setState('unsupported');
    setState('busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSetting('homeArea', nearestArea(data, pos.coords.latitude, pos.coords.longitude));
        setSetting('homeAreaFrom', 'location');
        setPermission('granted');
        setState('idle');
        onPicked?.();
      },
      () => {
        setState('off');
        setPermission('denied');
      },
      { maximumAge: 600000, timeout: 15000 },
    );
  };
  const usingLocation = s.homeAreaFrom === 'location';
  const note =
    state === 'busy'
      ? 'Finding the nearest area…'
      : state === 'unsupported'
        ? 'This browser can’t share location'
        : usingLocation
          ? `On · ${homeArea(data, s).name} is nearest`
          : state === 'off' || permission === 'denied'
            ? 'Location is off for Fireweed'
            : 'Picks the area nearest you';
  return (
    <>
      <button type="button" className={cx('locate-row', usingLocation && 'is-on')} onClick={locate} disabled={state === 'busy' || state === 'unsupported'} aria-pressed={usingLocation}>
        <span className="locate-icon" aria-hidden="true">
          <Icon name="navigation" size={20} />
        </span>
        <span className="set-text">
          <span className="set-label">{usingLocation ? 'Using my location' : 'Use my location instead'}</span>
          <span className="caption muted">{note}</span>
        </span>
      </button>
      {state === 'off' && <p className="caption muted">To use it, allow location for this site in your browser’s settings. Your location never leaves your device.</p>}
      <h2 className="set-group-title label">Or pick an area</h2>
      <RadioList
        label="Home area"
        value={usingLocation ? '' : s.homeArea}
        onChange={(id, via) => {
          setSetting('homeArea', id);
          setSetting('homeAreaFrom', 'pick');
          if (via === 'click') onPicked?.();
        }}
        options={data.homeAreas.areas.map((a) => {
          if (!counts) return { value: a.id, title: a.name, note: nearLabel(a) };
          const n = Object.values(data.drive.minutes[a.id] ?? {}).filter((m) => withinDrive(m, s.maxDrive)).length;
          const within = s.maxDrive >= ANY_DRIVE ? 'in all' : `within ${driveTime(s.maxDrive)}`;
          return { value: a.id, title: a.name, note: `${nearLabel(a)} · ${n} ${n === 1 ? 'meadow' : 'meadows'} ${within}` };
        })}
      />
      <p className="caption muted">Drive times and lists near you start from here when location is off.</p>
    </>
  );
}

function UnitsBody({ s }: { s: Settings }) {
  return (
    <>
      <RadioList<Units>
        label="Units"
        value={s.units}
        onChange={(v) => setSetting('units', v)}
        options={[
          { value: 'metric', title: 'Metric', note: '12 km return · +300 m · 18°C' },
          { value: 'imperial', title: 'Imperial', note: '7.5 mi return · +985 ft · 64°F' },
        ]}
      />
      <p className="caption muted">Trail signs and park pages in BC use metric.</p>
    </>
  );
}

function AppearanceBody({ s }: { s: Settings }) {
  return (
    <RadioList<Appearance>
      label="Appearance"
      value={s.appearance}
      onChange={(v) => setSetting('appearance', v)}
      options={[
        { value: 'device', title: 'Match my device', note: 'Follows your device’s light or dark setting' },
        { value: 'light', title: 'Light', note: 'Easier to read in bright sun' },
        { value: 'dark', title: 'Dark', note: 'Easier on the eyes at night' },
      ]}
    />
  );
}

function AccessibilityPage({ s }: { s: Settings }) {
  const layout = useLayout();
  useTitle('Accessibility');
  const phone = layout === 'phone';
  const device = deviceReducesMotion() ? 'Your device: reduced motion' : 'Your device: full motion';
  return (
    <div className={cx('page set-page set-access', `is-${layout}`)}>
      <div className="set-wrap">
        <div className="set-intro">
          <BackButton fallback="/settings" />
          <PageTitle title="Accessibility." sub="Fireweed follows your device." className={phone ? 'is-phone' : undefined} />
        </div>
        <div className="set-body set-columns">
          <Group title="Motion" id="ax-motion">
            <RadioList<Motion>
              label="Motion"
              value={s.motion}
              onChange={(v) => setSetting('motion', v)}
              options={[
                { value: 'device', title: 'Match my device', note: device },
                { value: 'reduce', title: 'Reduce motion', note: 'No map fly-overs or moving charts' },
                { value: 'full', title: 'Full motion', note: 'Animations on, whatever the device says' },
              ]}
            />
          </Group>
          <Group title="Reading" id="ax-reading">
            <div className="set-list">
              <InfoRow icon="type" label="Text size" note="Follows your device" value="System" />
              <SwitchRow id="ax-map" icon="map" label="Bolder map labels" note="Thicker text with a stronger halo" checked={boldMapLabels(s)} onChange={(v) => setSetting('boldLabels', v)} />
              <SwitchRow id="ax-edge" icon="contrast" label="Stronger outlines" note="Cards and buttons get a clear edge" checked={strongOutlines(s)} onChange={(v) => setSetting('strongOutlines', v)} />
            </div>
          </Group>
          <Group title="Bloom status" id="ax-status">
            <div className="set-card">
              <p className="body-sm muted">Every stage has its own shape and word, so colour is never the only clue.</p>
              <ul className="stage-key">
                {(['peak', 'starting', 'fading', 'not-yet'] as const).map((st) => (
                  <li key={st} className="body-sm">
                    <span className={`tone-${st}`}>
                      <StatusGlyph status={st} size={14} />
                    </span>
                    {STAGE_WORD[st]}
                  </li>
                ))}
              </ul>
            </div>
          </Group>
          <div className="set-group">
            <LinkList
              rows={[
                { to: '/about/accessibility', icon: 'file-text', label: 'Accessibility statement', note: 'What we test and what falls short' },
                { to: '/feedback?about=broken', icon: 'message-square', label: 'Report a barrier' },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
