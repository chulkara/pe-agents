import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceFixture} from './marketplace-helpers.mjs';

// Migration 20261205130000: the review form records whether the owner wants a call or an email, and when to call.
// Fictional owners only.
let f;
const lead=(o={})=>({name:'Rell Vantor',email:'rell@vantor.invalid',phone:'',businessName:'',region:'Central Jersey',timing:'Within a year',message:'',source:'valuation',consent:true,...o});
const submit=(o,u=null,role='anon')=>f.as(u,'select public.kalling_submit_lead($1)',[lead(o)],role);
before(async()=>{f=await marketplaceFixture();});
after(async()=>f?.db.close());

test('the owner chooses a call at a time, or an email; a call needs a phone number',async()=>{
  await submit({email:'a@vantor.invalid',contactBy:'Email',bestTime:'Weekday mornings'});
  await submit({email:'b@vantor.invalid',contactBy:'Call',bestTime:'Weekday evenings',phone:'(201) 555-0142'});
  await submit({email:'c@vantor.invalid'});
  await assert.rejects(submit({email:'d@vantor.invalid',contactBy:'Call',bestTime:'Weekday mornings'}),/Add a phone number so we can call you/);
  await assert.rejects(submit({email:'d@vantor.invalid',contactBy:'Call',phone:'555-0142'}),/Add a phone number/,'ten digits');
  await assert.rejects(submit({email:'d@vantor.invalid',contactBy:'Text me'}),/Choose call or email/);
  await assert.rejects(submit({email:'d@vantor.invalid',contactBy:'Call',phone:'2015550142',bestTime:'3am'}),/Choose a time to call/);
  const rows=await f.as(f.owner,"select email,contact_by,best_time from public.kalling_leads where email like '%@vantor.invalid' order by email");
  assert.deepEqual(rows,[{email:'a@vantor.invalid',contact_by:'Email',best_time:''},{email:'b@vantor.invalid',contact_by:'Call',best_time:'Weekday evenings'},{email:'c@vantor.invalid',contact_by:'',best_time:''}],'a time is kept only for a call');
});
test('only the firm reads leads; nobody writes them directly',async()=>{
  for(const u of [f.buyer,f.seller,f.outsider])assert.equal((await f.as(u,'select 1 from public.kalling_leads')).length,0);
  await assert.rejects(f.as(null,'select 1 from public.kalling_leads',[],'anon'),/permission denied/);
  assert.ok((await f.as(f.viewer,'select contact_by from public.kalling_leads')).length>=3,'firm viewers read the preference');
  await assert.rejects(f.as(f.owner,"update public.kalling_leads set contact_by='Call'"),/permission denied/);
  await assert.rejects(f.as(null,"insert into public.kalling_leads(name,email,region,source,contact_by) values('Rell','x@vantor.invalid','Central Jersey','valuation','Call')",[],'anon'),/permission denied/);
});
