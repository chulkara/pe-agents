// The home page's sample sale (Showcase.tsx) shows figures worked out in code from the sample's named inputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSaleReady,sampleOfferTerms,sampleOffers} from '../lib/sample.ts';
import {saleReadyReport} from '../lib/saleReady.ts';

test('each sample offer price is its stated share of the sample valuation, rounded to $10,000',()=>{
  const mid=saleReadyReport(sampleSaleReady([])).valuation.mid;
  const offers=sampleOffers(mid);
  assert.equal(offers.length,sampleOfferTerms.length);
  for(const o of offers){
    assert.equal(o.price%10000,0);
    assert.ok(Math.abs(o.price-mid*o.shareOfMid)<=5000,`${o.buyer} price traces to the valuation`);
    assert.equal(o.cashAtClosingPct+o.sellerNotePct,100,`${o.buyer} terms add up to the price`);
  }
});

test('the sample buyer counts the flow shows come from the sample buyer fit',()=>{
  const fit=sampleSaleReady([]).buyerFit;
  assert.ok(fit.strong<=fit.total);
  assert.equal(Object.values(fit.byType).reduce((a,b)=>a+b,0),fit.total);
});
