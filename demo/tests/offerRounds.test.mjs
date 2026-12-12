import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../lib/offerRounds.ts';
import {localBrokerStore,LOCAL_BROKER_KEY} from '../lib/brokerStore.ts';

function kv(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};}
const advisor={kind:'advisor',name:'Karan',canWrite:true};
const profile={name:'Alex Morgan',phone:'',type:'Owner-operator',company:'',funds:'$500K to $1M',financing:['SBA 7(a) loan'],experience:'Ten years running field operations for a regional mechanical contractor.',regions:['Central Jersey'],maxPrice:4000000};
const terms={kind:'Letter of intent',price:3e6,cashAtClose:2.5e6,sellerNote:5e5,earnout:0,financing:'SBA 7(a)',closeDays:90,conditions:'Subject to diligence'};
const DAY=864e5;

async function approvedBuyer(k,email='alex@buyer.test'){
  const adv=localBrokerStore(advisor,k),buyer=localBrokerStore({kind:'buyer',email},k);
  const l=await buyer.listing('KL-1047');await buyer.saveProfile(profile);
  await buyer.requestAccess(l,'Alex Morgan',true,'Interested in Central Jersey residential service.');
  const req=(await adv.requests()).find(r=>r.status==='Pending');await adv.decide(req.id,'Approved','Welcome.');
  return {adv,buyer,l};
}
function moveDeadline(k,listingId,iso){const d=JSON.parse(k.getItem(LOCAL_BROKER_KEY));d.rounds=d.rounds.map(r=>r.listingId===listingId?{...r,closesAt:iso}:r);k.setItem(LOCAL_BROKER_KEY,JSON.stringify(d));}

test('only a writing advisor sets the deadline, on a live listing, between a day and 90 days out',async()=>{
  const k=kv(),{adv,buyer,l}=await approvedBuyer(k);
  const in5=new Date(Date.now()+5*DAY).toISOString();
  await assert.rejects(()=>buyer.setOfferRound(l.id,in5,''),/advisor/);
  await assert.rejects(()=>localBrokerStore({kind:'advisor',name:'Viewer',canWrite:false},k).setOfferRound(l.id,in5,''),/advisor/);
  await assert.rejects(()=>adv.setOfferRound(l.id,new Date(Date.now()+3600e3).toISOString(),''),/at least a day/);
  await assert.rejects(()=>adv.setOfferRound(l.id,new Date(Date.now()+91*DAY).toISOString(),''),/90 days/);
  await assert.rejects(()=>adv.setOfferRound(l.id,'not a date',''),/date and time/);
  const draft=await adv.saveListing({headline:'Draft HVAC company'});
  await assert.rejects(()=>adv.setOfferRound(draft,in5,''),/live/);
  assert.equal(await adv.offerRound(l.id),null);
  await adv.setOfferRound(l.id,in5,'  Best and final terms by the date.  ');
  const r=await adv.offerRound(l.id);assert.equal(r.open,true);assert.equal(r.offers,0);assert.equal(r.note,'Best and final terms by the date.');
  await adv.setOfferRound(l.id,null,'');assert.equal(await adv.offerRound(l.id),null);
});

test('approved buyers see the same date without the offer count; others are refused',async()=>{
  const k=kv(),{adv,buyer,l}=await approvedBuyer(k);
  await adv.setOfferRound(l.id,new Date(Date.now()+5*DAY).toISOString(),'');
  await buyer.offer(l.id,terms);
  const seen=await buyer.offerRound(l.id);assert.equal(seen.open,true);assert.equal('offers' in seen,false);
  assert.equal((await adv.offerRound(l.id)).offers,1);
  await assert.rejects(()=>localBrokerStore({kind:'buyer',email:'other@x.co'},k).offerRound(l.id),/approved buyers/);
  await assert.rejects(()=>localBrokerStore({kind:'public'},k).offerRound(l.id),/approved buyers/);
});

test('after the deadline new offers and revisions stop until the advisor clears or moves it',async()=>{
  const k=kv(),{adv,buyer,l}=await approvedBuyer(k);
  await buyer.offer(l.id,terms);const [o]=await adv.offers();
  await adv.setOfferRound(l.id,new Date(Date.now()+2*DAY).toISOString(),'');
  moveDeadline(k,l.id,new Date(Date.now()-60e3).toISOString());
  assert.equal((await buyer.offerRound(l.id)).open,false);
  await assert.rejects(()=>buyer.offer(l.id,terms),/deadline has passed/);
  await assert.rejects(()=>buyer.offerDesk.revise(o.id,1,{...terms,price:3.1e6,cashAtClose:2.6e6}),/deadline has passed/);
  await adv.setOfferRound(l.id,new Date(Date.now()+3*DAY).toISOString(),'Reopened for one more week.');
  await buyer.offerDesk.revise(o.id,1,{...terms,price:3.1e6,cashAtClose:2.6e6});
  assert.equal((await buyer.offerDesk.versions(o.id)).length,2);
});

test('owner view, deadline wording and time left',()=>{
  const now=Date.parse('2027-01-10T15:00:00Z');
  const db={offers:[{listingId:'a',status:'Submitted'},{listingId:'a',status:'Withdrawn'},{listingId:'b',status:'Submitted'}],
    rounds:[{listingId:'b',closesAt:'2027-01-09T22:00:00.000Z',note:'',setAt:''},{listingId:'a',closesAt:'2027-01-15T22:00:00.000Z',note:'x',setAt:''},{listingId:'c',closesAt:'2027-01-20T22:00:00.000Z',note:'',setAt:''}]};
  assert.deepEqual(R.ownerRounds(db,['a','b'],now),[
    {listingId:'b',closesAt:'2027-01-09T22:00:00.000Z',open:false,offers:1},
    {listingId:'a',closesAt:'2027-01-15T22:00:00.000Z',open:true,offers:1}]);
  assert.equal(R.roundClosed(db,'b',now),true);assert.equal(R.roundClosed(db,'a',now),false);assert.equal(R.roundClosed(db,'z',now),false);
  assert.equal(R.deadlineText('2027-01-15T22:00:00.000Z'),'Friday, January 15 at 5:00 PM ET');
  assert.equal(R.timeLeft('2027-01-15T22:00:00.000Z',now),'5 days left');
  assert.equal(R.timeLeft('2027-01-10T20:00:00.000Z',now),'5 hours left');
  assert.equal(R.timeLeft('2027-01-10T16:00:00.000Z',now),'1 hour left');
  assert.equal(R.timeLeft('2027-01-10T15:30:00.000Z',now),'Less than an hour left');
  assert.equal(R.timeLeft('2027-01-10T14:00:00.000Z',now),'Closed');
});

test('local demo: withdrawing a made-up offer id or someone else\'s offer gives the same answer',async()=>{
  const k=kv(),{adv,buyer,l}=await approvedBuyer(k);await buyer.offer(l.id,terms);const [o]=await adv.offers();
  const other=localBrokerStore({kind:'buyer',email:'other@x.co'},k);
  const msg=p=>p.then(()=>'ok',e=>e.message);
  const real=await msg(other.setOffer(o.id,'Withdrawn','')),made=await msg(other.setOffer('made-up','Withdrawn',''));
  assert.equal(real,made);assert.match(real,/only withdraw your own open offer/);
  assert.match(await msg(adv.setOffer('made-up','Declined','')),/Offer not found/);
});
