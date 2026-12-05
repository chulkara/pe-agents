import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitsTypicalSba,comparePrice} from '../lib/listingSignals.ts';
import {sbaCheck,sbaDefaults} from '../lib/sba.ts';
import {estimateHvacValue,sizeBand} from '../lib/hvacValuation.ts';

test('the SBA badge agrees with the check the listing page opens with',()=>{
  for(const [price,sde,fin] of [[1500000,450000,false],[2400000,300000,false],[2400000,300000,true],[900000,260000,true],[5000000,600000,false]]){
    const c=sbaCheck({...sbaDefaults(price,sde),sellerNotePct:fin?5:0});
    assert.equal(fitsTypicalSba({askingPrice:price,sde,sellerFinancing:fin}),c.meetsCoverage&&c.issues.length===0,`${price}/${sde}/${fin}`);
  }
  assert.equal(fitsTypicalSba({askingPrice:1500000,sde:450000,sellerFinancing:false}),true,'a modest multiple fits');
  assert.equal(fitsTypicalSba({askingPrice:5000000,sde:600000,sellerFinancing:false}),false,'a stretched price does not');
  assert.equal(fitsTypicalSba({askingPrice:0,sde:450000,sellerFinancing:false}),false,'bad data never earns the badge');
});

test('the price check places the asking multiple against the starting range for that size',()=>{
  assert.deepEqual(comparePrice({askingPrice:1500000,sde:500000}),{multiple:'3.0',band:'Established (SDE $250K to $750K)',low:2.8,high:3.6,position:'within'});
  assert.equal(comparePrice({askingPrice:1200000,sde:500000}).position,'below');
  assert.equal(comparePrice({askingPrice:2000000,sde:500000}).position,'above');
  assert.equal(comparePrice({askingPrice:3600000,sde:1000000}).position,'within','the edge of the range counts as within, at the shown rounding');
  assert.equal(comparePrice({askingPrice:1000000,sde:0}),null);
});

test('the estimate still uses the same size bands after sharing them',()=>{
  const v=estimateHvacValue({revenue:3000000,ownerPay:200000,netProfit:250000,addBacks:50000,maintenancePct:40,agreements:0,commercialPct:0,newConstructionPct:0,technicians:2,ownerRole:'key-relationships',topCustomerPct:10,years:10,trend:'flat',licenseHolder:'owner-and-employee'});
  assert.equal(v.band,sizeBand(500000).label);
});
