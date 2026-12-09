import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceFixture} from './marketplace-helpers.mjs';

// Migration 20261205140000: a buyer's timeline. Fictional buyers only.
let f;
const profile={name:'Fictional Buyer',type:'Owner-operator',funds:'Under $250K',experience:'Fictional software testing only with no real buyer.',regions:['Central Jersey'],maxPrice:1000000};
const save=(u,o)=>f.as(u,'select public.kalling_buyer_save_profile($1)',[{...profile,...o}]);
const mine=async u=>(await f.as(u,'select timeline from public.kalling_buyers where user_id=$1',[u]))[0]?.timeline;
before(async()=>{f=await marketplaceFixture();});
after(async()=>f?.db.close());

test('a buyer sets a timeline; saving without one keeps it; unknown values are refused',async()=>{
  assert.equal(await mine(f.buyer),'','existing profiles start without one');
  await save(f.buyer,{timeline:'Ready now'});assert.equal(await mine(f.buyer),'Ready now');
  await save(f.buyer,{});assert.equal(await mine(f.buyer),'Ready now','an older form keeps it');
  await save(f.buyer,{timeline:'Just looking'});assert.equal(await mine(f.buyer),'Just looking');
  await assert.rejects(save(f.buyer,{timeline:'Yesterday'}),/Choose when you want to buy/);
  assert.equal(await mine(f.buyer),'Just looking');
});
test('only the buyer and the firm read it; nobody writes it directly',async()=>{
  await save(f.other,{name:'Second Buyer',timeline:'Within 6 months'});
  assert.equal((await f.as(f.buyer,'select 1 from public.kalling_buyers where user_id=$1',[f.other])).length,0,'buyers never see each other');
  for(const u of [f.seller,f.outsider])assert.equal((await f.as(u,'select timeline from public.kalling_buyers')).length,0);
  assert.deepEqual((await f.as(f.viewer,'select timeline from public.kalling_buyers order by timeline')).map(r=>r.timeline),['Just looking','Within 6 months']);
  await assert.rejects(f.as(f.buyer,"update public.kalling_buyers set timeline='Ready now'"),/permission denied/);
  await assert.rejects(f.as(null,'select public.kalling_buyer_save_profile($1)',[{...profile,timeline:'Ready now'}],'anon'),/permission denied/);
});
