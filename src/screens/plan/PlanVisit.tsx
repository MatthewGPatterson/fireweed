import { use, useId, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Button, Icon, IconButton, StatusGlyph } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { Dialog } from '../../components/Dialog.tsx';
import { loadCore } from '../../lib/data.ts';
import { findView, homeArea, shortPark, type MeadowView } from '../../lib/derive.ts';
import { togglePlan, useSettings } from '../../lib/settings.ts';
import { badgeStage, likelyStageOn, stageSpan } from '../../lib/bloom.ts';
import { addDays, daysBetween, dayOfMonth, shortDate, weekdayName, weekdayShort } from '../../lib/dates.ts';
import { cx, driveTime } from '../../lib/format.ts';
import type { ForecastDay, Stage } from '../../lib/types.ts';
import { convertText, temp } from '../../lib/units.ts';
import './plan.css';

/** How far ahead a plan can go: the rest of a summer's flowering, about eight weeks. */
const MAX_AHEAD = 56;
const STRIP = 5;

/** Plan a visit: a dialog over the meadow. Five days at a time, the likely stage each day and why, the weather, the drive. */
export function PlanVisit() {
  const { meadowId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  const v = findView(data, settings, meadowId);
  if (!v) return null;
  return <PlanDialog v={v} asOf={data.status.asOf} areaName={homeArea(data, settings).routedFrom.replace(/^Downtown /, '')} />;
}

/** The weekend is when most people go: start on the first Saturday shown, else the first day. */
function defaultDay(days: string[]): string {
  return days.find((d) => weekdayName(d) === 'Saturday') ?? days[0]!;
}

/** `?day=` opens a saved plan on its day, when that day is still to come and within reach. */
function requestedDay(param: string | null, asOf: string): string | null {
  if (!param || !/^\d{4}-\d{2}-\d{2}$/.test(param)) return null;
  const ahead = daysBetween(asOf, param);
  return ahead >= 0 && ahead <= MAX_AHEAD ? param : null;
}

function PlanDialog({ v, asOf, areaName }: { v: MeadowView; asOf: string; areaName: string }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const layout = useLayout();
  const titleId = useId();
  const daysId = useId();
  const settings = useSettings();
  const asked = requestedDay(params.get('day'), asOf);
  // Five days at a time, from today; a saved plan further out opens on its own five days.
  const [start, setStart] = useState(() => (asked ? addDays(asOf, Math.floor(daysBetween(asOf, asked) / STRIP) * STRIP) : asOf));
  const days = Array.from({ length: STRIP }, (_, i) => addDays(start, i));
  const [day, setDay] = useState(() => asked ?? defaultDay(days));
  const from = params.get('from');
  const close = () => navigate(from === 'saved' ? '/saved?tab=plans' : `/meadows/${v.meadow.id}`, { replace: true });
  const page = (dir: 1 | -1) => {
    const next = addDays(start, dir * STRIP);
    setStart(next);
    setDay(dir === 1 ? next : addDays(next, STRIP - 1));
  };

  const forecast = new Map((v.conditions?.forecast ?? []).map((f) => [f.date, f]));
  const f = forecast.get(day);
  const stage = likelyStageOn(v.timing, v.status, day);
  const line = stageLine(v, stage, day);
  const planned = settings.plans.some((p) => p.meadowId === v.meadow.id && p.date === day);
  const canBack = start > asOf;
  const canNext = daysBetween(asOf, addDays(start, STRIP)) <= MAX_AHEAD;

  return (
    <Dialog onClose={close} labelledBy={titleId} sheet={layout === 'phone'} className="plan-dialog">
      <div className="dialog-head">
        <div>
          <h2 className="title-md" id={titleId}>
            Plan a visit
          </h2>
          <p className="caption muted">
            {v.meadow.name}, {shortPark(v.meadow.park)}
          </p>
        </div>
        <IconButton icon="x" label="Close" variant="surface" onClick={close} />
      </div>

      <div className="plan-days" role="group" aria-labelledby={daysId}>
        <div className="plan-days-head">
          <span className="caption" id={daysId}>
            Pick a day
          </span>
          <span className="plan-days-page">
            <IconButton icon="chevron-left" label="Earlier days" variant="surface" size="sm" disabled={!canBack} onClick={() => page(-1)} />
            <IconButton icon="chevron-right" label="Later days" variant="surface" size="sm" disabled={!canNext} onClick={() => page(1)} />
          </span>
        </div>
        <div className="plan-days-row">
          {days.map((d) => (
            <DayButton key={d} day={d} f={forecast.get(d)} selected={d === day} onPick={() => setDay(d)} />
          ))}
        </div>
      </div>

      <section className="plan-card" aria-live="polite">
        <p className={cx('plan-stage title-sm', `fw-pin-${badgeStage(stage)}`)}>
          <StatusGlyph status={badgeStage(stage)} size={14} />
          <span>{line.title}</span>
        </p>
        <p className="caption muted">{line.why}</p>
        <div className="plan-lines">
          <p className="body-sm">
            <Icon name="sun" size={18} />
            {f && f.high != null
              ? `${f.summary ? `${f.summary}, ` : ''}${temp(f.high)} ${v.facts?.weatherWhere ?? 'up top'}`
              : addDays(day, -5) > asOf
                ? `Forecast from about ${shortDate(addDays(day, -5))}`
                : 'No forecast for this day yet'}
          </p>
          {(f?.bestLight || v.facts?.planTip) && (
            <p className="body-sm">
              <Icon name={f?.bestLight ? 'camera' : 'info'} size={18} />
              {f?.bestLight ? `Best light ${f.bestLight.replace(/^Before/, 'before')}` : v.facts!.planTip}
            </p>
          )}
        </div>
      </section>

      <section className="plan-card plan-drive">
        {v.driveMinutes != null && (
          <p className="body-sm">
            <Icon name="clock" size={18} />
            <span className="grow muted">{v.ferry ? `From ${areaName}, with ferry` : `Drive from ${areaName}`}</span>
            <span>{driveTime(v.driveMinutes)}</span>
          </p>
        )}
        <p className="body-sm">
          <Icon name="car" size={18} />
          <span className="grow muted">{v.facts?.lastStretch?.label ?? 'Trailhead'}</span>
          <span className="plan-drive-value">{v.facts?.lastStretch ? convertText(v.facts.lastStretch.value) : v.meadow.trailhead.name}</span>
        </p>
      </section>

      <div className="plan-actions">
        <Button variant="primary" icon="navigation" size="lg" block onClick={() => navigate(`/meadows/${v.meadow.id}/directions`)}>
          Get directions
        </Button>
        <Button
          variant="outline"
          icon={planned ? 'calendar-check' : 'calendar-plus'}
          size="lg"
          block
          aria-pressed={planned}
          onClick={() => togglePlan(v.meadow.id, day)}
        >
          {planned ? `In your plans for ${weekdayName(day)}` : 'Save to my plans'}
        </Button>
        {planned && (
          <Link to="/saved?tab=plans" className="text-link caption plan-see">
            See your plans <Icon name="arrow-right" size={16} />
          </Link>
        )}
      </div>
    </Dialog>
  );
}

function DayButton({ day, f, selected, onPick }: { day: string; f?: ForecastDay; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" className={cx('plan-day', selected && 'is-selected')} aria-pressed={selected} onClick={onPick} aria-label={`${weekdayShort(day)} ${dayOfMonth(day)}${f?.high != null ? ` ${temp(f.high)}` : ''}, ${weekdayName(day)} ${shortDate(day)}`}>
      {/* Spaces between the parts, so the button's text reads "Sun 19", as its name does. */}
      <span className="caption">{weekdayShort(day)}</span>{' '}
      <span className="plan-day-num">{dayOfMonth(day)}</span>{' '}
      <span className="caption plan-day-temp">{f?.high != null ? temp(f.high) : '–'}</span>
    </button>
  );
}

/** "Likely at peak on Saturday", and why. */
function stageLine(v: MeadowView, stage: Stage, day: string): { title: string; why: string } {
  const wd = weekdayName(day);
  const year = day.slice(0, 4);
  const basis = v.status.source === 'live' ? 'Based on this week’s sightings and usual timing since 2016.' : 'Based on usual timing since 2016.';
  switch (stage) {
    case 'peak':
      return { title: `Likely at peak on ${wd}`, why: basis };
    case 'starting': {
      const peakFrom = stageSpan(v.timing, 'peak', year)[0];
      return { title: `Likely starting on ${wd}`, why: `Peak is likely from ${shortDate(peakFrom)}. A week later is better.` };
    }
    case 'fading': {
      const end = stageSpan(v.timing, 'fading', year)[1];
      return { title: `Fading on ${wd}, still worth it`, why: end ? `Last flowers until about ${shortDate(end)}. Go soon.` : basis };
    }
    case 'not-yet': {
      const from = stageSpan(v.timing, 'starting', year)[0];
      return { title: `Not likely in flower on ${wd}`, why: `Flowers usually start around ${shortDate(from)}.` };
    }
    case 'over':
      return { title: `Past this year’s flowers on ${wd}`, why: 'The meadow usually flowers again next summer.' };
  }
}
