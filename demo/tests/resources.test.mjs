import test from 'node:test';
import assert from 'node:assert/strict';
import {resources,resourcesFor,audiences,resourceLabels,labelsInUse} from '../lib/resources.ts';

test('every resource has a known page, a plain summary and a single audience',()=>{
  const pages=['/guide','/value','/sell','/buy','/listings'];
  assert.equal(new Set(resources.map(r=>r.id)).size,resources.length);
  for(const r of resources){assert.ok(pages.includes(r.href),r.href);assert.ok(audiences.includes(r.audience));assert.ok(r.summary.length>20&&!r.summary.includes('--'));assert.ok(!/\d/.test(r.summary),'no figures without a source: '+r.summary);}
  assert.equal(resourcesFor('Owners')[0].id,'sale-guide','the newest dated item comes first');
  assert.deepEqual(resourcesFor('Buyers').map(r=>r.id),['how-buying-works','sba-check']);
});

test('labels: the six in order, only those in use show, and filtering keeps the audience split',()=>{
  assert.deepEqual(resourceLabels.map(l=>l.label),['Guides','Tools','Insights','News','Articles','Podcasts']);
  assert.deepEqual(labelsInUse().map(l=>l.label),['Guides','Tools']);
  assert.deepEqual(labelsInUse([...resources,{id:'x',kind:'Podcast',audience:'Owners',title:'Fictional episode',summary:'A fictional episode used only in this test.',href:'/sell'}]).map(l=>l.label),['Guides','Tools','Podcasts']);
  assert.ok(resourcesFor('Owners','Tool').every(r=>r.kind==='Tool'));assert.deepEqual(resourcesFor('Buyers','Guide').map(r=>r.id),['how-buying-works']);
});
