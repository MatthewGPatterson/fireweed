/**
 * Discover's two panels: Filters (bloom stage, drive time, difficulty) and the area switch ("Where are you starting
 * from?"). Filters live in the address, so a filtered list can be shared and Back undoes it.
 */
import { use, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, Icon, IconButton, StatusGlyph } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { Dialog } from '../../components/Dialog.tsx';
import { loadCore, type CoreData } from '../../lib/data.ts';
import { discoverLists, homeArea, type MeadowView } from '../../lib/derive.ts';
import { ANY_DRIVE, setSetting, useSettings, type Settings } from '../../lib/settings.ts';
import { badgeStage, BADGE_STAGES, STAGE_WORD } from '../../lib/bloom.ts';
import { cx, driveTime } from '../../lib/format.ts';
import type { BadgeStage } from '../../lib/types.ts';
import { HomeAreaBody } from '../settings/Settings.tsx';
import { FILTERS, type Filter } from './parts.tsx';
import './panels.css';

export const LEVELS = ['Easy', 'Moderate', 'Hard'] as const;
export type Level = (typeof LEVELS)[number];

export interface DiscoverFilter {
  /** A quick filter chip, or null when the Filters panel has set stages or difficulty. */
  chip: Filter | null;
  stages: BadgeStage[];
  levels: Level[];
}

export function readFilter(params: URLSearchParams): DiscoverFilter {
  const stages = (params.get('stages') ?? '').split(',').filter((s): s is BadgeStage => (BADGE_STAGES as string[]).includes(s));
  const levels = (params.get('level') ?? '').split(',').filter((l): l is Level => (LEVELS as readonly string[]).includes(l));
  if (stages.length || levels.length) return { chip: null, stages, levels };
  const show = params.get('show');
  return { chip: FILTERS.some((f) => f.id === show) ? (show as Filter) : 'peak', stages: [], levels: [] };
}

/** Meadows with a trail of one of these difficulties. */
function levelMeadows(data: CoreData, levels: Level[]): Set<string> {
  return new Set(data.trails.trails.filter((t) => (levels as string[]).includes(t.difficulty)).map((t) => t.meadowId));
}

/** What the Filters panel's choices show, within the drive time and not hidden. */
export function applyPanel(data: CoreData, settings: Settings, stages: BadgeStage[], levels: Level[]): MeadowView[] {
  const reach = discoverLists(data, settings).reachable;
  const withLevel = levels.length ? levelMeadows(data, levels) : null;
  return reach.filter((v) => (!stages.length || stages.includes(badgeStage(v.status.stage))) && (!withLevel || withLevel.has(v.meadow.id)));
}

export function useDiscoverFilter(): [DiscoverFilter, (f: Filter) => void] {
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => readFilter(params), [params]);
  const setChip = (chip: Filter) => setParams(chip === 'peak' ? {} : { show: chip }, { replace: true });
  return [f, setChip];
}

/* ---------- Filters ---------- */

const SLIDER_ANY = 9;
const toSlider = (minutes: number) => (minutes >= ANY_DRIVE ? SLIDER_ANY : Math.min(8, Math.max(1, Math.round(minutes / 60))));
const fromSlider = (v: number) => (v >= SLIDER_ANY ? ANY_DRIVE : v * 60);

export function FiltersButton({ compact, glass }: { compact?: boolean; glass?: boolean }) {
  const [open, setOpen] = useState(false);
  const [params] = useSearchParams();
  const active = readFilter(params).chip === null;
  return (
    <>
      {compact ? (
        <IconButton icon="sliders-horizontal" label={active ? 'Filters, on' : 'Filters'} variant={glass ? 'glass' : 'surface'} className={cx(active && 'is-filtered')} onClick={() => setOpen(true)} />
      ) : (
        <button type="button" className={cx('area-picker label', active && 'is-filtered')} onClick={() => setOpen(true)}>
          <Icon name="sliders-horizontal" size={20} />
          <span>Filters</span>
          {active && <span className="filter-dot" aria-label="on" />}
        </button>
      )}
      {open && <FiltersPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function FiltersPanel({ onClose }: { onClose: () => void }) {
  const data = use(loadCore());
  const settings = useSettings();
  const layout = useLayout();
  const titleId = useId();
  const [params, setParams] = useSearchParams();
  const current = readFilter(params);
  const [stages, setStages] = useState<BadgeStage[]>(current.chip === 'peak' ? ['peak'] : current.chip === 'starting' ? ['starting'] : current.stages);
  const [levels, setLevels] = useState<Level[]>(current.chip === 'easy' ? ['Easy'] : current.levels);
  const [slider, setSlider] = useState(toSlider(settings.maxDrive));
  const draft: Settings = { ...settings, maxDrive: fromSlider(slider) };
  const reach = discoverLists(data, draft).reachable;
  const counts = Object.fromEntries(BADGE_STAGES.map((s) => [s, reach.filter((v) => badgeStage(v.status.stage) === s).length])) as Record<BadgeStage, number>;
  const shown = applyPanel(data, draft, stages, levels).length;
  const area = homeArea(data, settings);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const apply = () => {
    if (fromSlider(slider) !== settings.maxDrive) setSetting('maxDrive', fromSlider(slider));
    const p = new URLSearchParams();
    if (stages.length === 1 && stages[0] === 'peak' && !levels.length) {
      /* Peak alone is Discover's default. */
    } else if (stages.length === 1 && stages[0] === 'starting' && !levels.length) p.set('show', 'starting');
    else if (!stages.length && levels.length === 1 && levels[0] === 'Easy') p.set('show', 'easy');
    else {
      if (stages.length) p.set('stages', stages.join(','));
      if (levels.length) p.set('level', levels.join(','));
      if (!stages.length && !levels.length) p.set('show', 'near');
    }
    setParams(p, { replace: true });
    onClose();
  };
  const reset = () => {
    setStages(['peak']);
    setLevels([]);
    setSlider(8);
  };
  return (
    <Dialog onClose={onClose} labelledBy={titleId} sheet={layout === 'phone'} className="filters-dialog">
      <div className="dialog-head filters-head">
        <h2 className="title-md" id={titleId}>
          Filters
        </h2>
        <button type="button" className="text-link label" onClick={reset}>
          Reset
        </button>
        <IconButton icon="x" label="Close" variant="surface" onClick={onClose} />
      </div>

      <fieldset className="filters-group">
        <legend className="label">
          Bloom stage <span className="caption muted">Pick any</span>
        </legend>
        <div className="stage-picks">
          {BADGE_STAGES.slice()
            .sort((a, b) => ['peak', 'starting', 'fading', 'not-yet'].indexOf(a) - ['peak', 'starting', 'fading', 'not-yet'].indexOf(b))
            .map((s) => (
              <button key={s} type="button" className={cx('stage-pick', stages.includes(s) && 'is-on')} aria-pressed={stages.includes(s)} onClick={() => setStages(toggle(stages, s))}>
                <span className={`tone-${s}`}>
                  <StatusGlyph status={s} size={14} />
                </span>
                <span className="label">{STAGE_WORD[s]}</span>
                <span className="caption muted">{counts[s]}</span>
              </button>
            ))}
        </div>
      </fieldset>

      <div className="filters-group">
        <div className="filters-row">
          <label className="label" htmlFor={`${titleId}-drive`}>
            Drive from {area.routedFrom.replace(/^Downtown /, '')}
          </label>
          <span className="body-sm muted">{slider >= SLIDER_ANY ? 'Any distance' : `Up to ${driveTime(fromSlider(slider))}`}</span>
        </div>
        <input
          id={`${titleId}-drive`}
          className="drive-slider"
          type="range"
          min={1}
          max={SLIDER_ANY}
          step={1}
          value={slider}
          aria-valuetext={slider >= SLIDER_ANY ? 'Any distance' : `Up to ${slider} ${slider === 1 ? 'hour' : 'hours'}`}
          onChange={(e) => setSlider(Number(e.target.value))}
        />
        <div className="slider-ticks caption muted" aria-hidden="true">
          <span>1 h</span>
          <span>5 h</span>
          <span>Any</span>
        </div>
      </div>

      <fieldset className="filters-group">
        <legend className="label">Difficulty</legend>
        <div className="chip-row">
          {LEVELS.map((l) => (
            <button key={l} type="button" className="fw-chip label" aria-pressed={levels.includes(l)} onClick={() => setLevels(toggle(levels, l))}>
              {l}
            </button>
          ))}
        </div>
        <p className="caption muted">Meadows with a listed trail of that difficulty. Few meadows have trails listed yet.</p>
      </fieldset>

      <Button variant="primary" size="lg" block onClick={apply} disabled={shown === 0}>
        {shown === 0 ? 'No meadows match' : `Show ${shown} ${shown === 1 ? 'meadow' : 'meadows'}`}
      </Button>
    </Dialog>
  );
}

/* ---------- Area switch ---------- */

export function AreaButton({ label, tone = 'surface' }: { label: string; tone?: 'surface' | 'glass' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={cx('area-picker label', tone === 'glass' && 'is-glass')} aria-label={`${label}. Change home area`} onClick={() => setOpen(true)}>
        <Icon name="map-pin" size={20} />
        <span>{label}</span>
        <Icon name="chevron-down" size={18} />
      </button>
      {open && <AreaDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function AreaDialog({ onClose }: { onClose: () => void }) {
  const data = use(loadCore());
  const settings = useSettings();
  const layout = useLayout();
  const titleId = useId();
  return (
    <Dialog onClose={onClose} labelledBy={titleId} sheet={layout === 'phone'} className="area-dialog">
      <div className="dialog-head">
        <div>
          <h2 className="title-md" id={titleId}>
            Where are you starting from?
          </h2>
          <p className="body-sm muted">Drive times start here.</p>
        </div>
        <IconButton icon="x" label="Close" variant="surface" onClick={onClose} />
      </div>
      <HomeAreaBody data={data} s={settings} counts onPicked={onClose} />
    </Dialog>
  );
}
