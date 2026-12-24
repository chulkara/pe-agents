import test from 'node:test';import assert from 'node:assert/strict';
import {verificationTelemetry,REVIEW_PROMISE} from '../lib/verificationTelemetry.ts';

// The tracker always answers three questions from the record alone: where the evidence stands,
// who holds the next move, and when Kalling answers.
const at=Date.parse('2026-12-24T15:00:00Z'); // Dec 24, 10:00 in New York
const v=(status,extra={})=>({status,submittedAt:'2026-12-22T14:00:00.000Z',updatedAt:'2026-12-22T14:00:00.000Z',...extra});
const states=t=>t.steps.map(s=>s.state);

test('before anything is submitted, the move is with the buyer and no clock runs',()=>{
 const none=verificationTelemetry(undefined,{status:'Not reviewed'},at);
 assert.deepEqual(states(none),['todo','todo','todo']);
 assert.equal(none.holder,'you');
 assert.equal(none.daysWaiting,null);
 const draft=verificationTelemetry(v('Draft'),{status:'Needs review'},at);
 assert.deepEqual(states(draft),['current','todo','todo']);
 assert.match(draft.line,/review clock starts/);
});

test('a submission moves the holder to Kalling, states the promise and counts the days',()=>{
 for(const s of ['Submitted','In review']){
  const t=verificationTelemetry(v(s),{status:'Needs review'},at);
  assert.deepEqual(states(t),['done','current','todo']);
  assert.equal(t.holder,'kalling');
  assert.ok(t.line.includes(REVIEW_PROMISE),t.line);
  assert.equal(t.daysWaiting,2); // Dec 22 submission, Dec 24 in New York
  assert.equal(t.steps[0].detail,'Dec 22, 2026');
 }
});

test('timestamps count on the New York calendar, not UTC',()=>{
 // 2:00 UTC on Dec 23 is the evening of Dec 22 in New York: the tracker shows Dec 22 and
 // counts two waiting days by Dec 24 morning, never one.
 const t=verificationTelemetry(v('Submitted',{submittedAt:'2026-12-23T02:00:00.000Z'}),{status:'Needs review'},at);
 assert.equal(t.steps[0].detail,'Dec 22, 2026');
 assert.equal(t.daysWaiting,2);
 assert.doesNotMatch(t.line,/email/);
});

test('changes needed hands the move back without a waiting clock',()=>{
 const t=verificationTelemetry(v('Changes needed'),{status:'Needs review'},at);
 assert.equal(t.holder,'you');
 assert.match(t.line,/asked for changes/);
 assert.equal(t.daysWaiting,null);
});

test('verified, expired and revoked each say plainly what happens next',()=>{
 const ok=verificationTelemetry(v('Verified'),{status:'Verified',reviewedAt:'2026-12-23T10:00:00.000Z',until:'2027-03-23'},at);
 assert.deepEqual(states(ok),['done','done','done']);
 assert.equal(ok.holder,'nobody');
 assert.match(ok.line,/Verified until Mar 23, 2027\. Sellers see the badge, never your files\./);
 const ex=verificationTelemetry(v('Verified'),{status:'Expired',reviewedAt:'2026-01-02T10:00:00.000Z',until:'2026-04-02'},at);
 assert.equal(ex.holder,'you');
 assert.match(ex.line,/expired on Apr 2, 2026/);
 const rv=verificationTelemetry(v('Revoked'),{status:'Revoked'},at);
 assert.equal(rv.holder,'you');
 assert.match(rv.line,/revoked/);
 assert.equal(rv.daysWaiting,null);
});
