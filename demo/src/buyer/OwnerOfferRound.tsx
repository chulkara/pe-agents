import {useEffect,useState} from 'react';
import type {PortalStore} from '../../lib/portalStore';
import {deadlineText,timeLeft,type OwnerRound} from '../../lib/offerRounds';

const offersIn=(n:number)=>n===0?'No offers yet':n===1?'1 offer so far':`${n} offers so far`;

/** The owner's line about the offer deadline: the date, time left and how many offers are in. Nothing shows without a deadline. */
export function OwnerOfferRound({store,portalId}:{store:PortalStore;portalId:string}){
  const [rounds,setRounds]=useState<OwnerRound[]>([]);
  useEffect(()=>{let live=true;const load=()=>store.offerRounds(portalId).then(r=>{if(live)setRounds(r);}).catch(()=>{});void load();
    const t=setInterval(()=>{if(document.visibilityState!=='hidden')void load();},60000);return()=>{live=false;clearInterval(t);};},[store,portalId]);
  if(!rounds.length)return null;
  return <section className="portal-section portal-round" id="portal-offer-deadline" aria-live="polite">
    <h2>Offer deadline</h2>
    {rounds.map(r=><p key={r.listingId}>{r.open
      ?<><b>Buyers have until {deadlineText(r.closesAt)}</b> ({timeLeft(r.closesAt).toLowerCase()}). {offersIn(r.offers)}. Every approved buyer has the same date, so you can compare offers together. Your advisor shares each one with you here.</>
      :<><b>The deadline passed on {deadlineText(r.closesAt)}.</b> {r.offers===0?'No offers came in.':r.offers===1?'1 offer came in.':`${r.offers} offers came in.`} Your advisor will go through them with you and can reopen the round if you want more time.</>}</p>)}
  </section>;
}
