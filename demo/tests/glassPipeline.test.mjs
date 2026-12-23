import test from 'node:test';import assert from 'node:assert/strict';
import {transactionFixture,fileInput,source,request,conditionInput,advisor} from './transaction-fixture.mjs';
import {glassPipeline,glassStages} from '../lib/glassPipeline.ts';
import {addFile,reviewFile} from '../lib/transactionFiles.ts';
import {saveLoi,confirmLoi} from '../lib/transactions.ts';
import {saveItem,respondItem,reviewItem} from '../lib/sharedDiligence.ts';
import {saveCondition,reviewCondition} from '../lib/closingTimeline.ts';

// The glass pipeline: one tracker for everyone, from the one record. Counts and days are the same
// for the seller, the buyer and the advisor; only which titles a party may read differs.
const tx=d=>d.transactions[0];

function signedLoi(){
  let {d,t,buyer,seller}=transactionFixture();
  const f=fileInput(t);d=addFile(d,tx(d),advisor,f);d=reviewFile(d,tx(d),advisor,f.id,'Reviewed the fictional signed letter against the reviewed offer version.');
  d=saveLoi(d,tx(d),advisor,{fileId:f.id,offerVersion:1,sellerEntity:'Fictional Seller LLC',buyerEntity:'Fictional Buyer LLC',structure:'Asset purchase',executionDate:'2026-12-01',signatories:[{side:'seller',name:'Fictional Owner',role:'Member',source:source(f)},{side:'buyer',name:'Fictional Buyer',role:'Manager',source:source(f)}]});
  d=confirmLoi(d,tx(d),advisor,{source:source(f),note:'Fictional signatures reviewed against the stored document.'});
  return {d,buyer,seller,f};
}

test('before a reviewed letter, the stage is the letter; counts are zero',()=>{
  const {d,t,buyer,seller}=transactionFixture();
  for(const a of [advisor,buyer,seller]){
    const g=glassPipeline(d,t,a);
    assert.equal(g.step,1);assert.match(g.stage,/letter of intent/i);
    assert.equal(g.stopped,false);assert.deepEqual(g.owes,[]);assert.deepEqual(g.blocking,[]);
    assert.equal(g.daysIn,0);assert.equal(g.steps,glassStages.length);
  }
});

test('open questions move the stage to diligence; every party sees the same counts',()=>{
  let {d,buyer,seller}=signedLoi();
  d=saveItem(d,tx(d),advisor,{...request});
  d=saveItem(d,tx(d),advisor,{...request,title:'Confirm the lease assignment terms',owner:'Fictional Owner',audience:['seller'],blocking:true});
  for(const a of [advisor,buyer,seller]){
    const g=glassPipeline(d,tx(d),a);
    assert.equal(g.step,2,'diligence');
    assert.equal(g.owes.reduce((n,x)=>n+x.count,0),2,'same total for everyone');
    assert.equal(g.blocking.length+g.blockingHidden,2,'two blocking questions in the way, shared or not');
  }
  // The buyer may not read the seller-only title; the counts still include it.
  const gb=glassPipeline(d,tx(d),buyer);
  assert.equal(gb.blockingHidden,1,'the unshared blocker is counted, not named');
  assert.ok(gb.owes.some(x=>x.who==='With your advisor'&&x.count===1),'the hidden item is counted with the advisor');
  const gs=glassPipeline(d,tx(d),seller);
  assert.equal(gs.blockingHidden,0);
  assert.ok(gs.blocking.some(b=>b.title==='Confirm the lease assignment terms'),'the seller reads their own title');
  assert.ok(gs.owes.some(x=>x.who==='Fictional Owner'),'the seller reads the owner name on their own item');
  const ga=glassPipeline(d,tx(d),advisor);
  assert.ok(ga.blocking.some(b=>b.kind==='question'&&b.title===request.title));
});

test('ready to close waits for the same checks that gate preparing the close',()=>{
  let {d,buyer,seller,f}=signedLoi();
  d=saveItem(d,tx(d),advisor,{...request});
  const item=()=>tx(d).items[0];
  d=respondItem(d,tx(d),advisor,{id:item().id,response:'The fictional schedule reconciles to recorded revenue.',sources:[source(f)],status:'Submitted',nextAction:'Review the reconciliation.'});
  d=reviewItem(d,tx(d),advisor,{id:item().id,revision:item().revision,decision:'Resolved',note:'Reconciled against the stored fictional schedule.'});
  d=saveCondition(d,tx(d),advisor,{...conditionInput('Escrow'),stage:'Receipt confirmed',details:{coordinator:'Fictional Counsel',amount:'25000',currency:'USD',requirement:'Stated in the fictional letter',receipt:'Fictional receipt reviewed'},sources:[source(f)]});
  const g2=glassPipeline(d,tx(d),buyer);
  assert.equal(g2.step,3,'conditions stage while the condition awaits confirmation');
  assert.ok(g2.blocking.some(b=>b.kind==='condition'),'the uncleared condition is in the way');
  const c=()=>tx(d).conditions[0];
  d=reviewCondition(d,tx(d),advisor,{id:c().id,revision:c().revision,professional:'Fictional Counsel',note:'Receipt of the fictional escrow amount confirmed in writing by the coordinator.'});
  // One resolved question and one cleared condition are not readiness: the standing closing
  // checks (obligations, financial diligence, the other minimum conditions) still hold step 3.
  let shared=-1;
  for(const a of [advisor,buyer,seller]){
    const g=glassPipeline(d,tx(d),a);
    assert.equal(g.step,3,'still clearing: the closing checks are not satisfied');
    assert.ok(g.closeChecks>0,'the remaining checks are counted');
    assert.deepEqual(g.blocking,[]);assert.equal(g.blockingHidden,0);assert.deepEqual(g.owes,[]);
    assert.ok(shared===-1||g.closeChecks===shared,'the same count for every party');shared=g.closeChecks;
  }
});

test('the day count moves on calendar dates, the hosted convention, not on an hour of day',()=>{
  const {d,buyer}=signedLoi();
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const start=new Date(Date.parse(today+'T00:00:00Z')-3*864e5).toISOString().slice(0,10)+'T15:00:00.000Z';
  const d2={...d,transactions:[{...tx(d),createdAt:start}]};
  assert.equal(glassPipeline(d2,tx(d2),buyer).daysIn,3,'three calendar days, whatever the hour');
});

test('a stopped negotiation says so',()=>{
  let {d,buyer}=signedLoi();
  d={...d,transactions:[{...tx(d),state:'Abandoned'}]};
  const g=glassPipeline(d,tx(d),buyer);
  assert.equal(g.stopped,true);assert.equal(g.stage,'Stopped');
});
