import test from 'node:test';import assert from 'node:assert/strict';
import {listingFigures} from '../lib/listingFigures.ts';
import {formatFigure,leafSources,sourceText} from '../lib/figures.ts';
import {sampleListings} from '../lib/brokerageSamples.ts';
import {comparePrice} from '../lib/listingSignals.ts';

test('every listing figure names the listing record it comes from',()=>{
  for(const l of sampleListings){
    const F=listingFigures(l);
    for(const [key,f] of Object.entries(F)){
      for(const leaf of leafSources(f))assert.ok(leaf.kind==='input'&&leaf.name.includes(l.number),`${l.number} ${key} names its record`);
    }
    assert.equal(F.askingPrice.value,l.askingPrice);
    assert.equal(F.agreements.value,l.agreements);
  }
});

test('price to earnings is computed from the two figures it divides and matches the price check',()=>{
  const l=sampleListings[0],F=listingFigures(l);
  assert.equal(F.multiple.source.kind,'computed');
  assert.equal(F.multiple.source.formula,'Asking price divided by earnings');
  assert.equal(F.multiple.value,l.askingPrice/l.sde);
  // The detail page's multiple and the price-compare line show the same number.
  assert.equal(formatFigure(F.multiple),comparePrice(l).multiple+'\u00d7');
  assert.match(sourceText(F.multiple.source),/^Asking price divided by earnings, from Kalling’s listing record/);
});

test('plain words: no double hyphen reaches a buyer',()=>{
  for(const l of sampleListings)for(const f of Object.values(listingFigures(l)))assert.ok(!sourceText(f.source).includes('--'));
});
