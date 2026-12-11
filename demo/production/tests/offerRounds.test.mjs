// Migrations 20261208110000 and 20261211090000 against real PostgreSQL: one offer deadline per listing, the same for every approved buyer.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {marketplaceFixture} from './marketplace-helpers.mjs';
let s,l,portal;const terms={kind:'Indication of interest',price:1000000,cashAtClose:800000,sellerNote:100000,earnout:100000,financing:'SBA 7(a) loan',closeDays:90,conditions:'Subject to diligence',earnoutConditions:'Performance terms to be agreed'};
const inDays=d=>new Date(Date.now()+d*864e5).toISOString();
before(async()=>{s=await marketplaceFixture();l=crypto.randomUUID();
  await s.db.query("insert into public.kalling_listings(id,number,headline,region,focus,asking_price,summary,status) values($1,'KL-9996','Fictional HVAC','Central Jersey','Commercial HVAC/R',1000000,'Public test only','Live')",[l]);
  await s.db.query("insert into public.kalling_listing_private(listing_id,company_id,business_name) values($1,'c1','Private Fictional HVAC')",[l]);
  portal=await s.one(s.owner,'select public.kalling_portal_create($1,$2,$3,$4,$5,$6,$7)',[s.firm,'c1','Private Fictional HVAC','Fictional Seller','fictional-3@marketplace.invalid',{name:'Fictional Advisor',email:'fictional-0@marketplace.invalid'},'']);
  await s.one(s.seller,'select public.kalling_portal_accept($1)',[await s.one(s.owner,'select public.kalling_portal_invite($1)',[portal])]);
  await s.db.query("insert into public.kalling_access(listing_id,buyer_id,status,nda) values($1,$2,'Approved','{}'),($1,$3,'Approved','{}')",[l,s.b1,s.b2]);});
after(()=>s?.db.close());

test('only an advisor with write access sets the deadline, within one to 90 days, on a live listing',async()=>{
  for(const u of [s.viewer,s.buyer,s.seller,s.outsider])await assert.rejects(s.one(u,'select public.kalling_offer_round_set($1,$2,$3)',[l,inDays(10),'x']),/advisor/);
  await assert.rejects(s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[l,inDays(0.5),'']),/at least a day/);
  await assert.rejects(s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[l,inDays(120),'']),/within 90 days/);
  const draft=crypto.randomUUID();await s.db.query("insert into public.kalling_listings(id,number,headline,region,focus,asking_price,summary,status) values($1,'KL-9995','Fictional draft','Central Jersey','Commercial HVAC/R',1000000,'Draft','Draft')",[draft]);
  await assert.rejects(s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[draft,inDays(10),'']),/once the listing is live/);
  await s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[l,inDays(10),'  Best and final terms, please.  ']);
  await assert.rejects(s.as(s.owner,'select * from kalling_private.offer_rounds'),/permission denied/,'the table itself is closed to signed-in users');
});

test('approved buyers see the same date and note but not the count; advisors see the count; others see nothing',async()=>{
  for(const u of [s.buyer,s.other]){const r=await s.one(u,'select public.kalling_offer_round($1)',[l]);assert.equal(r.open,true);assert.equal(r.note,'Best and final terms, please.');assert.equal('offers' in r,false);}
  const a=await s.one(s.viewer,'select public.kalling_offer_round($1)',[l]);assert.equal(a.offers,0,'a read-only advisor sees the count');
  await assert.rejects(s.one(s.outsider,'select public.kalling_offer_round($1)',[l]),/approved buyers/);
  await assert.rejects(s.as(null,'select public.kalling_offer_round($1)',[l],'anon'),/permission denied/);
});

test('offers and revisions are open until the deadline, closed after it, and reopen when the advisor moves or clears it',async()=>{
  await s.one(s.buyer,'select public.kalling_buyer_offer($1,$2)',[l,terms]);
  const o=(await s.db.query('select id from public.kalling_offers where listing_id=$1 and buyer_id=$2',[l,s.b1])).rows[0];
  await s.one(s.buyer,'select public.kalling_offer_revise($1,$2,$3)',[o.id,1,{...terms,price:1050000,cashAtClose:850000}]);
  const owner=await s.one(s.seller,'select public.kalling_owner_offer_rounds($1)',[portal]);
  assert.equal(owner.length,1);assert.equal(owner[0].offers,1);assert.equal(owner[0].open,true);assert.equal('note' in owner[0],false);
  await assert.rejects(s.one(s.outsider,'select public.kalling_owner_offer_rounds($1)',[portal]));
  await s.db.query("update kalling_private.offer_rounds set closes_at=now()-interval '1 minute' where listing_id=$1",[l]);
  assert.equal((await s.one(s.other,'select public.kalling_offer_round($1)',[l])).open,false);
  await assert.rejects(s.one(s.other,'select public.kalling_buyer_offer($1,$2)',[l,terms]),/deadline has passed/);
  await assert.rejects(s.one(s.buyer,'select public.kalling_offer_revise($1,$2,$3)',[o.id,2,{...terms,price:1100000,cashAtClose:900000}]),/deadline has passed/);
  await s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[l,null,'']);
  assert.equal(await s.one(s.buyer,'select public.kalling_offer_round($1)',[l]),null);
  await s.one(s.other,'select public.kalling_buyer_offer($1,$2)',[l,terms]);
  assert.equal((await s.one(s.owner,'select public.kalling_owner_offer_rounds($1)',[portal])).length,0);
});

// Codex's review of #92 (Dec 10), fixed by 20261211090000.
test('offer history needs a real advisor role or the offer\'s own buyer; an account with no buyer profile sees nothing',async()=>{
  const o=(await s.db.query('select id from public.kalling_offers where listing_id=$1 and buyer_id=$2',[l,s.b1])).rows[0];
  assert.ok((await s.one(s.buyer,'select public.kalling_offer_versions($1)',[o.id])).length>=1,'the buyer sees their own history');
  assert.ok((await s.one(s.viewer,'select public.kalling_offer_versions($1)',[o.id])).length>=1,'a read-only advisor sees it');
  for(const [u,who] of [[s.outsider,'a signed-in account with no buyer profile'],[s.seller,'the owner, who has no buyer profile'],[s.other,'another buyer']])
    await assert.rejects(s.one(u,'select public.kalling_offer_versions($1)',[o.id]),/Offer access denied/,who);
});

test('a revision whose transaction started before the deadline is refused if it reaches the check after it',async()=>{
  const o=(await s.db.query('select id,current_version v from public.kalling_offers where listing_id=$1 and buyer_id=$2',[l,s.b1])).rows[0];
  await s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[l,inDays(5),'']);
  // Same as waiting on another transaction's lock: the transaction starts, the deadline passes, then the check runs.
  await s.db.exec('begin');
  try{
    await s.db.query("update kalling_private.offer_rounds set closes_at=now()+interval '300 milliseconds' where listing_id=$1",[l]);
    await s.db.query('select pg_sleep(0.6)');
    await s.db.exec('set local role authenticated');await s.db.query("select set_config('request.jwt.claim.sub',$1,true)",[s.buyer]);
    await assert.rejects(s.db.query('select public.kalling_offer_revise($1,$2,$3)',[o.id,o.v,{...terms,price:1200000,cashAtClose:1000000}]),/deadline has passed/);
  }finally{await s.db.exec('rollback');}
  assert.equal((await s.db.query('select current_version v from public.kalling_offers where id=$1',[o.id])).rows[0].v,o.v,'nothing was saved');
  await s.one(s.owner,'select public.kalling_offer_round_set($1,$2,$3)',[l,null,'']);
});

test('withdrawing someone else\'s offer and a made-up offer id give the same answer, so ids can\'t be probed',async()=>{
  const o=(await s.db.query('select id from public.kalling_offers where listing_id=$1 and buyer_id=$2',[l,s.b1])).rows[0],fake=crypto.randomUUID();
  const msg=async(u,id)=>{try{await s.one(u,'select public.kalling_offer_update($1,$2,$3)',[id,'Withdrawn',''] );return 'ok';}catch(e){return e.message;}};
  for(const u of [s.other,s.outsider]){const real=await msg(u,o.id),made=await msg(u,fake);assert.equal(real,made);assert.match(real,/only withdraw your own open offer/);}
  assert.match(await msg(s.owner,fake),/Offer not found/,'advisors still get the plain answer');
  assert.equal((await s.db.query('select status from public.kalling_offers where id=$1',[o.id])).rows[0].status!=='Withdrawn',true);
});
