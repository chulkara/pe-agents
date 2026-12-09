import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceFixture} from './marketplace-helpers.mjs';

// Migration 20261205110000: when the owner is on a portal, a listing goes live only with the owner's approval of the
// exact public text and figures. Fictional business only.
let f,portal,listing;
const conf={businessName:'Qwertoff Climate LLC',city:'Wayne',website:'qwertoffclimate.invalid',ownerName:'Pell Qwertoff'};
const clean={companyId:'c1',headline:'North Jersey residential HVAC service company',summary:'A steady residential service and replacement company with a long list of maintenance customers. '.repeat(2).trim(),reason:'Owner retiring',askingPrice:1500000,revenue:3000000,sde:450000,highlights:['Strong agreements base','Experienced technicians','Modern fleet'],growth:['Add commercial service'],confidential:conf};
const sections=(l,over={})=>{const x={...l,...over};return [
  {key:'headline',title:'Headline',text:x.headline},{key:'summary',title:'Summary',text:x.summary},{key:'reason',title:'Reason for sale',text:x.reason},
  {key:'highlights',title:'Highlights',text:x.highlights.join('\n')},{key:'growth',title:'Room to grow',text:x.growth.join('\n')},
  {key:'figures',title:'Figures buyers see',text:'Figures',values:{askingPrice:x.askingPrice,revenue:x.revenue,sde:x.sde}},
  {key:'hidden',title:'What stays hidden',text:'Business name: Qwertoff Climate LLC'}];};
const send=(v,s=sections(clean),u=f.owner)=>f.one(u,'select public.kalling_portal_publish_review($1,$2)',[portal,{kind:'teaser',version:v,title:'Your public listing',sections:s}]);
const decide=(id,d,c=[],u=f.seller)=>f.as(u,'select public.kalling_portal_decide_review($1,$2,$3)',[id,d,JSON.stringify(c)]);
const publish=(u=f.owner)=>f.as(u,'select public.kalling_listing_set_status($1,$2)',[listing,'Live']);
before(async()=>{f=await marketplaceFixture();
  portal=await f.one(f.owner,'select public.kalling_portal_create($1,$2,$3,$4,$5,$6,$7)',[f.firm,'c1','Qwertoff Climate LLC','Pell Qwertoff','fictional-3@marketplace.invalid',{name:'Karan',email:'fictional-0@marketplace.invalid'},'']);
  const tok=await f.one(f.owner,'select public.kalling_portal_invite($1)',[portal]);await f.one(f.seller,'select public.kalling_portal_accept($1)',[tok]);
  listing=await f.one(f.owner,'select public.kalling_listing_save($1)',[clean]);});
after(async()=>f?.db.close());

test('with the owner on a portal, publishing waits for their approval of this exact text',async()=>{
  await assert.rejects(publish(),/The owner has not approved this public text yet/);
  const r1=await send(1);await assert.rejects(publish(),/not approved/,'waiting is not approved');
  await decide(r1,'Changes requested',[{section:'headline',text:'Say North Jersey, not the county'}]);
  await assert.rejects(publish(),/not approved/,'changes requested is not approved');
  const r2=await send(2);await decide(r2,'Approved');
  await f.one(f.owner,'select public.kalling_listing_save($1)',[{id:listing,headline:'North Jersey residential HVAC company, family run'}]);
  await assert.rejects(publish(),/not approved/,'an edit after approval needs a new approval');
  await f.one(f.owner,'select public.kalling_listing_save($1)',[{id:listing,headline:clean.headline,askingPrice:1600000}]);
  await assert.rejects(publish(),/not approved/,'a price change after approval needs a new approval');
  await f.one(f.owner,'select public.kalling_listing_save($1)',[{id:listing,askingPrice:1500000}]);
  await publish();
  assert.equal((await f.as(null,'select status from public.kalling_listings where id=$1',[listing],'anon'))[0].status,'Live');
});
test('only the firm sends a teaser and only the owner approves it; others cannot read it',async()=>{
  await assert.rejects(send(9,sections(clean),f.seller),/access denied/);
  await assert.rejects(send(9,sections(clean),f.viewer),/access denied/);
  await assert.rejects(send(9,sections(clean),f.outsider),/access denied/);
  const r=await send(3);
  await assert.rejects(decide(r,'Approved',[],f.owner),/access denied/,'the advisor cannot approve for the owner');
  await assert.rejects(decide(r,'Approved',[],f.buyer),/access denied/);
  assert.equal((await f.as(f.buyer,"select 1 from public.kalling_portal_reviews where kind='teaser'")).length,0,'buyers never see the review');
  assert.equal((await f.as(f.outsider,"select 1 from public.kalling_portal_reviews where kind='teaser'")).length,0);
  assert.ok((await f.as(f.seller,"select 1 from public.kalling_portal_reviews where kind='teaser'")).length>0,'the owner reads it');
  await assert.rejects(f.as(f.owner,"update public.kalling_portal_reviews set status='Approved' where kind='teaser'"),/permission denied/,'no direct writes');
  await assert.rejects(f.one(f.owner,'select public.kalling_portal_publish_review($1,$2)',[portal,{kind:'brochure',version:1,title:'x',sections:sections(clean)}]),/check constraint|kind_check/,'only known kinds');
});
test('a listing whose owner is not on a portal publishes as before; viewers still cannot publish',async()=>{
  const other=await f.one(f.owner,'select public.kalling_listing_save($1)',[{...clean,companyId:'not-on-a-portal'}]);
  await assert.rejects(f.as(f.viewer,'select public.kalling_listing_set_status($1,$2)',[other,'Live']),/Only a Kalling advisor/);
  await f.as(f.owner,'select public.kalling_listing_set_status($1,$2)',[other,'Live']);
  const none=await f.one(f.owner,'select public.kalling_listing_save($1)',[{...clean,companyId:undefined}]);
  await f.as(f.owner,'select public.kalling_listing_set_status($1,$2)',[none,'Live']);
});
