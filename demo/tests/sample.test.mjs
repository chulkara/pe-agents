import test from 'node:test';import assert from 'node:assert/strict';
import {seedSample,memoryKV,sampleMissingSplit,sampleSaleReady,sampleRequests} from '../lib/sample.ts';
import {saleReadyReport} from '../lib/saleReady.ts';
import {isMissing,leafSources} from '../lib/figures.ts';

test('the sample portal seeds a believable mid-sale owner view, in memory only',async()=>{
  const kv=memoryKV(),{id,owner}=await seedSample(kv);
  const b=await owner.load(id);
  assert.equal(b.portal.businessName,'Russo Heating & Air');
  assert.equal(b.requests.length,6);
  assert.equal(b.requests.filter(r=>r.status==='Accepted').length,4);
  assert.equal(b.answers.team,'');
  assert.deepEqual(b.buyers.map(x=>x.stage).sort(),['Reviewing information','Under NDA']);
  assert.match(b.answers.history,/Green Brook/);
  assert.equal(b.steps.length,4);
  assert.equal(b.saleReady.length,1);
  const r=saleReadyReport(b.saleReady[0].input);
  assert.deepEqual([r.readiness.done,r.readiness.total],[4,6]);
  assert.equal(r.drags[0].key,'license');
  assert.match(b.saleReady[0].note,/Four of six records are in/);
  assert.equal(b.saleReady[0].input.buyerFit.total,9);
});

test('the commercial split is genuinely missing: the page shows the ask and the follow-up list carries it',async()=>{
  const r=saleReadyReport(sampleSaleReady(sampleRequests.map(x=>({title:x.title,status:x.status}))));
  // The missing figure is the ask, never a number, and it moves nothing: the pinned band proves the
  // valuation is unchanged (tests/sampleNumbers.test.mjs), and no adjustment mentions the mix.
  assert.equal(r.missingFigures.length,1);
  assert.equal(r.missingFigures[0].label,sampleMissingSplit.label);
  assert.equal(r.missingFigures[0].ask,sampleMissingSplit.ask);
  assert.ok(isMissing(r.missingFigures[0].figure));
  assert.ok(!('value' in r.missingFigures[0].figure));
  assert.ok(!r.valuation.adjustments.some(a=>a.label==='Balanced customer mix'),'an unanswered split moves nothing');
  // End to end: the portal's Coming up list carries the matching step for the owner.
  const {id,owner}=await seedSample(memoryKV());
  const b=await owner.load(id);
  const step=b.steps.find(s=>s.text===sampleMissingSplit.step);
  assert.ok(step,'the follow-up list surfaces the missing split');
  assert.equal(step.owner,'You');
});

test('every headline figure on the sample sale-ready page traces to the sample documents',()=>{
  const r=saleReadyReport(sampleSaleReady(sampleRequests.map(x=>({title:x.title,status:x.status}))));
  for(const [name,f] of Object.entries(r.figures)){
    const leaves=leafSources(f).map(s=>s.kind==='document'?s.doc:s.name);
    assert.ok(leaves.includes('pl-2025.pdf'),name+' traces to the P&L');
    assert.ok(leaves.includes('tax-return-2025.pdf'),name+' traces to the tax return');
  }
  assert.equal(r.figures.low.value,r.valuation.low);
  assert.equal(r.figures.high.value,r.valuation.high);
});

test('every visit starts fresh',async()=>{
  const a=memoryKV(),b=memoryKV();await seedSample(a);
  assert.equal(b.getItem('kalling-portal-demo-v1'),null);
});
