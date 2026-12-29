// The count-up's formatting (PR 5 of 5): countFrame renders a computed figure part-way through the
// count. The rules pinned here: at p=1 the result is the original computed string, exactly (the
// band always ends at the code-computed figure, hard rule 6); decimal places and comma grouping
// are kept at every step; words around the numbers never change; strings without numbers pass
// through untouched. All figures here are from the fictional worked sample or invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import {countFrame,hasNumber} from '../lib/countFrame.ts';

test('p=1 returns the exact original string', ()=>{
  for(const v of ['$1.15M to $1.52M','4 of 6','9','12,500','$1,234,567','2.5× earnings','No figures here'])
    assert.equal(countFrame(v,1),v);
});

test('p=0 zeroes every number, keeping its shape', ()=>{
  assert.equal(countFrame('$1.15M to $1.52M',0),'$0.00M to $0.00M');
  assert.equal(countFrame('4 of 6',0),'0 of 0');
  assert.equal(countFrame('12,500',0),'0');
});

test('decimal places are kept part-way through', ()=>{
  assert.equal(countFrame('$1.50M',.5),'$0.75M');
  assert.equal(countFrame('2.5×',.4),'1.0×');
  // Two decimals stay two decimals at every step.
  assert.match(countFrame('$1.15M to $1.52M',.5),/^\$\d\.\d\dM to \$\d\.\d\dM$/);
});

test('comma grouping is kept for grouped numbers', ()=>{
  assert.equal(countFrame('12,500',.5),'6,250');
  assert.equal(countFrame('$2,000,000 revenue',.75),'$1,500,000 revenue');
});

test('every number in the string is scaled, and the words never change', ()=>{
  assert.equal(countFrame('4 of 6',.5),'2 of 3');
  assert.equal(countFrame('9 buyers fit, 3 of them strongly',1/3),'3 buyers fit, 1 of them strongly');
});

test('counts rise monotonically to the final value', ()=>{
  const read=s=>parseFloat(s.replace(/[^0-9.]/g,''));
  let last=-1;
  for(const p of [0,.25,.5,.75,1]){
    const v=read(countFrame('$1.52M',p));
    assert.ok(v>=last,`p=${p} does not fall back`);last=v;
  }
  assert.equal(last,1.52);
});

test('hasNumber tells counting strings from plain words', ()=>{
  assert.equal(hasNumber('$1.15M'),true);
  assert.equal(hasNumber('4 of 6'),true);
  assert.equal(hasNumber('No figures here'),false);
  // The check is fresh every call (the shared regex is global; a stale lastIndex must not leak).
  assert.equal(hasNumber('7'),true);
  assert.equal(hasNumber('7'),true);
});
