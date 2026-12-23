// The glass pipeline (leapfrog plan, Dec 22): the seller and the buyer see the same live tracker,
// computed from the one transaction record - what stage, how many days in, what is blocking now,
// and who owes what. The numbers are identical for every party because they come from the same
// records; the only difference is which titles a party may read: an item not shared with them is
// counted but named only as being with the advisor, so the tracker never leaks a confidential
// title. Nothing here is estimated or written by a model.
import {latestLoi, actorKey, txWriter, deadlineOverdue, deadlineDate, type TxDb, type Transaction, type ExecutionActor, type DiligenceItem, type ClosingCondition, type Deadline} from './transactions.ts';
import {itemCurrent} from './sharedDiligence.ts';
import {conditionCurrent} from './closingTimeline.ts';
import {closingBlockers} from './controlledClose.ts';

/** The deadline in plain words, dates only: times and unconfirmed dates read as what they are. */
export const dueText = (d: Deadline) => d.kind === 'Unknown' ? 'date to confirm' : d.kind === 'Time' ? 'by ' + new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', dateStyle: 'medium'}).format(new Date(d.instant)) : (x => /^\d{4}-\d{2}-\d{2}$/.test(x) ? 'by ' + new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', dateStyle: 'medium'}).format(new Date(x + 'T12:00:00Z')) : 'date to confirm')(deadlineDate(d));

export const glassStages = ['Letter of intent', 'Diligence', 'Closing conditions', 'Ready to close', 'Closed'] as const;
export type GlassBlocker = {title: string; due: string; kind: 'question' | 'condition'; overdue: boolean; mine: boolean};
export type GlassPipeline = {
  stage: string; step: number; steps: number; stopped: boolean;
  startedOn: string; daysIn: number; closedOn?: string;
  blocking: GlassBlocker[]; blockingHidden: number;
  owes: {who: string; count: number}[];
  /** How many of the standing closing checks (the same ones that gate preparing the close) are
   * not yet satisfied. The same number for every party; the check names stay with the advisor. */
  closeChecks: number;
};

/** Whole calendar days between the record's start date and a calendar date, the same convention
 * as the hosted calculation: date minus date, never an instant, so both layers agree all day. */
const nyDate = (at: number) => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(at));
const days = (from: string, toDate: string) => Math.max(0, Math.round((Date.parse(toDate + 'T00:00:00Z') - Date.parse(from.slice(0, 10) + 'T00:00:00Z')) / 864e5));

/** One tracker for everyone, from the one record. Pass the party's own actor: counts and days are
 * the same for all parties; titles follow what that party may already read elsewhere in the room. */
export function glassPipeline(d: TxDb, t: Transaction, a: ExecutionActor, at = Date.now()): GlassPipeline {
  const mayName = (audience: string[]) => txWriter(a) || a.kind === 'advisor' || audience.includes(actorKey(a));
  const openItem = (i: DiligenceItem) => !itemCurrent(d, t, i);
  const openCondition = (c: ClosingCondition) => c.required && !conditionCurrent(d, t, c);

  // The stage, from the record: a reviewed letter first, then questions, then conditions.
  const loiDone = !!latestLoi(t)?.review, items = t.items, conditions = t.conditions;
  const itemsOpen = items.filter(openItem), conditionsOpen = conditions.filter(openCondition);
  // Ready to close only when the standing closing checks - the same ones that gate preparing the
  // close - are all satisfied: reviewed letter, confirmed obligations, financial diligence, the
  // minimum conditions recorded and every required one fully current.
  const closeChecks = t.state === 'Closed' || t.state === 'Abandoned' ? 0 : closingBlockers(d, t).length;
  let step = !loiDone ? 1 : itemsOpen.length ? 2 : closeChecks ? 3 : 4;
  if (t.state === 'Closed') step = 5;
  const stopped = t.state === 'Abandoned';
  const stage = stopped ? 'Stopped' : ['The letter of intent is being signed', 'Working through diligence questions', 'Clearing the closing conditions', 'Ready to close', 'Closed'][step - 1];

  // What is blocking now: unanswered blocking questions and uncleared required conditions.
  const now: {title: string; due: string; kind: GlassBlocker['kind']; overdue: boolean; mine: boolean; named: boolean}[] = [
    ...itemsOpen.filter(i => i.blocking).map(i => ({title: i.title, due: dueText(i.due), kind: 'question' as const, overdue: deadlineOverdue(i.due, at), mine: i.audience.includes(actorKey(a)), named: mayName(i.audience)})),
    ...conditionsOpen.map(c => ({title: c.title, due: dueText(c.due), kind: 'condition' as const, overdue: deadlineOverdue(c.due, at), mine: c.audience.includes(actorKey(a)), named: mayName(c.audience)})),
  ];
  const blocking = now.filter(x => x.named).map(({named: _n, ...x}) => x);

  // Who owes what: every open question and condition, counted by its recorded owner. A party sees
  // the same counts; owners of records not shared with them are grouped with the advisor.
  const owes = new Map<string, number>();
  for (const r of [...itemsOpen, ...conditionsOpen]) {
    const who = (txWriter(a) || a.kind === 'advisor' || ('audience' in r && r.audience.includes(actorKey(a)))) ? (r.owner.trim() || 'Unassigned') : 'With your advisor';
    owes.set(who, (owes.get(who) || 0) + 1);
  }

  const close = t.closes.at(-1);
  return {
    stage, step, steps: glassStages.length, stopped,
    startedOn: t.createdAt.slice(0, 10),
    daysIn: days(t.createdAt, t.state === 'Closed' && close ? close.date : nyDate(at)),
    ...(t.state === 'Closed' && close ? {closedOn: close.date} : {}),
    blocking, blockingHidden: now.length - blocking.length, closeChecks,
    owes: [...owes.entries()].map(([who, count]) => ({who, count})).sort((x, y) => y.count - x.count || x.who.localeCompare(y.who)),
  };
}
