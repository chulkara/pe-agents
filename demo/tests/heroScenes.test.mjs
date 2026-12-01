import {test} from 'node:test';
import assert from 'node:assert/strict';
import {heroScenes,heroScenesText} from '../lib/heroScenes.ts';
import {saleReadyReport} from '../lib/saleReady.ts';
import {money} from '../lib/hvacValuation.ts';
import {sampleSaleReady,sampleOffers} from '../lib/sample.ts';

const input=sampleSaleReady([]),report=saleReadyReport(input),v=report.valuation;

test('four stages of a sale, three notes each, in order', ()=>{
  const s=heroScenes();
  assert.deepEqual(s.map(x=>x.label),['Value','Prepare','Meet buyers','Close']);
  for(const x of s)assert.equal(x.notes.length,3,x.label);
});

test('every figure is worked out from the sample and says where it came from', ()=>{
  const [value,prepare,buyers,close]=heroScenes();
  assert.equal(value.notes[0].title,`Estimate ready: ${money(v.low)} to ${money(v.high)}`);
  assert.equal(value.notes[0].source,`From ${input.basisSources.netProfit} and ${input.basisSources.ownerPay}`);
  assert.equal(value.notes[1].title,`Owner pay added back: ${money(input.inputs.ownerPay)}`);
  assert.equal(value.notes[1].source,`From ${input.basisSources.ownerPay}`);
  assert.equal(prepare.notes[0].title,`Biggest price lift found: ${money(report.drags[0].gainMid)}`);
  assert.equal(prepare.notes[0].source,report.drags[0].assumption);
  assert.equal(buyers.notes[0].title,`${input.buyerFit.total} buyers fit, ${input.buyerFit.strong} of them strongly`);
  const offer=sampleOffers(v.mid)[1];
  assert.equal(close.notes[0].title,`Offer received: ${money(offer.price)}`);
  assert.match(close.notes[0].source,new RegExp(`${offer.cashAtClosingPct}% cash at closing`));
  assert.equal(close.notes[1].title,`${sampleOffers(v.mid).length} offers side by side`);
  // Every note has a source or a next step, and every dollar figure says where it came from.
  for(const n of heroScenes().flatMap(x=>x.notes)){
    assert.ok(n.source.trim().length>5,`${n.title} has a source or next step`);
    if(n.title.includes('$'))assert.ok(/^From |cash at closing|^If |^With /.test(n.source),`${n.title} names where its figure came from`);
  }
});

test('plain words: no double hyphens, sentence case, text summary covers every stage', ()=>{
  const all=heroScenes().flatMap(x=>x.notes.flatMap(n=>[n.title,n.source]));
  for(const t of all){assert.ok(!t.includes('--'),t);assert.equal(t[0],t[0].toUpperCase(),t);}
  const text=heroScenesText();
  for(const l of ['Value:','Prepare:','Meet buyers:','Close:'])assert.ok(text.includes(l),l);
  assert.match(text,/Offer received: \$1\.\d+M/);
});
