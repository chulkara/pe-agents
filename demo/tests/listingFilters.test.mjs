import test from 'node:test';
import assert from 'node:assert/strict';
import {filterListings,listingTags} from '../lib/brokerage.ts';
import {sampleListings} from '../lib/brokerageSamples.ts';

test('tags come from the listing’s own terms',()=>{
  assert.deepEqual(listingTags({sellerFinancing:true,realEstate:'Real estate available'}),['Seller financing','Real estate available']);
  assert.deepEqual(listingTags({sellerFinancing:false,realEstate:'Leased facility'}),[]);
  assert.deepEqual(listingTags({sellerFinancing:false,realEstate:'Home-based'}),[]);
});
test('filters keep only listings with the term, and combine with the rest',()=>{
  // Every sample offers seller financing, so one listing without it shows the filter working.
  const list=[...sampleListings,{...sampleListings[0],id:'no-terms',number:'KL-2000',sellerFinancing:false,realEstate:'Leased facility'}];
  const sf=filterListings(list,{sellerFinancing:true}),re=filterListings(list,{realEstate:true});
  assert.ok(sf.length>0&&sf.length<list.length);assert.ok(sf.every(l=>l.sellerFinancing));assert.ok(!sf.some(l=>l.id==='no-terms'));
  assert.equal(sf.length,list.filter(l=>l.sellerFinancing).length);
  assert.ok(re.length>0&&re.every(l=>l.realEstate==='Real estate available'));
  const both=filterListings(sampleListings,{sellerFinancing:true,realEstate:true});
  assert.deepEqual(both.map(l=>l.id),sampleListings.filter(l=>l.sellerFinancing&&l.realEstate==='Real estate available').map(l=>l.id));
  assert.deepEqual(filterListings(list,{sellerFinancing:true,state:'NY'}).map(l=>l.id),sf.filter(l=>['New York City','Long Island','Hudson Valley','Westchester & Rockland'].includes(l.region)).map(l=>l.id));
  assert.deepEqual(filterListings(list,{q:'seller financing'}).map(l=>l.id),sf.map(l=>l.id),'searching the words finds the tag');
  assert.equal(filterListings(sampleListings,{}).length,sampleListings.length,'off by default');
});
