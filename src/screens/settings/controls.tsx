/** Settings rows, radio lists and switches, drawn as the Settings boards draw them. */
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../../ds/components.tsx';
import { cx } from '../../lib/format.ts';

export interface RowLink {
  to: string;
  icon?: IconName;
  label: string;
  value?: string;
  note?: string;
  external?: boolean;
}

/** A card of rows that each open something: Settings, About and privacy, the accessibility page. */
export function LinkList({ rows, label }: { rows: RowLink[]; label?: string }) {
  return (
    <ul className="set-list" aria-label={label}>
      {rows.map((r) => {
        const inner = (
          <>
            {r.icon && <Icon name={r.icon} size={20} className="set-icon" />}
            <span className="set-text">
              <span className="set-label">{r.label}</span>
              {r.note && <span className="caption muted">{r.note}</span>}
            </span>
            {r.value && <span className="body-sm muted set-value">{r.value}</span>}
            <Icon name={r.external ? 'external-link' : 'chevron-right'} size={18} className="muted" />
          </>
        );
        return (
          <li key={r.label}>
            {r.external ? (
              <a href={r.to} className="set-row" target="_blank" rel="noreferrer">
                {inner}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <Link to={r.to} className="set-row">
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface RadioOption<T extends string | number> {
  value: T;
  title: string;
  note?: string;
}

/** One choice from a list. Arrow keys move the choice, as radio groups do. */
export function RadioList<T extends string | number>({ label, options, value, onChange }: { label: string; options: RadioOption<T>[]; value: T; onChange: (v: T, via: 'click' | 'key') => void }) {
  const list = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (index + step + options.length) % options.length;
    onChange(options[i]!.value, 'key');
    list.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[i]?.focus();
  };
  return (
    <div ref={list} role="radiogroup" aria-label={label} className="set-list" onKeyDown={onKey}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={on} tabIndex={i === index ? 0 : -1} className="set-row radio-row" onClick={() => onChange(o.value, 'click')}>
            <span className="set-text">
              <span className="set-label">{o.title}</span>
              {o.note && <span className="caption muted">{o.note}</span>}
            </span>
            <span className={cx('radio-dot', on && 'is-on')} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function SwitchRow({ id, icon, label, note, checked, onChange }: { id: string; icon: IconName; label: string; note: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="set-row switch-row">
      <Icon name={icon} size={20} className="set-icon" />
      <span className="set-text">
        <span className="set-label" id={id}>
          {label}
        </span>
        <span className="caption muted">{note}</span>
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} className={cx('switch', checked && 'is-on')} onClick={() => onChange(!checked)}>
        <span className="switch-track" aria-hidden="true">
          <span className="switch-thumb" />
        </span>
      </button>
    </div>
  );
}

/** A plain row with a value and no action, such as Text size. */
export function InfoRow({ icon, label, note, value }: { icon: IconName; label: string; note?: string; value?: string }) {
  return (
    <div className="set-row">
      <Icon name={icon} size={20} className="set-icon" />
      <span className="set-text">
        <span className="set-label">{label}</span>
        {note && <span className="caption muted">{note}</span>}
      </span>
      {value && <span className="body-sm muted set-value">{value}</span>}
    </div>
  );
}

export function Group({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="set-group" aria-labelledby={id}>
      <h2 className="set-group-title label" id={id}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function NoteCard({ icon, title, children }: { icon: IconName; title?: string; children: ReactNode }) {
  return (
    <div className="note-card">
      <Icon name={icon} size={20} className="set-icon" />
      <div className="body-sm">
        {title && <p className="label">{title}</p>}
        <p className="muted">{children}</p>
      </div>
    </div>
  );
}
