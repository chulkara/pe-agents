// Offer round with a deadline (Dec 8, after The Advisory IB's competitive process). One date per listing, the same for
// every approved buyer; after it, new offers and revisions stop until an advisor moves or clears it. Mirrors migration
// 20261208110000 for the local demo.
import type {BrokerDb,Viewer} from './brokerage.ts';

export type OfferRound={listingId:string;closesAt:string;note:string;setAt:string};
export type RoundView={listingId:string;closesAt:string;note:string;open:boolean;offers?:number};
export type OwnerRound={listingId:string;closesAt:string;open:boolean;offers:number};

const DAY=864e5;
export const roundClosedMessage='The offer deadline has passed. Your advisor can tell you whether the round reopens.';
function need(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg);}
const roundOf=(db:BrokerDb,listingId:string)=>(db.rounds||[]).find(r=>r.listingId===listingId);
const count=(db:BrokerDb,listingId:string)=>db.offers.filter(o=>o.listingId===listingId&&o.status!=='Withdrawn').length;

export function roundClosed(db:BrokerDb,listingId:string,now=Date.now()){const r=roundOf(db,listingId);return !!r&&Date.parse(r.closesAt)<=now;}

export function setOfferRound(db:BrokerDb,v:Viewer,listingId:string,closesAt:string|null,note='',now=Date.now()):BrokerDb{
  need(v.kind==='advisor'&&v.canWrite,'Only a Kalling advisor can do this.');
  const l=db.listings.find(x=>x.id===listingId);need(l,'Listing not found.');
  const rest=(db.rounds||[]).filter(r=>r.listingId!==listingId);
  if(closesAt===null)return {...db,rounds:rest};
  const t=Date.parse(closesAt);need(Number.isFinite(t),'Choose a date and time.');
  need(['Live','Under LOI'].includes(l.status),'Set an offer deadline once the listing is live.');
  need(t>=now+DAY,'Give buyers at least a day before the deadline.');
  need(t<=now+90*DAY,'Choose a deadline within 90 days.');
  return {...db,rounds:[...rest,{listingId,closesAt:new Date(t).toISOString(),note:note.trim().slice(0,500),setAt:new Date(now).toISOString()}]};
}

export function offerRoundFor(db:BrokerDb,v:Viewer,listingId:string,now=Date.now()):RoundView|null{
  const adv=v.kind==='advisor';
  if(!adv){const b=v.kind==='buyer'?db.buyers.find(x=>x.email===v.email):undefined;
    need(b&&b.status!=='Restricted'&&db.access.some(a=>a.listingId===listingId&&a.buyerId===b.id&&a.status==='Approved'),'Only advisors and approved buyers can see the offer deadline.');}
  const r=roundOf(db,listingId);if(!r)return null;
  return {listingId,closesAt:r.closesAt,note:r.note,open:Date.parse(r.closesAt)>now,...(adv?{offers:count(db,listingId)}:{})};
}

/** The owner's view: the date and how many offers are in, for their own listings. */
export function ownerRounds(db:BrokerDb,listingIds:string[],now=Date.now()):OwnerRound[]{
  return (db.rounds||[]).filter(r=>listingIds.includes(r.listingId)).sort((a,b)=>a.closesAt.localeCompare(b.closesAt))
    .map(r=>({listingId:r.listingId,closesAt:r.closesAt,open:Date.parse(r.closesAt)>now,offers:count(db,r.listingId)}));
}

/** "Friday, January 15 at 5:00 PM ET" in New York time, where every listing is. */
export function deadlineText(iso:string){
  const d=new Date(iso);
  return d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'America/New_York'})+' at '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET';
}
/** "3 days left" / "5 hours left" / "Closed" */
export function timeLeft(iso:string,now=Date.now()){
  const ms=Date.parse(iso)-now;if(ms<=0)return 'Closed';const h=Math.floor(ms/36e5);
  return h>=48?`${Math.floor(h/24)} days left`:h>=1?`${h} hour${h===1?'':'s'} left`:'Less than an hour left';
}
