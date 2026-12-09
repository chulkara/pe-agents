import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceFixture} from './marketplace-helpers.mjs';

// Migration 20261205120000: private listings are seen only by buyers Kalling invites. Fictional data only.
let f,priv,pub;
const base={headline:'Hudson Valley commercial HVAC contractor',summary:'A commercial service and replacement contractor with long-standing maintenance contracts and a trained team of technicians. '.repeat(2).trim(),reason:'Owner retiring',askingPrice:900000,revenue:2400000,sde:380000,region:'Central Jersey',highlights:['Service contracts','Trained team','Fleet of eight vans'],growth:['Add a second shift'],confidential:{businessName:'Zyntrel Mechanical LLC',city:'Wayne',website:'zyntrel.invalid',ownerName:'Orr Zyntrel'}};
const save=x=>f.one(f.owner,'select public.kalling_listing_save($1)',[x]);
const hash=async id=>(await f.db.query("select encode(sha256(convert_to(kalling_private.nda_text(l),'UTF8')),'hex') h from public.kalling_listings l where id=$1",[id])).rows[0].h;
const request=async(u,id,name)=>f.as(u,'select public.kalling_buyer_request_access($1,$2,$3,$4,$5)',[id,name,true,'',await hash(id)]);
const seen=async(u,id,role='authenticated')=>(await f.as(u,'select 1 from public.kalling_listings where id=$1',[id],role)).length===1;
before(async()=>{f=await marketplaceFixture();
  priv=await save(base);pub=await save({...base,headline:'Central Jersey residential HVAC service company'});
  await f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[priv,'Private']);
  for(const id of [priv,pub])await f.as(f.owner,'select public.kalling_listing_set_status($1,$2)',[id,'Live']);});
after(async()=>f?.db.close());

test('a private listing is hidden from visitors and buyers until Kalling invites them',async()=>{
  assert.ok(await seen(null,pub,'anon'),'public listings stay public');
  assert.ok(!(await seen(null,priv,'anon')),'signed-out visitors never see it');
  for(const u of [f.buyer,f.other,f.seller,f.outsider])assert.ok(!(await seen(u,priv)),'not shared yet');
  assert.ok(await seen(f.owner,priv)&&await seen(f.viewer,priv),'the firm sees it');
  await assert.rejects(request(f.buyer,priv,'Fictional Buyer'),/not available/,'no request without an invitation');
  await f.as(f.owner,'select public.kalling_listing_invite($1,$2)',[priv,f.b1]);
  await f.as(f.owner,'select public.kalling_listing_invite($1,$2)',[priv,f.b1]);
  assert.ok(await seen(f.buyer,priv),'the invited buyer sees it');
  assert.ok(!(await seen(f.other,priv)),'other buyers still do not');
  assert.equal((await f.as(f.buyer,'select buyer_id from public.kalling_listing_invites')).length,1,'a buyer sees their own invitation');
  assert.equal((await f.as(f.other,'select 1 from public.kalling_listing_invites')).length,0,'and no one else\'s');
  assert.equal((await f.as(f.owner,'select 1 from public.kalling_listing_invites')).length,1);
  await request(f.buyer,priv,'Fictional Buyer');
  await assert.rejects(f.as(f.owner,'select public.kalling_listing_uninvite($1,$2)',[priv,f.b1]),/already asked for details/);
});
test('only firm writers change visibility or invitations; no direct writes',async()=>{
  for(const u of [f.viewer,f.buyer,f.seller,f.outsider]){
    await assert.rejects(f.as(u,'select public.kalling_listing_invite($1,$2)',[priv,f.b2]),/Only a Kalling advisor|permission denied/);
    await assert.rejects(f.as(u,'select public.kalling_listing_set_visibility($1,$2)',[priv,'Public']),/Only a Kalling advisor|permission denied/);}
  await assert.rejects(f.as(null,'select public.kalling_listing_invite($1,$2)',[priv,f.b2],'anon'),/permission denied/);
  await assert.rejects(f.as(f.owner,'insert into public.kalling_listing_invites(listing_id,buyer_id) values($1,$2)',[priv,f.b2]),/permission denied/);
  await assert.rejects(f.as(f.owner,"update public.kalling_listings set visibility='Private' where id=$1",[pub]),/permission denied/);
  await assert.rejects(f.as(f.owner,'select public.kalling_listing_invite($1,$2)',[pub,f.b2]),/Only private listings need invitations/);
  await f.db.query("update public.kalling_buyers set status='Restricted' where id=$1",[f.b2]);
  await assert.rejects(f.as(f.owner,'select public.kalling_listing_invite($1,$2)',[priv,f.b2]),/restricted/);
  await f.db.query("update public.kalling_buyers set status='Registered' where id=$1",[f.b2]);
});
test('a listing that has been public cannot be made private; a private one can go public',async()=>{
  await assert.rejects(f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[pub,'Private']),/already been public/);
  const sample=(await f.db.query('select id from public.kalling_listings where sample limit 1')).rows[0].id;
  await assert.rejects(f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[sample,'Private']),/Sample listings stay public|already been public/);
  const draft=await save({...base,headline:'Long Island residential HVAC company'});
  await f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[draft,'Private']);
  await f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[draft,'Public']);
  await f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[draft,'Private']);
  await f.as(f.owner,'select public.kalling_listing_set_status($1,$2)',[draft,'Live']);
  await f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[draft,'Public']);
  assert.ok(await seen(null,draft,'anon'),'now public');
  await assert.rejects(f.as(f.owner,'select public.kalling_listing_set_visibility($1,$2)',[draft,'Private']),/already been public/);
});
test('alerts never include a private listing',async()=>{
  assert.equal((await f.db.query("select kalling_private.alert_match('{\"allRegions\":true,\"maxPrice\":5000000}'::jsonb,l) m from public.kalling_listings l where id=$1",[priv])).rows[0].m,false);
  assert.equal((await f.db.query("select kalling_private.alert_match('{\"allRegions\":true,\"maxPrice\":5000000}'::jsonb,l) m from public.kalling_listings l where id=$1",[pub])).rows[0].m,true);
});
