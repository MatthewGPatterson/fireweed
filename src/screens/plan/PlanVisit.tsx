import { use, useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Icon, IconButton, StatusGlyph } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { loadCore } from '../../lib/data.ts';
import { findView, homeArea, shortPark, type MeadowView } from '../../lib/derive.ts';
import { useSettings } from '../../lib/settings.ts';
import { badgeStage, likelyStageOn, stageSpan } from '../../lib/bloom.ts';
import { addDays, dayOfMonth, shortDate, weekdayName, weekdayShort } from '../../lib/dates.ts';
import { cx, driveTime } from '../../lib/format.ts';
import type { ForecastDay, Stage } from '../../lib/types.ts';
import './plan.css';

/** Plan a visit: a dialog over the meadow. Five days, the likely stage each day and why, the weather, the drive. */
export function PlanVisit() {
  const { meadowId = '' } = useParams();
  const data = use(loadCore());
  const settings = useSettings();
  const v = findView(data, settings, meadowId);
  if (!v) return null;
  return <PlanDialog v={v} asOf={data.status.asOf} areaName={homeArea(data, settings).routedFrom.replace(/^Downtown /, '')} />;
}

function defaultDay(days: string[]): string {
  // The weekend is when most people go: start on the first Saturday shown, else today.
  return days.find((d) => weekdayName(d) === 'Saturday') ?? days[0]!;
}

function PlanDialog({ v, asOf, areaName }: { v: MeadowView; asOf: string; areaName: string }) {
  const navigate = useNavigate();
  const layout = useLayout();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const days = Array.from({ length: 5 }, (_, i) => addDays(asOf, i));
  const [day, setDay] = useState(() => defaultDay(days));
  const close = () => navigate(`/meadows/${v.meadow.id}`, { replace: true });

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    const onCancel = (e: Event) => {
      e.preventDefault();
      close();
    };
    d?.addEventListener('cancel', onCancel);
    return () => d?.removeEventListener('cancel', onCancel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const forecast = new Map((v.conditions?.forecast ?? []).map((f) => [f.date, f]));
  const f = forecast.get(day);
  const stage = likelyStageOn(v.timing, v.status, day);
  const line = stageLine(v, stage, day);
  const phone = layout === 'phone';

  return (
    <dialog
      ref={dialog}
      className={cx('plan-dialog', phone && 'is-sheet')}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="plan-panel">
        {phone && <div className="fw-sheet-handle" aria-hidden="true" />}
        <div className="plan-head">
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

        <fieldset className="plan-days">
          <legend className="caption">Pick a day</legend>
          <div className="plan-days-row">
            {days.map((d) => (
              <DayButton key={d} day={d} f={forecast.get(d)} selected={d === day} onPick={() => setDay(d)} />
            ))}
          </div>
        </fieldset>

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
                ? `${f.summary ? `${f.summary}, ` : ''}${f.high}° ${v.facts?.weatherWhere ?? 'up top'}`
                : `Forecast from about ${shortDate(addDays(day, -5))}`}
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
              <span className="grow muted">
                {v.ferry ? `From ${areaName}, with ferry` : `Drive from ${areaName}`}
              </span>
              <span>{driveTime(v.driveMinutes)}</span>
            </p>
          )}
          <p className="body-sm">
            <Icon name="car" size={18} />
            <span className="grow muted">{v.facts?.lastStretch?.label ?? 'Trailhead'}</span>
            <span className="plan-drive-value">{v.facts?.lastStretch?.value ?? v.meadow.trailhead.name}</span>
          </p>
        </section>

        <Button variant="primary" icon="navigation" size="lg" block onClick={() => navigate(`/meadows/${v.meadow.id}/directions`)}>
          Get directions
        </Button>
      </div>
    </dialog>
  );
}

function DayButton({ day, f, selected, onPick }: { day: string; f?: ForecastDay; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" className={cx('plan-day', selected && 'is-selected')} aria-pressed={selected} onClick={onPick} aria-label={`${weekdayName(day)} ${shortDate(day)}${f?.high != null ? `, high ${f.high}°` : ''}`}>
      <span className="caption">{weekdayShort(day)}</span>
      <span className="plan-day-num">{dayOfMonth(day)}</span>
      <span className="caption plan-day-temp">{f?.high != null ? `${f.high}°` : '–'}</span>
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
