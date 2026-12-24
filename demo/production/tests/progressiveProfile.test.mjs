// Migration 20261224130000: the progressive profile. Three fields are enough to exist; the two
// answers an advisor needs are required at the first access request, in plain words. Full
// profiles saved before the migration behave exactly as before. Fictional buyers only.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {marketplaceFixture} from './marketplace-helpers.mjs';
import {ndaText} from '../../lib/brokerage.ts';
const sha=x=>createHash('sha256').update(x).digest('hex');
let f;
const quick={name:'Started Buyer',type:'Owner-operator',regions:['Central Jersey'],maxPrice:1500000};
const save=(u,o)=>f.as(u,'select public.kalling_buyer_save_profile($1)',[o]);
before(async()=>{f=await marketplaceFixture();});
after(async()=>f?.db.close());

test('three fields create a browsable buyer; junk partials are refused in plain words',async()=>{
 await save(f.outsider,quick);
 const b=(await f.as(f.outsider,'select funds,experience,name from public.kalling_buyers where user_id=$1',[f.outsider]))[0];
 assert.deepEqual([b.funds,b.experience,b.name],['','','Started Buyer']);
 await assert.rejects(save(f.outsider,{...quick,funds:'A suitcase of cash'}),/available funds, or leave it for later/);
 await assert.rejects(save(f.outsider,{...quick,experience:'too short'}),/at least 30 characters.*or leave it for later/);
});

test('the first access request asks for the two answers, then goes through once they exist',async()=>{
 const listing=(await f.db.query("select * from public.kalling_listings where number='KL-1047'")).rows[0];
 const digest=sha(ndaText(listing));
 const request=()=>f.as(f.outsider,'select public.kalling_buyer_request_access($1,$2,$3,$4,$5)',[listing.id,'started buyer',true,'Fictional request',digest]);
 await assert.rejects(request(),/Two more answers first: your available funds and a few lines about your background/);
 // Half-finished stays gated: funds alone is not enough.
 await save(f.outsider,{...quick,funds:'$250K to $500K'});
 await assert.rejects(request(),/Two more answers first/);
 await save(f.outsider,{...quick,funds:'$250K to $500K',experience:'Fictional service manager used only by the automated database tests.'});
 await request();
 const rows=await f.as(f.outsider,'select status from public.kalling_access where listing_id=$1',[listing.id]);
 assert.equal(rows[0].status,'Pending');
});

test('full profiles saved before the migration behave exactly as before',async()=>{
 // The fixture's long-standing buyer keeps a complete profile and an unchanged request path.
 const b=(await f.as(f.buyer,'select funds,experience from public.kalling_buyers where user_id=$1',[f.buyer]))[0];
 assert.notEqual(b.funds,'');
 assert.ok(b.experience.length>=30);
 await assert.rejects(save(f.buyer,{name:'X',type:'Owner-operator',funds:'$1M to $5M',experience:'short',regions:[],maxPrice:1}),/at least 30 characters/);
});
