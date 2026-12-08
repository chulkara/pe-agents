// Buying power on listings (Dec 8): arithmetic on the listing's own figures, same assumptions as the SBA check.
import test from 'node:test';import assert from 'node:assert/strict';
import {cashNeeded,reach,priceReach,savedCash,BUYING_POWER_KEY} from '../lib/buyingPower.ts';
import {sbaCheck,sbaDefaults} from '../lib/sba.ts';
import {fitsTypicalSba} from '../lib/listingSignals.ts';

test('a company whose earnings cover the loan at 10% down needs 10% in cash',()=>{
  const l={askingPrice:2_000_000,sde:600_000,sellerFinancing:false};
  assert.equal(fitsTypicalSba(l),true);assert.equal(cashNeeded(l),200_000);
  assert.deepEqual(reach(250_000,l),{kind:'within',cashIn:200_000});
  assert.deepEqual(reach(150_000,l),{kind:'more-cash',cashIn:200_000,short:50_000});
});
test('a seller note on standby halves the cash at the minimum',()=>{
  const l={askingPrice:2_000_000,sde:600_000,sellerFinancing:true};
  assert.equal(cashNeeded(l),100_000);
  const c=sbaCheck({...sbaDefaults(2_000_000,600_000),buyerCashPct:5,sellerNotePct:5});assert.equal(c.issues.length,0);
});
test('thin earnings need more cash down, found in whole percent and checked against the SBA check itself',()=>{
  const l={askingPrice:3_000_000,sde:450_000,sellerFinancing:false};
  assert.equal(fitsTypicalSba(l),false);
  const need=cashNeeded(l);assert.ok(need>300_000);const pct=need/3_000_000*100;assert.equal(pct,Math.round(pct));
  assert.equal(sbaCheck({...sbaDefaults(3_000_000,450_000),buyerCashPct:pct}).meetsCoverage,true);
  assert.equal(sbaCheck({...sbaDefaults(3_000_000,450_000),buyerCashPct:pct-1}).meetsCoverage,false,'one percent less does not work');
});
test('earnings below a market salary: no loan works',()=>{assert.deepEqual(reach(1e6,{askingPrice:500_000,sde:80_000,sellerFinancing:false}),{kind:'earnings'});});
test('headline price: 10 times the cash, within the $5 million loan limit, in $25,000 steps',()=>{
  assert.equal(priceReach(250_000),2_500_000);assert.equal(priceReach(123_456),1_225_000);assert.equal(priceReach(1_000_000),6_000_000);assert.equal(priceReach(0),0);
});
test('saved cash is read safely',()=>{
  const m=new Map([[BUYING_POWER_KEY,'300000']]);assert.equal(savedCash(k=>m.get(k)??null),300000);
  for(const v of ['','-5','abc','1e12',null])assert.equal(savedCash(()=>v),0);
  assert.equal(savedCash(()=>{throw Error('private mode');}),0);
});
