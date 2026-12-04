import { Suspense, use } from 'react';
import { SegmentedControl } from '../ds/components.tsx';
import { loadCore } from '../lib/data.ts';
import { setSetting, useSettings, type Appearance } from '../lib/settings.ts';
import { driveTime } from '../lib/format.ts';

/**
 * A stand-in for Settings until its screens are built: the three choices the core loop depends on, kept on the
 * device like the real ones will be.
 */
export function SettingsPreview() {
  const settings = useSettings();
  return (
    <section className="page-narrow settings-preview">
      <h1 className="title-lg">Settings</h1>
      <p className="body muted">The full Settings screens come in the next pass. These choices already work and stay on this device.</p>
      <div className="settings-group">
        <h2 className="title-sm">Appearance</h2>
        <SegmentedControl
          label="Appearance"
          value={settings.appearance}
          onChange={(v) => setSetting('appearance', v as Appearance)}
          options={[
            { value: 'device', label: 'Match my device' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </div>
      <Suspense fallback={null}>
        <HomeAreaChoice />
      </Suspense>
      <div className="settings-group">
        <h2 className="title-sm">Longest drive</h2>
        <SegmentedControl
          label="Longest drive"
          value={String(settings.maxDrive)}
          onChange={(v) => setSetting('maxDrive', Number(v))}
          options={[240, 360, 480, 720].map((m) => ({ value: String(m), label: driveTime(m) }))}
        />
      </div>
    </section>
  );
}

function HomeAreaChoice() {
  const data = use(loadCore());
  const settings = useSettings();
  return (
    <div className="settings-group">
      <h2 className="title-sm">
        <label htmlFor="home-area">Home area</label>
      </h2>
      <select id="home-area" className="settings-select body" value={settings.homeArea} onChange={(e) => setSetting('homeArea', e.target.value)}>
        {data.homeAreas.areas.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} (from {a.routedFrom})
          </option>
        ))}
      </select>
      <p className="body-sm muted">Drive times start here. Fireweed doesn't use your location for this.</p>
    </div>
  );
}
