import test from 'node:test';
import assert from 'node:assert/strict';
import {guideSections,guideSources,valueRows,recordsToGather,guideContents,guideEdition} from '../lib/saleGuide.ts';
import {sizeBand} from '../lib/hvacValuation.ts';
import {hvacRequestTemplates} from '../lib/engagement.ts';

test('every rule and figure in the guide points to a listed source',()=>{
  const ids=new Set(guideSources.map(s=>s.id));
  assert.equal(ids.size,guideSources.length,'source ids are unique');
  for(const s of guideSources){assert.match(s.url,/^https:\/\//,s.id);assert.match(s.checkedOn,/^\d{4}-\d{2}-\d{2}$/);}
  for(const sec of guideSections())for(const p of sec.points){
    for(const id of p.sources)assert.ok(ids.has(id),`${sec.id}: unknown source ${id}`);
    if(/\d/.test(p.text))assert.ok(p.sources.length>0,`a figure needs a source: ${p.text}`);
  }
  const text=JSON.stringify(guideSections());assert.ok(!text.includes('--'));assert.ok(!/\b8%|percent fee/.test(text),'no fee percentage until the attorney has checked the wording');
});
test('the value table and the records list come from the same code the site uses',()=>{
  const rows=valueRows();assert.equal(rows.length,4);
  for(const [i,sde] of [200000,500000,1000000,2500000].entries()){const b=sizeBand(sde);assert.equal(rows[i].band,b.label);assert.equal(rows[i].multiples,`${b.lo}× to ${b.hi}×`);}
  assert.equal(rows[1].example,'$500,000 of earnings: $1,400,000 to $1,800,000');
  const today=new Date('2026-12-05');
  assert.deepEqual(recordsToGather(today),hvacRequestTemplates({today}).filter(t=>t.round==='First round').map(t=>t.title));
  assert.equal(recordsToGather(today).length,6);
});
test('the printed contents: title page, contents, then a page per section and the sources last',()=>{
  const c=guideContents(),s=guideSections();
  assert.deepEqual(c.map(x=>x.page),[3,3,4,4,5,5,5,6]);
  assert.ok(!/offdeal/i.test(JSON.stringify({guideSources,s})),'no competitor named or cited');assert.deepEqual(c.slice(0,-1).map(x=>x.title),s.map(x=>x.title));
  assert.equal(c.at(-1).title,'Sources');assert.ok(c.every(x=>x.summary.length>10&&!x.summary.includes('--')));
  assert.equal(guideEdition(),'December 2026');
});
