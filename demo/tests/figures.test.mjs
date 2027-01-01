import test from 'node:test';import assert from 'node:assert/strict';
import {MISSING_LABEL,citeText,computedFigure,documentFigure,figureValue,formatFigure,inputFigure,isMissing,leafSources,missingFigure,sourceText} from '../lib/figures.ts';

test('a computed figure traces to its leaf documents and named inputs, without repeats',()=>{
  const revenue=documentFigure(2600000,'pl-2025.pdf',1);
  const profit=documentFigure(243000,'pl-2025.pdf',1);
  const ownerPay=documentFigure(168000,'tax-return-2025.pdf',3);
  const addBack=inputFigure(12000,'stated by the owner, not yet documented');
  const sde=computedFigure(168000+243000+12000,[ownerPay,profit,addBack],'Owner pay + profit + add-backs');
  const low=computedFigure(1150000,[sde],'Owner earnings × 2.8, rounded');
  const leaves=leafSources(low);
  assert.deepEqual(leaves,[
    {kind:'document',doc:'tax-return-2025.pdf',page:3},
    {kind:'document',doc:'pl-2025.pdf',page:1},
    {kind:'input',name:'stated by the owner, not yet documented'},
  ]);
  assert.equal(sourceText(low.source),'Owner earnings × 2.8, rounded, from tax-return-2025.pdf, page 3; pl-2025.pdf, page 1; stated by the owner, not yet documented');
  assert.equal(citeText(leaves[0]),'tax-return-2025.pdf, page 3');
  assert.equal(sourceText(revenue.source),'From pl-2025.pdf, page 1');
});

test('a missing figure never yields a value, and nothing can be computed from it',()=>{
  const m=missingFigure('What share of your revenue is commercial work?');
  assert.ok(isMissing(m));
  assert.equal(m.ask,'What share of your revenue is commercial work?');
  assert.ok(!('value' in m),'a missing figure carries no value at all');
  assert.throws(()=>figureValue(m),/has no value/);
  assert.throws(()=>formatFigure(m),/has no value/);
  assert.throws(()=>computedFigure(1,[m],'anything'),/cannot rest on a missing figure/);
  assert.throws(()=>missingFigure(''),/must be named/);
  assert.equal(MISSING_LABEL,'Missing - ask the seller');
  assert.ok(!MISSING_LABEL.includes('--'));
});

test('figures refuse values and sources a person cannot check',()=>{
  assert.throws(()=>documentFigure(NaN,'pl-2025.pdf',1),/finite number/);
  assert.throws(()=>documentFigure(1,'',1),/must be named/);
  assert.throws(()=>documentFigure(1,'pl-2025.pdf',0),/page/);
  assert.throws(()=>inputFigure(Infinity,'the owner'),/finite number/);
  assert.throws(()=>inputFigure(1,' '),/must be named/);
  assert.throws(()=>computedFigure(1,[],'nothing to trace'),/names the figures/);
});

test('formatting is computed from the figure alone',()=>{
  const name='Kalling’s listing record for KL-1047, prepared with the seller';
  assert.equal(formatFigure(inputFigure(3400000,name)),'$3.4M');
  assert.equal(formatFigure(inputFigure(860000,name)),'$860K');
  assert.equal(formatFigure(inputFigure(1150000,name)),'$1.15M');
  assert.equal(formatFigure(inputFigure(11500000,name)),'$11.5M');
  assert.equal(formatFigure(inputFigure(243000,name),'exact'),'$243,000');
  assert.equal(formatFigure(inputFigure(1900,name,'count')),'1,900');
  assert.equal(formatFigure(inputFigure(58,name,'percent')),'58%');
  assert.equal(formatFigure(computedFigure(3400000/860000,[inputFigure(3400000,name),inputFigure(860000,name)],'Asking price divided by earnings','multiple')),'4.0×');
  assert.equal(formatFigure(inputFigure(0,name)),'$0K');
});
