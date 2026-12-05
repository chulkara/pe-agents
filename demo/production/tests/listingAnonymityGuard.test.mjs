import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceFixture} from './marketplace-helpers.mjs';

// Migration 20261205100000 (security audit, Dec 4): identifying text can't reach a listing anyone can read, by any
// path. Fictional business only: Qwertoff Climate LLC in Wayne, owner Pell Qwertoff, qwertoffclimate.invalid.
let f,save,status,anon;
const conf={businessName:'Qwertoff Climate LLC',city:'Wayne',website:'https://qwertoffclimate.invalid',ownerName:'Pell Qwertoff'};
const clean={headline:'North Jersey residential HVAC service company',summary:'A steady residential service and replacement company with a long list of maintenance customers. '.repeat(2),reason:'Owner retiring',askingPrice:1500000,revenue:3000000,sde:450000,highlights:['Strong agreements base','Experienced technicians','Modern fleet'],growth:['Add commercial service'],confidential:conf};
before(async()=>{f=await marketplaceFixture();
  save=(p,u=f.owner)=>f.one(u,'select public.kalling_listing_save($1)',[p]);
  status=(id,s,u=f.owner)=>f.as(u,'select public.kalling_listing_set_status($1,$2)',[id,s]);
  anon=id=>f.as(null,'select status,headline,reason,highlights,growth,asking_price from public.kalling_listings where id=$1',[id],'anon');});
after(async()=>f?.db.close());

test('a live listing can no longer be edited to name the business, town, owner, phone, email or website',async()=>{
  const id=await save(clean);await status(id,'Live');
  for(const [k,v,word] of [['headline','Qwertoff Climate of the north','qwertoff'],['reason','Pell Qwertoff is retiring','pell qwertoff'],['highlights',['Based in Wayne','b','c'],'wayne'],['growth',['Call 973-555-0142'],'a phone number'],['summary',clean.summary+' Write to pell@qwertoffclimate.invalid',''],['growth',['Visit qwertoffclimate.invalid'],'qwertoffclimate.invalid']]){
    await assert.rejects(save({id,[k]:v}),new RegExp('The public text mentions “'+(word||'.+')),k);}
  const seen=(await anon(id))[0];assert.equal(seen.headline,clean.headline,'anonymous visitors still read the clean text');assert.deepEqual(seen.growth,clean.growth);
  await save({id,headline:'North Jersey residential HVAC company with 1,400 agreements'});assert.match((await anon(id))[0].headline,/1,400 agreements/,'clean edits still save');
});
test('a draft cannot skip publishing: Under LOI and Sold are refused, Withdrawn is allowed',async()=>{
  const id=await save({...clean,headline:'Qwertoff Climate of Wayne',summary:'tiny',highlights:[]});
  await assert.rejects(status(id,'Under LOI'),/Publish the listing before moving it to Under LOI/);
  await assert.rejects(status(id,'Sold'),/Publish the listing|sold|Sold/);
  assert.equal((await anon(id)).length,0,'anonymous visitors see nothing of the draft');
  await status(id,'Withdrawn');assert.equal((await anon(id)).length,0);
  await assert.rejects(status(id,'Live'),/Complete the headline|mentions/,'publishing still runs the publish checks');
});
test('changing the confidential details of a public listing re-checks its text',async()=>{
  const id=await save({...clean,confidential:{...conf,businessName:'Fictional Different Co',city:'Edison',ownerName:'Sam Fictional'},highlights:['Strong agreements base','Serves Wayne and nearby towns','Modern fleet']}).catch(e=>e);
  assert.ok(typeof id==='string');await assert.rejects(status(id,'Live'),/wayne/,'town names are blocked at publish as before');
  const ok=await save(clean);await status(ok,'Live');
  await assert.rejects(save({id:ok,confidential:{...conf,businessName:'Steady Residential Service Inc'}}),/The public text mentions “steady/,'a new business name found in the live text is refused');
  await save({id:ok,confidential:{...conf,businessName:'Qwertoff Climate Group LLC'}});
});
test('viewers, outsiders and anonymous visitors still cannot save; sample listings are untouched',async()=>{
  const id=await save(clean);
  await assert.rejects(save({id,headline:'x'},f.viewer),/Only a Kalling advisor/);
  await assert.rejects(save({id,headline:'x'},f.outsider),/Only a Kalling advisor/);
  await assert.rejects(f.as(null,'select public.kalling_listing_save($1)',[{id}],'anon'),/permission denied/);
  const samples=await f.as(null,"select count(*)::int n from public.kalling_listings where sample and status in ('Live','Under LOI','Sold')",[],'anon');assert.ok(samples[0].n>0,'sample listings are still public');
});
