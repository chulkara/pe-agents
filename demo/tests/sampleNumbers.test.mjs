import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleNumbers,sampleNumbersText} from '../lib/sampleNumbers.ts';
import {memoryKV,sampleOffers,sampleRequests,sampleSaleReady,seedSample} from '../lib/sample.ts';
import {saleReadyReport} from '../lib/saleReady.ts';
import {money} from '../lib/hvacValuation.ts';

test('every figure on the band is computed from a sample record, not typed', ()=>{
  const figures=sampleNumbers();
  const requests=sampleRequests.map(r=>({title:r.title,status:r.status}));
  const v=saleReadyReport(sampleSaleReady(requests)).valuation;
  assert.equal(figures[0].value,`${money(v.low)} to ${money(v.high)}`,'the estimate comes from the valuation code, from the sample inputs');
  const fit=sampleSaleReady(requests).buyerFit;
  assert.equal(figures[1].value,String(fit.total),'buyer count from the buyer-fit record');
  assert.ok(figures[1].label.includes(`${fit.strong} of them strongly`),'the strong count is computed too');
  assert.equal(figures[2].value,String(sampleOffers(v.mid).length),'offer count from the sample offers');
  let checked=0;for(const r of sampleRequests)if(r.status==='Accepted')checked+=1;
  assert.equal(figures[3].value,`${checked} of ${sampleRequests.length}`,'record counts from the request list');
  for(const f of figures)assert.ok(f.source.length>10,`${f.label} says which record it comes from`);
  for(const f of figures)assert.equal(f.money,f.value.startsWith('$'),`${f.value}: only money is set as money`);
});

// Pinned values: if an edit to the sample would change the public band, this fails and the change
// to the valuation page is made deliberately, with the pins updated in the same PR.
test('the band today, pinned', ()=>{
  assert.deepEqual(sampleNumbers().map(f=>f.value),['$1.15M to $1.52M','9','3','4 of 6']);
});

test('the portal is seeded from the same request list the band counts', async ()=>{
  const {id,owner}=await seedSample(memoryKV());
  const b=await owner.load(id);
  assert.equal(b.requests.length,sampleRequests.length);
  assert.equal(b.requests.filter(r=>r.status==='Accepted').length,sampleRequests.filter(r=>r.status==='Accepted').length);
  for(const r of sampleRequests)assert.ok(b.requests.some(x=>x.title===r.title),r.title);
});

test('plain words: no double hyphen, and the text form says every figure', ()=>{
  const t=sampleNumbersText();
  assert.ok(!t.includes('--'));
  for(const f of sampleNumbers()){
    assert.ok(t.includes(f.value),f.value);
    assert.ok(!f.label.includes('--')&&!f.source.includes('--'),f.label);
  }
});
