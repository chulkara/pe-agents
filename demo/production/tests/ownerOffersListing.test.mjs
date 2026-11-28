// Each offer an owner sees carries the listing it was made on, so the portal folds away only offers on a
// listing whose sale has closed (Codex review of #40). Access is unchanged.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {executionFixture} from './execution-helpers.mjs';
let s;before(async()=>{s=await executionFixture();});after(()=>s?.db.close());
test('the owner sees the listing on each shared offer, and outsiders still see nothing',async()=>{
  const shared=await s.one(s.seller,'select public.kalling_owner_offers($1)',[s.portal]);
  assert.ok(shared.length>=1,'the shared offer is listed');
  for(const o of shared)assert.equal(o.listingId,s.l,'each offer names its listing');
  await assert.rejects(s.one(s.outsider,'select public.kalling_owner_offers($1)',[s.portal]),/access|denied|available/i);
});
test('the owner offer list only exists in its replaced form, with the same grants',async()=>{
  const r=await s.db.query("select count(*)::int n, bool_or(has_function_privilege('anon','public.kalling_owner_offers(uuid)','execute')) anon from pg_proc where proname='kalling_owner_offers'");
  assert.equal(r.rows[0].n,1);assert.equal(r.rows[0].anon,false,'anonymous visitors still cannot call it');
});
