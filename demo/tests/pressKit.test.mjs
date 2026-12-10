// The press kit ZIP (Dec 10): four recoloured logos and a plain-text guide built from the brand data, no type section.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {unzipSync,strFromU8} from 'fflate';
import {pressKitFiles,pressKitZip,pressKitName} from '../lib/pressKit.ts';
import {boilerplate,brandColours,logoRules} from '../lib/brand.ts';

const svg=f=>readFile(new URL('../src/design/brand/'+f,import.meta.url),'utf8');

test('the zip unpacks to the guide and four logos, recoloured, and is the same every time',async()=>{
  const [w,m]=await Promise.all([svg('kalling-wordmark.svg'),svg('kalling-mark.svg')]);
  assert.equal(pressKitName,'kalling-press-kit.zip');
  const zip=pressKitZip(w,m),files=unzipSync(zip);
  assert.deepEqual(Object.keys(files).sort(),['Kalling press kit.txt','logo/kalling-logo-black.svg','logo/kalling-logo-porcelain.svg','logo/kalling-mark-black.svg','logo/kalling-mark-porcelain.svg']);
  for(const [p,colour] of [['logo/kalling-logo-black.svg','#000000'],['logo/kalling-mark-porcelain.svg','#F7F3ED']]){
    const s=strFromU8(files[p]);assert.match(s,/^<svg/);assert.ok(s.includes(`fill="${colour}"`),p);assert.ok(!s.includes('currentColor'),p);}
  assert.deepEqual(Buffer.from(pressKitZip(w,m)),Buffer.from(zip),'same bytes from the same data');
  const unpacked=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strFromU8(v)]));
  assert.deepEqual(unpacked,pressKitFiles(w,m));
});

test('the guide has the description, logo rules, colours and contact; no fonts, no double dashes',()=>{
  const g=pressKitFiles('<svg fill="currentColor"><title>x</title></svg>','<svg/>')['Kalling press kit.txt'];
  for(const t of [boilerplate.short,boilerplate.long,...logoRules,...brandColours.map(c=>c.hex),'arylamgt@gmail.com'])assert.ok(g.includes(t),t);
  assert.ok(!/Clash Grotesk|Manrope|Instrument Serif|Forum|Type\n/.test(g),'type was taken out (Karan, Dec 10)');
  assert.ok(!g.includes('--'));
});
