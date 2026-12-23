// The advisor's runway panel (leapfrog plan, Dec 22): what blocks the close, as steps with a
// checkmark feel - each row names the exact missing piece and jumps to the tab where it is
// cleared. The list comes from the same closing checks that gate preparing the close, so a clear
// runway here means the close package can actually be prepared. Advisor eyes only.
import {useEffect, useState} from 'react';
import {CheckCircle2, Circle, ChevronRight} from 'lucide-react';
import {blockerSteps, type BlockerStep} from '../../lib/controlledClose';
import type {ExecutionStore} from '../../lib/executionStore';
import type {Transaction} from '../../lib/transactions';
import {Panel} from '../design/ui';

export function CloseBlockers({store, t, go}: {store: ExecutionStore; t: Transaction; go: (tab: string) => void}) {
  const [steps, setSteps] = useState<BlockerStep[] | null>(null), [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    store.readiness(t.id).then(r => {if (live) {setSteps(blockerSteps(t, r.blockers)); setError('');}}).catch(e => {if (live) setError((e as Error).message);});
    return () => {live = false;};
  }, [store, t, t.revision]);
  if (error || steps === null) return <Panel title="What blocks the close">{error ? <p className="adv-muted">{error}</p> : <p className="adv-muted">Checking the closing record…</p>}</Panel>;
  return (
    <Panel title="What blocks the close">
      {steps.length === 0 ? (
        <p className="deal-runway-clear"><CheckCircle2 size={18} aria-hidden />Nothing. Every closing check is satisfied: a yes on the close package releases the completion review.</p>
      ) : (
        <>
          <p className="adv-muted">{steps.length === 1 ? '1 step between this deal and a prepared close.' : steps.length + ' steps between this deal and a prepared close.'} Each clears on its own tab.</p>
          <ul className="deal-runway">
            {steps.map((s, i) => (
              <li key={s.where + s.text + i}>
                <Circle size={16} aria-hidden />
                <span>{s.text}</span>
                <button type="button" onClick={() => go(s.where)}>{s.where}<ChevronRight size={13} aria-hidden /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
