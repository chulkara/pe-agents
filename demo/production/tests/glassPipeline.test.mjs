// The glass pipeline in the hosted projection: the seller, the buyer and the advisor get the same
// counts and days, computed on the full record before the party projection filters titles; a
// record not shared with a party is counted but named only as being with the advisor.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';
import {executionFixture,signedLoi} from './execution-helpers.mjs';
import {request} from '../../tests/transaction-fixture.mjs';
let s;before(async()=>{s=await executionFixture();});after(()=>s?.db.close());
const glass=async u=>(await s.load(u)).glass;
const diligence=async(action,p)=>{const t=(await s.load()).transaction;return s.one(s.owner,'select public.kalling_execution_diligence($1,$2,$3,$4)',[s.id,t.revision,action,p]);};

test('before a reviewed letter every party reads step 1 and day 0',async()=>{
  for(const u of [s.owner,s.seller,s.buyer]){
    const g=await glass(u);
    assert.equal(g.step,1);assert.match(g.stage,/letter of intent/i);
    assert.equal(g.daysIn,0);assert.equal(g.stopped,false);
    assert.deepEqual(g.owes,[]);assert.deepEqual(g.blocking,[]);assert.equal(g.blockingHidden,0);
  }
});

test('open questions give every party the same counts; hidden titles stay with the advisor',async()=>{
  await signedLoi(s);
  assert.equal((await glass(s.buyer)).step,3,'a reviewed letter with nothing open yet is at the conditions stage');
  await diligence('item',{...request,audience:['seller','buyer']});
  await diligence('item',{...request,title:'Reconcile the owner add-backs',owner:'Fictional Owner',audience:['seller'],blocking:true});
  // One connection, one auth context at a time: read the three parties in turn, never concurrently.
  const adv=await glass(s.owner),sel=await glass(s.seller),buy=await glass(s.buyer);
  for(const g of [adv,sel,buy]){
    assert.equal(g.step,2,'diligence');
    assert.equal(g.owes.reduce((n,x)=>n+x.count,0),2,'same total for everyone');
    assert.equal(g.blocking.length+g.blockingHidden,2,'two blocking questions in the way, shared or not');
    assert.equal(g.closeChecks,adv.closeChecks,'the same closing-check count for every party');
  }
  assert.ok(adv.closeChecks>0,'the standing closing checks are counted');
  assert.equal(buy.blockingHidden,1,'the unshared blocker is counted for the buyer, not named');
  assert.ok(sel.blocking.some(b=>b.title==='Reconcile the owner add-backs'),'the seller reads their own title');
  assert.ok(buy.owes.some(x=>x.who==='With your advisor'&&x.count===1),'the buyer counts the unshared item with the advisor');
  assert.ok(sel.owes.some(x=>x.who==='Fictional Owner'),'the seller reads the owner name on their own item');
  assert.ok(adv.blocking.some(b=>b.kind==='question'&&b.title===request.title&&/by |date to confirm/.test(b.due)));
  assert.ok(buy.blocking.some(b=>b.title===request.title),'the shared blocking title is named to the buyer');
});

test('a timed deadline reads as past due from its instant, not the next day',async()=>{
  const hourAgo=new Date(Date.now()-3600000).toISOString();
  await diligence('item',{...request,title:'Deliver the signed lease consent',audience:['seller','buyer'],due:{kind:'Time',instant:hourAgo,timezone:'America/New_York'}});
  const g=await glass(s.buyer);
  const b=g.blocking.find(x=>x.title==='Deliver the signed lease consent');
  assert.ok(b,'the timed blocker is named to the buyer');
  assert.equal(b.overdue,true,'an instant an hour past is overdue today, not tomorrow');
});
