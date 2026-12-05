import {test} from 'node:test';
import assert from 'node:assert/strict';
import {improvements,byMonth} from '../lib/improvements.ts';

test('improvements are dated, newest first by month, in plain words',()=>{
  assert.ok(improvements.length>=8);
  for(const i of improvements){
    assert.match(i.date,/^\d{4}-\d{2}-\d{2}$/);assert.ok(!Number.isNaN(Date.parse(i.date)));
    assert.ok(['Owners','Buyers','Owners and buyers'].includes(i.for));
    for(const t of [i.title,i.body,i.result||''])assert.ok(!t.includes('--'),'no double hyphen: '+t);
    assert.ok(i.title.length<=70,'short titles');assert.ok(!/\b(SDE|LOI|NDA|RPC|PR)\b/.test(i.title+' '+i.body),'no jargon: '+i.title);
  }
  const months=byMonth();assert.equal(months[0].month,'December 2026');
  const flat=months.flatMap(m=>m.items.map(i=>i.date));assert.deepEqual(flat,[...flat].sort().reverse());
  assert.equal(flat.length,improvements.length);
});

test('a measured result names a number, never a goal',()=>{
  for(const i of improvements.filter(x=>x.result))assert.match(i.result,/\d/,i.title);
});
