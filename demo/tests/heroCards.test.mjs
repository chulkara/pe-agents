import {test} from 'node:test';
import assert from 'node:assert/strict';
import {heroCards,heroCardInputs,heroCardsText} from '../lib/heroCards.ts';
import {estimateHvacValue,money} from '../lib/hvacValuation.ts';
import {sampleSaleReady,sampleOffers} from '../lib/sample.ts';

test('three sample companies at three stages, Russo in the middle', ()=>{
  const c=heroCards();
  assert.deepEqual(c.map(x=>x.stage),['Getting a valuation','Meeting buyers','Comparing offers']);
  assert.equal(c[1].company,'Russo Heating & Air');
  for(const x of c)assert.match(x.place,/County, (NJ|NY)$/,'New Jersey and New York only');
});

test('every figure is worked out from named inputs and says where it came from', ()=>{
  const [valuing,buyers,offers]=heroCards();
  const v=estimateHvacValue(heroCardInputs.shore);
  assert.equal(valuing.figure,`${money(v.low)} to ${money(v.high)}`);
  const fit=sampleSaleReady([]).buyerFit;
  assert.equal(buyers.figure,String(fit.total));assert.equal(buyers.figureLabel,`buyers fit, ${fit.strong} of them strongly`);
  const o=sampleOffers(estimateHvacValue(heroCardInputs.hudson).mid),best=o.reduce((a,b)=>b.price>a.price?b:a);
  assert.equal(offers.figure,money(best.price));assert.equal(offers.source,`${best.buyer}, ${best.cashAtClosingPct}% cash at closing`);
  for(const x of heroCards())assert.ok(x.source.length>10,x.company);
  assert.deepEqual(heroCards().map(x=>x.money),[true,false,true],'only money is set as money');
  for(const x of heroCards())assert.equal(x.money,x.figure.startsWith('$'),x.figure);
});

test('the invented companies stay in Kalling\'s range and the text says every card', ()=>{
  for(const i of Object.values(heroCardInputs))assert.ok(i.revenue>=1e6&&i.revenue<=5e6,'$1M to $5M revenue');
  const t=heroCardsText();for(const x of heroCards())assert.ok(t.includes(x.company)&&t.includes(x.figure));
  assert.ok(!t.includes('--'));
});
