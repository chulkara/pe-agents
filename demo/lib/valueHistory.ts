// Track your company's value (Dec 8, after Zillow's Zestimate): an owner who isn't ready to sell saves today's
// estimate in this browser and comes back to update it. Kept only on this device; nothing is sent to Kalling.
import type {HvacInputs} from './hvacValuation.ts';

export const VALUE_HISTORY_KEY='kalling-value-history-v1';
export const MAX_SAVED=12;
export type SavedEstimate={at:string;answers:Partial<HvacInputs>;low:number;mid:number;high:number};

const num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const keys:(keyof HvacInputs)[]=['revenue','ownerPay','netProfit','addBacks','maintenancePct','agreements','commercialPct','newConstructionPct','technicians','ownerRole','topCustomerPct','years','trend','licenseHolder'];
/** Saved estimates, newest first. Anything unreadable is dropped rather than trusted. */
export function readHistory(raw:string|null):SavedEstimate[]{
  try{const list=JSON.parse(raw||'[]');if(!Array.isArray(list))return [];
    return list.filter(e=>e&&typeof e.at==='string'&&!Number.isNaN(Date.parse(e.at))&&num(e.low)&&num(e.mid)&&num(e.high)&&e.answers&&typeof e.answers==='object')
      .map(e=>({at:e.at,low:e.low,mid:e.mid,high:e.high,answers:Object.fromEntries(keys.filter(k=>k in e.answers&&(typeof e.answers[k]==='number'?num(e.answers[k]):typeof e.answers[k]==='string')).map(k=>[k,e.answers[k]]))}))
      .sort((a,b)=>b.at.localeCompare(a.at)).slice(0,MAX_SAVED);}
  catch{return [];}
}
/** Add today's estimate. A second save on the same day replaces that day's, so the list is one entry per day. */
export function saveEstimate(list:SavedEstimate[],e:SavedEstimate):SavedEstimate[]{
  const day=e.at.slice(0,10);
  return [e,...list.filter(x=>x.at.slice(0,10)!==day)].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,MAX_SAVED);
}
/** How the latest estimate moved since the one before it. */
export function valueChange(list:SavedEstimate[]):{delta:number;since:string}|null{
  return list.length<2?null:{delta:list[0].mid-list[1].mid,since:list[1].at};
}
/** The owner's own answers from the latest save, to fill the page in on a return visit. */
export function lastAnswers(list:SavedEstimate[]):{inputs:Partial<HvacInputs>;keys:(keyof HvacInputs)[]}|null{
  const e=list[0];if(!e)return null;return {inputs:e.answers,keys:Object.keys(e.answers) as (keyof HvacInputs)[]};
}
/** "March 2027" */
export const monthYear=(iso:string)=>new Date(iso).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
export const dayMonthYear=(iso:string)=>new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
