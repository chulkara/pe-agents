import test from 'node:test';
import assert from 'node:assert/strict';
import {resources,resourcesFor,audiences} from '../lib/resources.ts';

test('every resource has a known page, a plain summary and a single audience',()=>{
  const pages=['/guide','/value','/sell','/buy','/listings'];
  assert.equal(new Set(resources.map(r=>r.id)).size,resources.length);
  for(const r of resources){assert.ok(pages.includes(r.href),r.href);assert.ok(audiences.includes(r.audience));assert.ok(r.summary.length>20&&!r.summary.includes('--'));assert.ok(!/\d/.test(r.summary),'no figures without a source: '+r.summary);}
  assert.equal(resourcesFor('Owners')[0].id,'sale-guide','the newest dated item comes first');
  assert.deepEqual(resourcesFor('Buyers').map(r=>r.id),['how-buying-works','sba-check']);
});
