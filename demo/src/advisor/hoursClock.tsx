// The advisor-hours clock (leapfrog plan, Dec 22): the minutes Kalling people actually spent on
// this deal, beside the number of drafts the agents prepared, because hours removed is how the
// agents are judged. Advisors log entries by hand; totals are computed in code from those
// entries. Internal to the brokerage - no buyer or seller surface renders this.
import {useEffect, useState} from 'react';
import {Clock3} from 'lucide-react';
import {hoursLabel, type HoursClock as Clock} from '../../lib/advisorHours';
import type {ExecutionStore} from '../../lib/executionStore';
import type {Transaction} from '../../lib/transactions';
import {Button, Field, Panel} from '../design/ui';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});

export function HoursClock({store, t}: {store: ExecutionStore; t: Transaction}) {
  const [clock, setClock] = useState<Clock | null>(null), [loadError, setLoadError] = useState(''), [formError, setFormError] = useState(''), [busy, setBusy] = useState(false), [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    store.hours(t.id).then(c => {if (live) {setClock(c); setLoadError('');}}).catch(e => {if (live) setLoadError((e as Error).message);});
    return () => {live = false;};
    // `t` (not t.id): the advisor data provider re-reads the deal every 20 seconds and hands a
    // fresh object, so a draft finished by an agent or minutes logged by another advisor appear
    // without a reload, the same way the runway panel stays current.
  }, [store, t, version]);
  if (loadError || clock === null) return <Panel title="Hours on this deal">{loadError ? <p className="adv-muted">{loadError}</p> : <p className="adv-muted">Reading the clock…</p>}</Panel>;
  return (
    <Panel title="Hours on this deal">
      <p className="deal-hours-total"><Clock3 size={18} aria-hidden /><span><strong>{hoursLabel(clock.totalMinutes)}</strong> of people time{clock.weekMinutes > 0 ? `, ${hoursLabel(clock.weekMinutes)} in the last 7 days` : ''}.</span></p>
      <p className="adv-muted">The agents prepared {clock.agentDrafts === 1 ? '1 draft' : clock.agentDrafts + ' drafts'} on this deal. Both figures come from this deal's own records.</p>
      <form className="deal-hours-form" onSubmit={e => {
        e.preventDefault(); setBusy(true); setFormError('');
        const f = new FormData(e.currentTarget), el = e.currentTarget;
        void store.logHours(t.id, {minutes: Number(f.get('minutes')), what: String(f.get('what'))})
          .then(() => {el.reset(); setVersion(v => v + 1);})
          .catch(err => setFormError((err as Error).message))
          .finally(() => setBusy(false));
      }}>
        <Field label="Minutes"><input name="minutes" type="number" min="1" max="720" step="1" required /></Field>
        <Field label="What the time went to"><input name="what" type="text" minLength={3} maxLength={120} required placeholder="Call with the owner about the lease" /></Field>
        <Button tone="primary" disabled={busy}>Log time</Button>
        {formError && <p role="alert" className="deal-hours-error">{formError}</p>}
      </form>
      {clock.entries.length > 0 && (
        <ul className="deal-hours-list">
          {clock.entries.slice(0, 6).map(e => (
            <li key={e.id}><span className="deal-hours-when">{day(e.at)}</span> {hoursLabel(e.minutes)} - {e.what} <span className="adv-muted">({e.advisorName})</span></li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
