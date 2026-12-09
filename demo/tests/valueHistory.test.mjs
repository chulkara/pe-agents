// Track your company's value (Dec 8): saved estimates in this browser, one per day, newest first.
import test from 'node:test';import assert from 'node:assert/strict';
import {readHistory,saveEstimate,valueChange,lastAnswers,MAX_SAVED,monthYear} from '../lib/valueHistory.ts';
const e=(at,mid,answers={revenue:2e6,ownerPay:150000,netProfit:220000})=>({at,low:mid-100000,mid,high:mid+100000,answers});

test('one entry per day, newest first, capped',()=>{
  let l=[];l=saveEstimate(l,e('2026-12-08T10:00:00Z',1e6));l=saveEstimate(l,e('2026-12-08T15:00:00Z',1.1e6));
  assert.equal(l.length,1);assert.equal(l[0].mid,1.1e6,'the later save that day wins');
  l=saveEstimate(l,e('2027-03-08T10:00:00Z',1.25e6));assert.deepEqual(l.map(x=>x.mid),[1.25e6,1.1e6]);
  for(let i=1;i<=20;i++)l=saveEstimate(l,e(`2028-01-${String(i).padStart(2,'0')}T00:00:00Z`,i));
  assert.equal(l.length,MAX_SAVED);assert.equal(l[0].mid,20);
});
test('change since the previous save',()=>{
  assert.equal(valueChange([e('2026-12-08T00:00:00Z',1e6)]),null);
  assert.deepEqual(valueChange([e('2027-03-08T00:00:00Z',1.25e6),e('2026-12-08T00:00:00Z',1.1e6)]),{delta:150000,since:'2026-12-08T00:00:00Z'});
  assert.equal(monthYear('2026-12-08T00:00:00Z'),'December 2026');
});
test('unreadable or tampered saves are dropped, never trusted',()=>{
  for(const raw of [null,'','not json','{}','[1,2]',JSON.stringify([{at:'nope',low:1,mid:2,high:3,answers:{}}]),JSON.stringify([{at:'2026-12-08',low:-1,mid:2,high:3,answers:{}}])])assert.deepEqual(readHistory(raw),[]);
  const ok=readHistory(JSON.stringify([{at:'2026-12-08T00:00:00Z',low:1,mid:2,high:3,answers:{revenue:5,ownerPay:-4,evil:'x',ownerRole:'runs-everything'}}]));
  assert.deepEqual(ok[0].answers,{revenue:5,ownerRole:'runs-everything'},'only known answers with sane values');
});
test('a return visit restores the owner’s own answers only',()=>{
  const r=lastAnswers([e('2027-03-08T00:00:00Z',1e6,{revenue:1,ownerPay:2,netProfit:3,licenseHolder:'employee'})]);
  assert.deepEqual(r.keys.sort(),['licenseHolder','netProfit','ownerPay','revenue']);assert.equal(lastAnswers([]),null);
});
