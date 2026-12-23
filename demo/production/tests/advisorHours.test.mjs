// The advisor-hours clock in the hosted project: advisors log and read, a firm viewer reads but
// cannot log, and neither the buyer nor the seller can read or write a minute of it. Totals are
// computed in SQL from the logged rows.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';
import {executionFixture} from './execution-helpers.mjs';
let s;before(async()=>{s=await executionFixture();});after(()=>s?.db.close());

test('advisors log hours and read the computed clock',async()=>{
 await s.one(s.owner,'select public.kalling_execution_hours_log($1,$2,$3)',[s.id,25,'Reviewed the fictional recast']);
 await s.one(s.owner,'select public.kalling_execution_hours_log($1,$2,$3)',[s.id,35,'  Call with the fictional owner  ']);
 const c=await s.one(s.owner,'select public.kalling_execution_hours($1)',[s.id]);
 assert.equal(c.totalMinutes,60);
 assert.equal(c.weekMinutes,60);
 assert.equal(c.entries.length,2);
 assert.equal(c.entries[0].what,'Call with the fictional owner'); // trimmed, newest first
 assert.equal(typeof c.agentDrafts,'number');
});

test('agentDrafts counts only succeeded jobs, never queued or failed assignments',async()=>{
 // Seed jobs in three states directly; the queueing guard (execution_job_input) is covered by
 // its own tests, and here only the counting is under test.
 const packet=JSON.stringify({data:{transactionId:s.id}});
 await s.db.query('alter table public.kalling_agent_jobs disable trigger execution_job_input');
 for(const status of ['queued','failed','succeeded']) await s.db.query("insert into public.kalling_agent_jobs(firm_id,kind,company_id,assignment_id,packet,status,requested_by) values($1,'execution','c1','fictional-'||gen_random_uuid(),$2,$3,$4)",[s.firm,packet,status,s.owner]);
 await s.db.query('alter table public.kalling_agent_jobs enable trigger execution_job_input');
 const c=await s.one(s.owner,'select public.kalling_execution_hours($1)',[s.id]);
 assert.equal(c.agentDrafts,1);
});

test('junk entries are rejected in plain words',async()=>{
 for(const m of [0,-5,721,null]) await assert.rejects(s.one(s.owner,'select public.kalling_execution_hours_log($1,$2,$3)',[s.id,m,'Call']),/1 to 720/);
 for(const w of ['','ab','x'.repeat(121)]) await assert.rejects(s.one(s.owner,'select public.kalling_execution_hours_log($1,$2,$3)',[s.id,10,w]),/3 to 120/);
});

test('a firm viewer reads the clock but cannot log; parties can do neither',async()=>{
 const c=await s.one(s.viewer,'select public.kalling_execution_hours($1)',[s.id]);
 assert.equal(c.totalMinutes,60);
 await assert.rejects(s.one(s.viewer,'select public.kalling_execution_hours_log($1,$2,$3)',[s.id,5,'Peeked at the clock']),/Only a brokerage advisor/);
 for(const u of [s.buyer,s.seller]){
  await assert.rejects(s.one(u,'select public.kalling_execution_hours($1)',[s.id]),/internal to the brokerage/);
  await assert.rejects(s.one(u,'select public.kalling_execution_hours_log($1,$2,$3)',[s.id,5,'Not allowed']),/Only a brokerage advisor/);
 }
 // No RLS policy exposes the table itself to any authenticated role.
 const direct=await s.as(s.buyer,'select count(*) c from kalling_private.advisor_hours').catch(e=>e);
 assert.ok(direct instanceof Error,'direct table read is refused');
});

test('the execution record shown to parties never carries hours entries',async()=>{
 for(const u of [s.buyer,s.seller]){
  const b=await s.load(u);
  assert.equal(JSON.stringify(b).includes('fictional recast'),false);
 }
});
