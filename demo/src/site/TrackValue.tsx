// Track your company's value (Dec 8, after Zillow's Zestimate): save today's estimate in this browser, come back next
// quarter, update the numbers and see how the value moved. Nothing is sent to Kalling.
import {useState} from 'react';
import {money,type HvacInputs,type Valuation} from '../../lib/hvacValuation';
import {VALUE_HISTORY_KEY,readHistory,saveEstimate,valueChange,monthYear,dayMonthYear,type SavedEstimate} from '../../lib/valueHistory';

export type ValueHistory={list:SavedEstimate[];save:(e:SavedEstimate)=>void;forget:()=>void};
const read=()=>{try{return readHistory(localStorage.getItem(VALUE_HISTORY_KEY));}catch{return [];}};
export function useValueHistory():ValueHistory{
  const [list,setList]=useState(read);
  return {list,
    save:e=>{const next=saveEstimate(read(),e);try{localStorage.setItem(VALUE_HISTORY_KEY,JSON.stringify(next));}catch{/* private mode: this visit only */}setList(next);},
    forget:()=>{try{localStorage.removeItem(VALUE_HISTORY_KEY);}catch{/* nothing saved */}setList([]);}};
}

export function TrackValue({history,v,inputs,answered}:{history:ValueHistory;v:Valuation;inputs:HvacInputs;answered:ReadonlySet<keyof HvacInputs>}){
  const [saved,setSaved]=useState(false),{list}=history,change=valueChange(list),today=new Date().toISOString().slice(0,10);
  const same=list[0]&&list[0].at.slice(0,10)===today&&list[0].mid===v.mid;
  const save=()=>{history.save({at:new Date().toISOString(),low:v.low,mid:v.mid,high:v.high,answers:Object.fromEntries([...answered].map(k=>[k,inputs[k]]))});setSaved(true);};
  return <section className="ks-track" aria-labelledby="ks-track-h">
    <h2 id="ks-track-h">Track your value</h2>
    {change&&<p className={'ks-track-change '+(change.delta>=0?'up':'down')}>{change.delta===0?`No change since ${monthYear(change.since)}.`:`${change.delta>0?'Up':'Down'} ${money(Math.abs(change.delta))} since ${monthYear(change.since)}.`}</p>}
    <p>{saved||same?'Saved. Come back next quarter, update your numbers and see how your value moved.':'Not ready to sell? Save today’s estimate and update it each quarter to see your company’s value over time.'}</p>
    {!same&&<button type="button" className="ks-btn ks-btn-dark" onClick={save}>{list.length?'Save this estimate':'Save my estimate'}</button>}
    {list.length>0&&<ol className="ks-track-list" aria-label="Your saved estimates">{list.map(e=><li key={e.at}><span>{dayMonthYear(e.at)}</span><strong>{money(e.low)} to {money(e.high)}</strong></li>)}</ol>}
    <p className="ks-fine">Saved only in this browser. Kalling doesn’t see it unless you ask for a review.{list.length>0&&<> <button type="button" className="ks-link" onClick={()=>{history.forget();setSaved(false);}}>Forget my saved estimates</button></>}</p>
  </section>;
}
