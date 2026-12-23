import test from 'node:test';import assert from 'node:assert/strict';
import {transactionFixture,advisor} from './transaction-fixture.mjs';
import {validateHours,hoursClock,hoursLabel,listHours,logHours,MAX_ENTRY_MINUTES} from '../lib/advisorHours.ts';

// The advisor-hours clock: minutes are logged by hand by advisors, totals are computed in code,
// and no party-side actor can read or write the clock.
const tx=d=>d.transactions[0];

test('entries are validated in plain words and capped at half a day',()=>{
 assert.deepEqual(validateHours({minutes:30,what:'  Call with the owner  '}),{minutes:30,what:'Call with the owner'});
 for(const minutes of [0,-5,721,2.5,NaN]) assert.throws(()=>validateHours({minutes,what:'Call'}),/1 to 720/);
 for(const what of ['','ab','x'.repeat(121)]) assert.throws(()=>validateHours({minutes:10,what}),/3 to 120/);
 assert.equal(MAX_ENTRY_MINUTES,720);
});

test('the clock totals, the 7-day window and the labels are pure arithmetic',()=>{
 const at=Date.parse('2026-12-23T12:00:00Z');
 const e=(minutes,iso)=>({id:crypto.randomUUID(),transactionId:'t',advisorId:'a',advisorName:'Fictional Advisor',minutes,what:'Fictional work',at:iso});
 const c=hoursClock([e(90,'2026-12-22T09:00:00Z'),e(30,'2026-12-10T09:00:00Z'),e(45,'2026-12-20T09:00:00Z')],7,at);
 assert.equal(c.totalMinutes,165);
 assert.equal(c.weekMinutes,135); // Dec 10 falls outside the 7 days ending Dec 23
 assert.deepEqual(c.entries.map(x=>x.minutes),[90,45,30]); // newest first
 assert.equal(c.agentDrafts,7);
 assert.equal(hoursLabel(165),'2h 45m');assert.equal(hoursLabel(120),'2h');assert.equal(hoursLabel(45),'45m');
});

test('advisors log and read; a firm viewer reads but cannot log; parties get nothing',()=>{
 let {d,buyer,seller}=transactionFixture();
 d=logHours(d,advisor,tx(d).id,{minutes:25,what:'Reviewed the fictional recast'});
 d=logHours(d,{...advisor,id:'second',name:'Second Advisor',role:'analyst'},tx(d).id,{minutes:35,what:'Call with the fictional owner'});
 const entries=listHours(d,advisor,tx(d).id);
 assert.equal(entries.length,2);
 assert.deepEqual(entries.map(e=>e.minutes).sort(),[25,35]);
 const viewer={...advisor,id:'viewer-1',name:'Firm Viewer',role:'viewer'};
 assert.equal(listHours(d,viewer,tx(d).id).length,2);
 assert.throws(()=>logHours(d,viewer,tx(d).id,{minutes:5,what:'Peeked'}),/advisor seat/);
 for(const party of [buyer,seller]){
  assert.throws(()=>listHours(d,party,tx(d).id),/internal to the brokerage|access/i);
  assert.throws(()=>logHours(d,party,tx(d).id,{minutes:5,what:'Nope'}),/advisor|access/i);
 }
 // Entries never leak into the party projection of the transaction record.
 assert.equal(JSON.stringify(tx(d)).includes('Reviewed the fictional recast'),false);
});
