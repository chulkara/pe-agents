// The hosted transaction view for sellers and buyers must match the local projection (Codex review of #39):
// a recorded signed letter reads as signed before its PDF is shared, and no names reach the parties
// until both identity permissions are recorded.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {executionFixture,signedLoi,source} from './execution-helpers.mjs';import {request} from '../../tests/transaction-fixture.mjs';
let s,f,cpa;before(async()=>{s=await executionFixture();});after(()=>s?.db.close());
const diligence=async(action,p,user=s.owner)=>{const t=(await s.load(user)).transaction;return s.one(user,'select public.kalling_execution_diligence($1,$2,$3,$4)',[s.id,t.revision,action,p]);};
const grant=async(file,to)=>{await s.one(s.owner,'select public.kalling_execution_file_review($1,$2)',[file.id,'Reviewed the current fictional signed letter.']).catch(()=>{});return s.one(s.owner,'select public.kalling_execution_file_grant($1,$2,$3,$4)',[file.id,to,source(file),'The owner instructed sharing this exact letter for this test.']);};
const identity=async side=>{const t=(await s.load()).transaction;return s.one(s.owner,'select public.kalling_execution_loi($1,$2,$3,$4)',[s.id,t.revision,'identity',{side,external:true,source:source(f),note:`The ${side} approved minimum counterparty identity disclosure for this selected transaction.`}]);};

test('before any letter, parties see loiRecorded as false',async()=>{
  for(const u of [s.seller,s.buyer])assert.equal((await s.load(u)).transaction.loiRecorded,false);
});

test('a recorded signed letter reads as recorded for both parties, even when its PDF is not shared with them',async()=>{
  f=await signedLoi(s);
  for(const u of [s.seller,s.buyer]){const t=(await s.load(u)).transaction;assert.equal(t.loiRecorded,true);
    for(const l of t.lois){assert.equal(l.sellerEntity,'Seller','no seller entity without identity permission');assert.deepEqual(l.signatories,[],'no signatories without identity permission');assert.notEqual(l.buyerEntity,'Fictional Buyer LLC');}}
  assert.equal((await s.load()).transaction.lois[0].sellerEntity,'Fictional Seller LLC','the advisor still sees the recorded names');
  // Share the PDF so the masking is checked on a letter the parties can actually see (Codex review 4).
  const token=await s.one(s.owner,'select public.kalling_execution_invite($1,$2)',[s.id,{name:'Fictional CPA',email:'fictional-5@marketplace.invalid',role:'CPA',purpose:'Review the financial reconciliation only.',coordinator:'Fictional Advisor',expiresAt:new Date(Date.now()+864e5).toISOString(),identityAllowed:false,recipientReviewed:true}]);
  await s.one(s.outsider,'select public.kalling_execution_accept_invite($1)',[token]);cpa=(await s.load()).transaction.participants[0].id;
  await grant(f,['seller','buyer',cpa]);
  for(const u of [s.seller,s.buyer,s.outsider]){const t=(await s.load(u)).transaction;assert.equal(t.lois.length,1,'the letter is shared');
    assert.equal(t.lois[0].sellerEntity,'Seller');assert.deepEqual(t.lois[0].signatories,[]);}
});

test('the requester of a shared question stays blank for the parties until both identity permissions exist',async()=>{
  await diligence('item',{...request,audience:['seller','buyer',cpa]});
  const adv=(await s.load()).transaction.items.find(i=>i.title===request.title);assert.equal(adv.requestor,'Fictional Buyer');
  for(const u of [s.seller,s.buyer]){const i=(await s.load(u)).transaction.items.find(x=>x.title===request.title);assert.ok(i,'the shared request is visible');assert.equal(i.requestor,'','no requester name without identity permission');}
  await identity('seller');
  for(const u of [s.seller,s.buyer])assert.equal((await s.load(u)).transaction.items.find(x=>x.title===request.title).requestor,'','one side alone is not enough');
  await identity('buyer');
  for(const u of [s.seller,s.buyer]){const t=(await s.load(u)).transaction;assert.equal(t.items.find(x=>x.title===request.title).requestor,'Fictional Buyer','both permissions recorded: the name may show');
    assert.equal(t.lois[0].sellerEntity,'Fictional Seller LLC');}
  // A specialist invited without identity permission still sees no names (Codex review 4).
  const c=(await s.load(s.outsider)).transaction;assert.equal(c.items.find(x=>x.title===request.title).requestor,'','no requester name for the CPA');
  assert.equal(c.lois[0].sellerEntity,'Seller');assert.deepEqual(c.lois[0].signatories,[],'no signatories for the CPA');
});

test('a replacement letter document waiting to be recorded does not read as signed',async()=>{
  const family=(await s.load()).files.find(x=>x.id===f.id).family;assert.ok(family);
  await s.file({family,kind:'LOI',sha256:'c'.repeat(64)});
  for(const u of [s.seller,s.buyer])assert.equal((await s.load(u)).transaction.loiRecorded,false);
});
