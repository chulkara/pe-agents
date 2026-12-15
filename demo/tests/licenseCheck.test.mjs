// License check (Dec 14): the plan follows the answers, every rule cites a guide source, no invented figures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {licensePlan,missingAnswers,planSources,planText} from '../lib/licenseCheck.ts';
import {guideSources} from '../lib/saleGuide.ts';

const nj={state:'nj',holder:'me',otherLicensed:'no',stay:'no',nyAreas:[]};
const texts=p=>p.sections.flatMap(s=>s.lines.map(l=>l.text));

test('asks for what it still needs, and only for the states chosen',()=>{
  assert.deepEqual(missingAnswers({nyAreas:[]}),['Where your company works']);
  assert.deepEqual(missingAnswers({state:'ny',nyAreas:[]}),['Where in New York you work']);
  assert.deepEqual(missingAnswers({state:'both',holder:'me',nyAreas:['nyc']}),['Whether anyone else holds a master license','Whether you would stay on after the sale']);
  assert.deepEqual(missingAnswers(nj),[]);
});

test('sole license holder stepping away: two options, no "you stay" option, and the 60-day warning',()=>{
  const p=licensePlan(nj),t=texts(p),opts=p.sections[0].lines.filter(l=>l.kind==='option').map(l=>l.text);
  assert.equal(p.sections.length,1);assert.equal(p.sections[0].title,'Your New Jersey license');
  assert.equal(opts.length,2);assert.ok(opts.every(o=>!o.startsWith('You stay on')));
  assert.ok(t.includes('You plan to step away at closing, so one of these has to be in place on the closing day.'));
  assert.equal(p.sections[0].lines.find(l=>l.kind==='warning').sources[0],'nj-bfr-60');
});

test('a licensed employee or staying on changes the options and drops the warning',()=>{
  const p=licensePlan({...nj,otherLicensed:'yes',stay:'yes'}),opts=p.sections[0].lines.filter(l=>l.kind==='option').map(l=>l.text);
  assert.equal(opts.length,3);assert.match(opts[1],/^Your employee who holds a master license/);assert.match(opts[2],/^You stay on as the representative/);
  assert.ok(!p.sections[0].lines.some(l=>l.kind==='warning'));
  assert.match(licensePlan({...nj,otherLicensed:'unsure'}).sections[0].lines.find(l=>l.kind==='option'&&/Find out/.test(l.text)).text,/at least 1%/);
});

test('someone else is the representative, or the owner is not sure',()=>{
  assert.ok(texts(licensePlan({...nj,holder:'other',stay:'yes'})).some(t=>/^Someone else is the representative today/.test(t)));
  assert.ok(licensePlan({...nj,holder:'other',stay:'yes'}).sections[0].lines.some(l=>l.kind==='warning'),'they may leave: warn');
  const u=licensePlan({...nj,holder:'unsure'});assert.ok(texts(u).some(t=>/license paperwork names the bona fide representative/.test(t)));
  assert.ok(!u.sections[0].lines.some(l=>l.kind==='option'||l.kind==='warning'));
});

test('New York: only the areas chosen, each with its source',()=>{
  const p=licensePlan({state:'ny',nyAreas:['nyc','lower-hudson','buffalo','elsewhere']}),ny=p.sections[0];
  assert.equal(ny.title,'Your New York licenses');
  assert.equal(ny.lines.find(l=>l.sources.includes('ny-ag-hic')).text,'Home-improvement contractors must be licensed in New York City and Westchester, Putnam or Rockland County.');
  assert.ok(ny.lines.some(l=>l.sources.includes('ny-dos-hic')));assert.ok(ny.lines.some(l=>/ask each one whether it licenses/.test(l.text)));
  assert.ok(!licensePlan({state:'ny',nyAreas:['elsewhere']}).sections[0].lines.some(l=>l.sources.length),'no local rule cited for places we have no source for');
  assert.deepEqual(licensePlan({...nj,state:'both',nyAreas:['buffalo']}).sections.map(s=>s.id),['nj','ny']);
});

test('every source exists in the guide, numbered in order of use; the text version carries them; no -- or invented figures',()=>{
  const p=licensePlan({...nj,state:'both',otherLicensed:'unsure',nyAreas:['nyc','buffalo']}),src=planSources(p);
  assert.deepEqual(src.map(s=>s.id),['nj-bfr-law','nj-bfr-def','nj-bfr-60','ny-ag-hic','ny-dos-hic']);
  for(const s of src)assert.ok(guideSources.some(g=>g.id===s.id&&g.url===s.url));
  const t=planText(p);assert.match(t,/^License plan from Kalling’s license check\n\nYour New Jersey license\n- Your company needs a bona fide representative: a licensed master HVACR contractor\. \[1\]/);
  assert.match(t,/\nSources\n1\. NJ Division of Consumer Affairs: HVACR rule proposal citing N\.J\.S\.A\. 45:16A-2: https:\/\/njconsumeraffairs/);
  assert.ok(!t.includes('--'));
  assert.deepEqual([...new Set(t.match(/\d+(?=%| days)/g))].sort(),['1','60'],'the only figures are the 1% and 60 days from the sources');
});
