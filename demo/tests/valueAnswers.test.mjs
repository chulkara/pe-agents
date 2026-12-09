// Only the owner's own answers move the free estimate (Dec 7, "first ten minutes").
import test from 'node:test';import assert from 'node:assert/strict';
import {answeredEstimate,carriedAnswerKeys,estimateHvacValue,optionalAnswers} from '../lib/hvacValuation.ts';
import {quickEstimateLink} from '../lib/valueAnswers.ts';
import {addBackImpact,noAddBacks} from '../lib/addBacks.ts';
const D={revenue:2000000,ownerPay:150000,netProfit:220000,addBacks:0,maintenancePct:45,agreements:600,commercialPct:15,newConstructionPct:5,technicians:6,ownerRole:'key-relationships',topCustomerPct:8,years:15,trend:'flat',licenseHolder:'owner-only'};
const core=['revenue','ownerPay','netProfit'];

test('an unanswered question moves nothing',()=>{
  const all=estimateHvacValue(D),none=estimateHvacValue(D,{unanswered:optionalAnswers});
  assert.ok(all.adjustments.some(a=>a.label==='License continuity'),'the typical company is marked down for an owner-only license');
  assert.deepEqual(none.adjustments,[],'with nothing answered, no adjustment');
  assert.deepEqual(none.readiness.map(r=>r.label),['Clean books'],'only what the core numbers show is scored');
  assert.equal(none.multipleLow,2.8);assert.equal(none.multipleHigh,3.6);
  const noLicense=estimateHvacValue(D,{unanswered:['licenseHolder']});
  assert.ok(!noLicense.adjustments.some(a=>a.label==='License continuity'));assert.ok(!noLicense.readiness.some(r=>r.label==='Team and license'));
  assert.ok(noLicense.mid>all.mid,'leaving the license blank no longer lowers the price');
});

test('existing callers see the same estimate',()=>{
  assert.deepEqual(estimateHvacValue(D),estimateHvacValue(D,{}));assert.deepEqual(estimateHvacValue(D),estimateHvacValue(D,{unanswered:[]}));
});

test('no estimate until revenue, owner pay and profit are in',()=>{
  const a=answeredEstimate(D,[]);assert.equal(a.v,null);assert.deepEqual(a.missing,['revenue last year','what you pay yourself','pre-tax profit']);
  const b=answeredEstimate(D,['revenue','netProfit']);assert.equal(b.v,null);assert.deepEqual(b.missing,['what you pay yourself']);
  const c=answeredEstimate({...D,netProfit:0},core);assert.ok(c.v,'zero profit is an answer');assert.deepEqual(c.v.adjustments,[]);assert.equal(c.err,'');
  const d=answeredEstimate(D,[...core,'maintenancePct','licenseHolder']);
  assert.deepEqual(d.v.adjustments.map(a=>a.label).sort(),['License continuity','Recurring service revenue']);
  assert.ok(!d.unanswered.includes('licenseHolder'));
  assert.match(answeredEstimate({...D,ownerPay:0,netProfit:0},core).err,/owner pay and profit/);
});

test('a quick-estimate link carries only the sliders the owner moved',()=>{
  assert.equal(quickEstimateLink(D,{}),'');
  assert.equal(quickEstimateLink(D,{revenue:true}),'?revenue=2000000');
  assert.equal(quickEstimateLink(D,{earnings:true,service:true}),'?earnings=370000&service=45');
  const q=s=>new URLSearchParams(s);
  assert.deepEqual(carriedAnswerKeys(q('')),[]);
  assert.deepEqual(carriedAnswerKeys(q('revenue=2000000')),['revenue']);
  assert.deepEqual(carriedAnswerKeys(q('earnings=370000&service=45')),['ownerPay','netProfit','maintenancePct']);
  assert.deepEqual(carriedAnswerKeys(q('revenue=1&ownerPay=1&netProfit=2&service=40')),['revenue','ownerPay','netProfit','maintenancePct']);
  assert.deepEqual(carriedAnswerKeys(q('revenue=abc&earnings=-5&ownerPay=3')),[],'unreadable or half answers are not answers');
});

test('add-backs are priced against the same estimate the owner sees',()=>{
  const un=optionalAnswers.filter(k=>k!=='licenseHolder');
  const r=addBackImpact(D,{...noAddBacks,vehicle:20000},un);
  assert.equal(r.before.mid,estimateHvacValue(D,{unanswered:un}).mid);
  assert.equal(r.after.mid,estimateHvacValue({...D,addBacks:20000},{unanswered:un}).mid);
});
