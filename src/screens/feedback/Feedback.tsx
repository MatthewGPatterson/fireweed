/**
 * Send feedback: what it's about, the meadow, a note. "Report a wrong status" opens it with the first two filled in.
 * The note goes to VITE_FEEDBACK_URL as JSON; without one (this preview) nothing is sent, and the form says so.
 */
import { useId, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Button, Chip, Icon } from '../../ds/components.tsx';
import { useBack } from '../../components/page.tsx';
import type { CoreData } from '../../lib/data.ts';
import { lastPage } from '../../lib/history.ts';
import { showToast } from '../../lib/toast.ts';
import { SwitchRow } from '../settings/controls.tsx';
import './feedback.css';

const ABOUT = [
  { id: 'wrong-status', label: 'Wrong bloom status' },
  { id: 'broken', label: 'Something’s broken' },
  { id: 'idea', label: 'An idea' },
  { id: 'other', label: 'Something else' },
] as const;

type About = (typeof ABOUT)[number]['id'];

const ENDPOINT = import.meta.env.VITE_FEEDBACK_URL;

export function FeedbackForm({ data }: { data: CoreData }) {
  const [params] = useSearchParams();
  const goBack = useBack('/settings');
  const ids = { about: useId(), meadow: useId(), note: useId(), list: useId(), error: useId() };
  const asked = params.get('about');
  const [about, setAbout] = useState<About | null>(ABOUT.some((a) => a.id === asked) ? (asked as About) : null);
  const meadowId = params.get('meadow');
  const [meadow, setMeadow] = useState(() => data.meadows.meadows.find((m) => m.id === meadowId)?.name ?? '');
  const [note, setNote] = useState('');
  const [withPage, setWithPage] = useState(true);
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const [missing, setMissing] = useState(false);
  const page = lastPage();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setMissing(true);
      document.getElementById(ids.note)?.focus();
      return;
    }
    const payload = {
      about: ABOUT.find((a) => a.id === about)?.label ?? 'Not chosen',
      meadow: meadow.trim() || null,
      note: note.trim(),
      page: withPage ? page : null,
      sentAt: new Date().toISOString(),
    };
    if (!ENDPOINT) {
      showToast('Preview only: this note wasn’t sent anywhere.');
      goBack();
      return;
    }
    setState('sending');
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(String(res.status));
      showToast('Thanks. Your feedback is on its way, and we read all of it.');
      goBack();
    } catch {
      setState('failed');
    }
  };

  return (
    <form className="fb-form" onSubmit={submit} noValidate>
      {!ENDPOINT && (
        <p className="fb-preview caption">
          <Icon name="info" size={16} />
          <span>This preview isn’t connected to an inbox yet, so notes aren’t sent.</span>
        </p>
      )}
      <fieldset className="fb-field">
        <legend className="label" id={ids.about}>
          What’s it about?
        </legend>
        <div className="fb-chips" role="group" aria-labelledby={ids.about}>
          {ABOUT.map((a) => (
            <Chip key={a.id} selected={about === a.id} onClick={() => setAbout(about === a.id ? null : a.id)}>
              {a.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className="fb-field">
        <label className="label" htmlFor={ids.meadow}>
          Meadow (optional)
        </label>
        <input id={ids.meadow} className="fb-input body" list={ids.list} placeholder="Which meadow?" value={meadow} onChange={(e) => setMeadow(e.target.value)} autoComplete="off" />
        <datalist id={ids.list}>
          {data.meadows.meadows.map((m) => (
            <option key={m.id} value={m.name} />
          ))}
        </datalist>
      </div>
      <div className="fb-field">
        <label className="label" htmlFor={ids.note}>
          Your note
        </label>
        <textarea
          id={ids.note}
          className="fb-input fb-note body"
          placeholder="What did you notice? If a status looks wrong, tell us what you saw."
          value={note}
          rows={5}
          aria-invalid={missing && !note.trim()}
          aria-describedby={missing && !note.trim() ? ids.error : undefined}
          onChange={(e) => setNote(e.target.value)}
        />
        {missing && !note.trim() && (
          <p className="caption fb-error" id={ids.error}>
            Write a note before you send it.
          </p>
        )}
      </div>
      {page && (
        <SwitchRow id="fb-page" icon="link" label="Include the page you came from" note={page} checked={withPage} onChange={setWithPage} />
      )}
      {state === 'failed' && (
        <p className="caption fb-error" role="alert">
          Couldn’t send your note. Check your connection and try again; your note is still here.
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" icon="send" block disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send'}
      </Button>
    </form>
  );
}
