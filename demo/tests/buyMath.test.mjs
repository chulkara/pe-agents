import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buyMath,buyMathStart,BUYER_FEE_PCT} from '../lib/buyMath.ts';
import {sbaCheck,sbaDefaults,annualPayment} from '../lib/sba.ts';

test('starts at 10% cash, a 5% standby note and the listing pages\' example rate', ()=>{
  assert.deepEqual(buyMathStart,{cashPct:10,notePct:5,ratePct:sbaDefaults(1,0).ratePct});
});

test('matches the SBA check for the same structure, with the payment shown monthly', ()=>{
  const m=buyMath({price:1650000,sde:470000,...buyMathStart});
  const c=sbaCheck({...sbaDefaults(1650000,470000),buyerCashPct:10,sellerNotePct:5,sellerNoteStandby:true});
  assert.equal(m.loan,1402500);assert.equal(m.buyerCash,165000);assert.equal(m.sellerNote,82500);
  assert.equal(m.loan,c.loan);assert.equal(m.dscr,c.dscr);
  assert.equal(m.monthlyPayment,Math.round(annualPayment(1402500,10.5,10)/12));
  assert.equal(m.sellerNotePayment,0,'a standby note is not paid while the SBA loan is');
  assert.ok(m.ok);assert.match(m.summary,/^Coverage is 1\.\d\d×, above the 1\.25× SBA lenders typically need\.$/);
});

test('says plainly when a structure does not work', ()=>{
  const thin=buyMath({price:1650000,sde:470000,cashPct:5,notePct:0,ratePct:10.5});
  assert.ok(!thin.ok);assert.match(thin.summary,/at least 10% equity/);
  const tight=buyMath({price:3400000,sde:400000,cashPct:10,notePct:5,ratePct:12});
  assert.ok(!tight.ok);assert.match(tight.summary,/typically need at least 1\.25x/);
  for(const m of [thin,tight])assert.ok(!m.summary.includes('--'));
});

test('adds Kalling\'s 8% buyer fee at closing on top of the buyer\'s cash, outside the SBA equity', ()=>{
  assert.equal(BUYER_FEE_PCT,8);
  const m=buyMath({price:3400000,sde:860000,...buyMathStart});
  assert.equal(m.fee,272000);assert.equal(m.buyerCash,340000);assert.equal(m.cashAtClosing,612000);
  assert.equal(m.loan,2890000,'the fee does not change the loan');
});
