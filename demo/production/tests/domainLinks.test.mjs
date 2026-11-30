// Buyer listing alerts and lender introductions link to kalling.co, the firm's own domain, and nothing else changed.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {marketplaceFixture} from './marketplace-helpers.mjs';
let s;before(async()=>{s=await marketplaceFixture();});after(()=>s?.db.close());
const def=async sig=>(await s.db.query(`select pg_get_functiondef('${sig}'::regprocedure) d`)).rows[0].d;
test('alert and introduction drafts link to kalling.co, not the old address',async()=>{
  for(const sig of ['kalling_private.alert_payload(public.kalling_buyers,jsonb,jsonb)','public.kalling_intro_change(uuid,jsonb)']){
    const d=await def(sig);assert.match(d,/https:\/\/kalling\.co\/#\//,sig+' links to kalling.co');assert.doesNotMatch(d,/github\.io/,sig+' has no old address');}
  assert.match(await def('kalling_private.alert_payload(public.kalling_buyers,jsonb,jsonb)'),/kalling\.co\/#\/unsubscribe\?token=/,'the unsubscribe link moved too');
});
test('each function exists once, with the same execute grants as before',async()=>{
  const r=await s.db.query("select proname,count(*)::int n,bool_or(has_function_privilege('anon',p.oid,'execute')) anon from pg_proc p where proname in ('alert_payload','kalling_intro_change') group by proname order by proname");
  assert.deepEqual(r.rows.map(x=>[x.proname,x.n,x.anon]),[['alert_payload',1,false],['kalling_intro_change',1,false]]);
});
test('the check query in docs/kalling-co-cutover.md returns true after the migration',async()=>{
  const r=await s.db.query(`select position('https://kalling.co/#/' in pg_get_functiondef('kalling_private.alert_payload(public.kalling_buyers,jsonb,jsonb)'::regprocedure))>0
   and position('https://kalling.co/#/' in pg_get_functiondef('public.kalling_intro_change(uuid,jsonb)'::regprocedure))>0
   and position('github.io' in pg_get_functiondef('kalling_private.alert_payload(public.kalling_buyers,jsonb,jsonb)'::regprocedure))=0
   and position('github.io' in pg_get_functiondef('public.kalling_intro_change(uuid,jsonb)'::regprocedure))=0
   as domain_links_updated`);
  assert.equal(r.rows[0].domain_links_updated,true);
});
