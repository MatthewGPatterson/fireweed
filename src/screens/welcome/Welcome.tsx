/**
 * First run: Welcome, then home area and drive time, then (only for Use my location) the location prompt.
 * Skip is on every step after Welcome. Discover sends people here once, on their first visit to it.
 */
import { use, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Icon, IconButton, SegmentedControl } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { Logo } from '../../app/Logo.tsx';
import { useTitle } from '../../components/page.tsx';
import { loadCore, type CoreData } from '../../lib/data.ts';
import { PhotoImg } from '../../components/PhotoImg.tsx';
import { ANY_DRIVE, setSetting, useSettings } from '../../lib/settings.ts';
import { cx } from '../../lib/format.ts';
import './welcome.css';

type Step = 'hello' | 'setup' | 'location';
const AREAS = ['vancouver', 'thompson', 'okanagan', 'island'];
const DRIVES = [
  { value: '120', label: '2 h' },
  { value: '240', label: '4 h' },
  { value: '360', label: '6 h' },
  { value: String(ANY_DRIVE), label: '8 h+' },
];

export function WelcomePage() {
  const data = use(loadCore());
  return <Welcome data={data} />;
}

function nearestArea(data: CoreData, lat: number, lon: number): string {
  let best = data.homeAreas.areas[0]!.id;
  let bestD = Infinity;
  for (const a of data.homeAreas.areas) {
    const d = (a.lat - lat) ** 2 + ((a.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = a.id;
    }
  }
  return best;
}

function Welcome({ data }: { data: CoreData }) {
  const navigate = useNavigate();
  const layout = useLayout();
  const settings = useSettings();
  const [step, setStep] = useState<Step>('hello');
  const [area, setArea] = useState<string>(settings.homeArea);
  const [drive, setDrive] = useState(String(settings.maxDrive >= 480 ? ANY_DRIVE : settings.maxDrive));
  const [locState, setLocState] = useState<'idle' | 'busy' | 'off'>('idle');
  const heading = useRef<HTMLHeadingElement>(null);
  useTitle('Welcome');
  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  const finish = () => {
    setSetting('welcomed', true);
    navigate('/', { replace: true });
  };
  const start = () => {
    if (area !== 'location') {
      setSetting('homeArea', area);
      setSetting('homeAreaFrom', 'pick');
    }
    setSetting('maxDrive', Number(drive));
    if (area === 'location') setStep('location');
    else finish();
  };
  const allow = () => {
    if (!('geolocation' in navigator)) return setLocState('off');
    setLocState('busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSetting('homeArea', nearestArea(data, pos.coords.latitude, pos.coords.longitude));
        setSetting('homeAreaFrom', 'location');
        finish();
      },
      () => setLocState('off'),
      { maximumAge: 600000, timeout: 15000 },
    );
  };
  const areas = data.homeAreas.areas.filter((a) => AREAS.includes(a.id));
  const photo = (
    <div className="wl-photo">
      <PhotoImg file="fireweed-regrowth-02-wildflowers-burned-hillside.jpg" size="hero" alt="Wildflowers blooming on a hillside of burned trees" fetchPriority="high" />
      <span className="wl-scrim" aria-hidden="true" />
      <div className="wl-photo-text">
        <Logo height={26} onPhoto />
        <div>
          <h1 className="wl-title" ref={step === 'hello' ? heading : undefined} tabIndex={-1}>
            Catch the meadows
            <span>at their peak.</span>
          </h1>
          <p className="body wl-lead">Live bloom status for BC’s alpine meadows, built from hikers’ sightings.</p>
        </div>
      </div>
    </div>
  );
  const split = layout !== 'phone' && layout !== 'tablet';
  return (
    <div className={cx('wl', `is-${layout}`, `step-${step}`)} role="dialog" aria-modal="true" aria-label="Welcome to Fireweed">
      {(split || step === 'hello') && photo}
      {step === 'hello' && !split && (
        <div className="wl-hello-actions">
          <Button variant="primary" size="lg" block iconRight="arrow-right" onClick={() => setStep('setup')}>
            Get started
          </Button>
        </div>
      )}
      {(step !== 'hello' || split) && (
        <div className="wl-panel">
          {step === 'hello' ? (
            <div className="wl-panel-body">
              <ul className="wl-intro">
                <li>
                  <Icon name="flower-2" size={22} />
                  <span className="body">Peak, starting or fading at {data.meadows.meadows.length} alpine meadows, updated every night</span>
                </li>
                <li>
                  <Icon name="car" size={22} />
                  <span className="body">Sorted by the drive from where you start</span>
                </li>
                <li>
                  <Icon name="bookmark" size={22} />
                  <span className="body">Saved meadows and plans stay on this device. No account.</span>
                </li>
              </ul>
              <Button variant="primary" size="lg" block iconRight="arrow-right" onClick={() => setStep('setup')}>
                Get started
              </Button>
            </div>
          ) : (
            <>
              <div className="wl-top">
                <IconButton icon="chevron-left" label="Back" variant="surface" onClick={() => setStep(step === 'location' ? 'setup' : 'hello')} />
                <button type="button" className="text-link label wl-skip" onClick={finish}>
                  Skip
                </button>
              </div>
              {step === 'setup' ? (
                <div className="wl-panel-body">
                  <h2 className="wl-step-title" ref={heading} tabIndex={-1}>
                    Where do you
                    <span>head out from?</span>
                  </h2>
                  <div className="set-list wl-areas" role="radiogroup" aria-label="Home area">
                    {[{ id: 'location', name: 'Use my location', icon: 'navigation' as const }, ...areas.map((a) => ({ id: a.id, name: a.name, icon: 'map-pin' as const }))].map((a) => (
                      <button key={a.id} type="button" role="radio" aria-checked={area === a.id} className="set-row radio-row" onClick={() => setArea(a.id)}>
                        <Icon name={a.icon} size={20} className="set-icon" />
                        <span className="set-text">
                          <span className="set-label">{a.name}</span>
                        </span>
                        <span className={cx('radio-dot', area === a.id && 'is-on')} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <p className="caption muted">More areas are in Settings.</p>
                  <h3 className="label wl-q">How far will you drive?</h3>
                  <SegmentedControl label="How far will you drive?" className="wl-drive" options={DRIVES} value={drive} onChange={setDrive} />
                  <Button variant="primary" size="lg" block onClick={start} className="wl-go">
                    Start exploring
                  </Button>
                </div>
              ) : (
                <div className="wl-panel-body">
                  <Rings />
                  <h2 className="wl-step-title" ref={heading} tabIndex={-1}>
                    See what’s blooming
                    <span>near you.</span>
                  </h2>
                  <ul className="wl-why">
                    <li>
                      <Icon name="car" size={22} />
                      <span>
                        <span className="body">Sort meadows by drive time</span>
                        <span className="caption muted">From the home area nearest you</span>
                      </span>
                    </li>
                    <li>
                      <Icon name="navigation" size={22} />
                      <span>
                        <span className="body">Find yourself on the map</span>
                        <span className="caption muted">See which meadows are closest</span>
                      </span>
                    </li>
                    <li>
                      <Icon name="lock" size={22} />
                      <span>
                        <span className="body">Only while you use the app</span>
                        <span className="caption muted">Never in the background, never sold</span>
                      </span>
                    </li>
                  </ul>
                  {locState === 'off' && <p className="body-sm wl-off">Location is off for Fireweed. Drive times will start from Metro Vancouver; change it any time in Settings.</p>}
                  <Button variant="primary" size="lg" block icon="navigation" onClick={locState === 'off' ? finish : allow} disabled={locState === 'busy'}>
                    {locState === 'off' ? 'Start exploring' : locState === 'busy' ? 'Finding you…' : 'Allow location'}
                  </Button>
                  {locState !== 'off' && (
                    <button type="button" className="text-link label wl-later" onClick={finish}>
                      Not now
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Three rings at 1, 3 and 6 hours with meadow photos on them: how far the meadows are. */
function Rings() {
  const pins = [
    { file: 'fireweed-detail-01-paintbrush-prince-george.jpg', x: 28, y: 62 },
    { file: 'fireweed-detail-04-purple-daisies-revelstoke.jpg', x: 74, y: 34 },
    { file: 'fireweed-detail-03-pearly-everlasting-revelstoke.jpg', x: 88, y: 74 },
  ];
  return (
    <div className="wl-rings" aria-hidden="true">
      {[30, 62, 94].map((d, i) => (
        <span key={d} className="wl-ring" style={{ width: `${d}%`, height: `${d}%` }}>
          <span className="caption">{['1 h', '3 h', '6 h'][i]}</span>
        </span>
      ))}
      <span className="wl-me" />
      {pins.map((p) => (
        <PhotoImg key={p.file} className="wl-pin" file={p.file} size="thumb" alt="" style={{ left: `${p.x}%`, top: `${p.y}%` }} />
      ))}
    </div>
  );
}
