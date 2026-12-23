// The advisor-hours clock. Hours removed is how the agents are judged, so every deal carries a
// simple log of the minutes Kalling people actually spent on it. Entries are written by advisors
// by hand, totals are computed in code, and nothing here is ever shown to a buyer or seller.
import type {TxDb,ExecutionActor} from './transactions.ts';
import {requireTx,transaction} from './transactions.ts';

export type HoursEntry={id:string;transactionId:string;advisorId:string;advisorName:string;minutes:number;what:string;at:string};
export type HoursInput={minutes:number;what:string};
export type HoursClock={totalMinutes:number;weekMinutes:number;entries:HoursEntry[];agentDrafts:number};

export const MAX_ENTRY_MINUTES=720; // one entry covers at most half a day; log long days as parts

export function validateHours(i:HoursInput){
 requireTx(Number.isSafeInteger(i.minutes)&&i.minutes>=1&&i.minutes<=MAX_ENTRY_MINUTES,'Log whole minutes, from 1 to 720 per entry.');
 const what=i.what.trim();
 requireTx(what.length>=3&&what.length<=120,'Say in a few words what the time went to (3 to 120 characters).');
 return {minutes:i.minutes,what};
}

/** Minutes within the 7 days ending at `at`, inclusive of now. */
const inWeek=(entry:string,at:number)=>{const t=Date.parse(entry);return t<=at&&at-t<7*864e5;};

export const hoursLabel=(minutes:number)=>{const h=Math.floor(minutes/60),m=minutes%60;return h&&m?`${h}h ${m}m`:h?`${h}h`:`${m}m`;};

/** The clock for one deal, computed from its own records: logged minutes, and the number of
 * agent-prepared drafts on the same deal, so the panel can state both sides of the trade. */
export function hoursClock(entries:HoursEntry[],agentDrafts:number,at=Date.now()):HoursClock{
 const mine=[...entries].sort((a,b)=>b.at.localeCompare(a.at));
 return {
  totalMinutes:mine.reduce((n,e)=>n+e.minutes,0),
  weekMinutes:mine.filter(e=>inWeek(e.at,at)).reduce((n,e)=>n+e.minutes,0),
  entries:mine,
  agentDrafts,
 };
}

export function listHours(d:TxDb,a:ExecutionActor,transactionId:string):HoursEntry[]{
 const t=transaction(d,transactionId,a);
 requireTx(a.kind==='advisor','The hours clock is internal to the brokerage.');
 return (d.advisorHours||[]).filter(e=>e.transactionId===t.id);
}

export function logHours(d:TxDb,a:ExecutionActor,transactionId:string,i:HoursInput):TxDb{
 const t=transaction(d,transactionId,a);
 requireTx(a.kind==='advisor','Only a brokerage advisor logs hours.');
 requireTx(a.role!=='viewer','A firm viewer reads the clock; logging needs an advisor seat.');
 const v=validateHours(i);
 const e:HoursEntry={id:crypto.randomUUID(),transactionId:t.id,advisorId:a.id,advisorName:a.name,minutes:v.minutes,what:v.what,at:new Date().toISOString()};
 return {...d,advisorHours:[...(d.advisorHours||[]),e]};
}

