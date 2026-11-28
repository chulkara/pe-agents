// The hosted transaction view for sellers and buyers must match the local projection (Codex review of #39):
// a recorded signed letter reads as signed before its PDF is shared, and no names reach the parties
// until both identity permissions are recorded.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {executionFixture,signedLoi,source} from './execution-helpers.mjs';import {request} from '../../tests/transaction-fixture.mjs';
let s,f;before(async()=>{s=await executionFixture();});after(()=>s?.db.close());
const diligence=async(action,p,user=s.owner)=>{const t=(await s.load(user)).transaction;return s.one(user,'select public.kalling_execution_diligence($1,$2,$3,$4)',[s.id,t.revision,action,p]);};
const identity=async side=>{const t=(await s.load()).transaction;return s.one(s.owner,'select public.kalling_execution_loi($1,$2,$3,$4)',[s.id,t.revision,'identity',{side,external:true,source:source(f),note:`The ${side} approved minimum counterparty identity disclosure for this selected transaction.`}]);};

test('before any letter, parties see loiRecorded as false',async()=>{
  for(const u of [s.seller,s.buyer])assert.equal((await s.load(u)).transaction.loiRecorded,false);
});

test('a recorded signed letter reads as recorded for both parties, even when its PDF is not shared with them',async()=>{
  f=await signedLoi(s);
  for(const u of [s.seller,s.buyer]){const t=(await s.load(u)).transaction;assert.equal(t.loiRecorded,true);
    for(const l of t.lois){assert.equal(l.sellerEntity,'Seller','no seller entity without identity permission');assert.deepEqual(l.signatories,[],'no signatories without identity permission');assert.notEqual(l.buyerEntity,'Fictional Buyer LLC');}}
  assert.equal((await s.load()).transaction.lois[0].sellerEntity,'Fictional Seller LLC','the advisor still sees the recorded names');
});

test('the requester of a shared question stays blank for the parties until both identity permissions exist',async()=>{
  await diligence('item',request);
  const adv=(await s.load()).transaction.items.find(i=>i.title===request.title);assert.equal(adv.requestor,'Fictional Buyer');
  for(const u of [s.seller,s.buyer]){const i=(await s.load(u)).transaction.items.find(x=>x.title===request.title);assert.ok(i,'the shared request is visible');assert.equal(i.requestor,'','no requester name without identity permission');}
  await identity('seller');
  for(const u of [s.seller,s.buyer])assert.equal((await s.load(u)).transaction.items.find(x=>x.title===request.title).requestor,'','one side alone is not enough');
  await identity('buyer');
  for(const u of [s.seller,s.buyer]){const t=(await s.load(u)).transaction;assert.equal(t.items.find(x=>x.title===request.title).requestor,'Fictional Buyer','both permissions recorded: the name may show');
    for(const l of t.lois)assert.equal(l.sellerEntity,'Fictional Seller LLC');}
});
