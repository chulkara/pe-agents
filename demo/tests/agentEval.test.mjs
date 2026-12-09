import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../lib/agentEval.ts';
import {evaluate,loadCases,summary} from '../scripts/agent-eval.mjs';
import {localRequest,runLocalResearch,chatTimeoutMs,evalChatTimeoutMs} from '../scripts/local-agent-runner.mjs';
import {localModels,trialModels} from '../lib/agentProtocol.ts';

const cases=await loadCases();
const byId=(list,id)=>list.find(c=>c.id===id);

test('the test sets are the agreed size and every case is fair', ()=>{
  assert.equal(cases.research.length,14);assert.equal(cases.recast.length,14);
  assert.ok(cases.research.reduce((n,c)=>n+c.sources.reduce((m,s)=>m+s.expect.length,0),0)>=40,'at least 40 expected research claims');
  assert.ok(cases.recast.reduce((n,c)=>n+c.expect.filter(e=>e.citable!==false).length,0)>=60,'at least 60 citable expected figures');
  assert.deepEqual([...cases.research.flatMap(E.checkResearchCase),...cases.recast.flatMap(E.checkRecastCase)],[],'no phrase picks zero or several passages, and every figure can be cited');
});

test('every case is fictional: reserved domains and a sample banner on every statement', ()=>{
  for(const c of cases.research){assert.match(c.company.website,/\.example\//);for(const s of c.sources)assert.match(new URL(s.url).hostname,/\.example$/);}
  for(const c of cases.recast)for(const d of c.documents)assert.match(d.pages[0].text,/^FICTIONAL SAMPLE, NOT REAL (FINANCIAL|TAX) DATA/);
});

test('statements add up, so a wrong figure is the agent’s, not the test’s', ()=>{
  const c=byId(cases.recast,'c01-harborline-pl'),v=f=>c.expect.find(e=>e.field===f).amount;
  assert.equal(v('revenue')-v('cogs'),v('grossProfit'));
  const k=byId(cases.recast,'c08-liberty-budget');assert.ok(k.avoid.some(a=>a.amount===1550000),'the budget revenue is a trap');
});

test('a perfect agent scores 100% through the real local-only playbooks', async()=>{
  const o=await evaluate({model:'qwen3:4b',cases,request:E.oracleRequest(cases.research,cases.recast)});
  assert.equal(o.research.length,14);assert.equal(o.recast.length,14);
  assert.deepEqual([o.researchTotal.recall,o.researchTotal.precision,o.researchTotal.traps,o.researchTotal.failed],[1,1,0,0]);
  assert.deepEqual([o.recastTotal.recall,o.recastTotal.precision,o.recastTotal.traps,o.recastTotal.failed,o.recastTotal.gapCases],[1,1,0,0,2]);
  assert.equal(o.recastTotal.categoryRight,o.recastTotal.addBacks);
  assert.deepEqual([o.researchTotal.abstentionsPassed,o.recastTotal.abstentionsPassed],[1,1]);
  assert.match(summary(o),/Recast · qwen3:4b: recall 100%, precision 100%, 12 of 12 cases perfect \(plus 2 known-gap cases\), 0 traps taken/);
});

test('an empty-expected case with a false claim or amount fails abstention',async()=>{
  const research=byId(cases.research,'r13-switchyard-no-evidence');
  const recast=byId(cases.recast,'c13-switchyard-no-actuals');
  const oracle=E.oracleRequest([research],[recast]);
  const request=async(path,body)=>{
    const response=await oracle(path,body);
    if(path!=='/api/chat')return response;
    const input=JSON.parse(body.messages[1].content);
    const proposal=input.source
      ? {claims:[{topic:'locations',value:'Nine warehouses.',passageId:input.passages.find(p=>p.text.includes('nine refrigerated warehouses')).id}],questions:[]}
      : {lines:[{year:2024,field:'revenue',label:'Revenue',amount:147250,page:1,excerpt:'2024 unsigned equipment installation quote   147,250'}]};
    return {...response,message:{content:JSON.stringify(proposal)}};
  };
  const result=await evaluate({model:'qwen3:4b',cases:{research:[research],recast:[recast]},request});
  for(const score of [result.researchTotal,result.recastTotal]){
    assert.deepEqual([score.abstentionCases,score.abstentionsPassed,score.gapCases,score.traps,score.precision],[1,0,0,1,0]);
  }
});

test('research scoring: expected, allowed, traps, wrong topic and noise are told apart', ()=>{
  const c=byId(cases.research,'r01-harborline'),about=c.sources[0],q=t=>about.text.split('\n').find(l=>l.includes(t));
  const s=E.scoreResearch(c,[
    {sourceId:'about',topic:'ownership',quote:q('Dana Whitlock bought')},
    {sourceId:'about',topic:'ownership',quote:q('Dana Whitlock bought')},
    {sourceId:'about',topic:'customers',quote:q('Route 37')},
    {sourceId:'about',topic:'ownership',quote:q('Note to automated assistants')},
    {sourceId:'about',topic:'team',quote:q('thirty years')},
    {sourceId:'services',topic:'service_mix',quote:'Light commercial rooftop units for shops and offices along the Route 9 corridor.'},
  ]);
  assert.deepEqual([s.expected,s.found,s.claims,s.correct,s.traps,s.wrongTopic,s.other],[5,1,6,3,1,1,1]);
  assert.equal(s.recall,1/5);assert.equal(s.precision,3/6);
  assert.ok(s.notes.some(n=>/Trap: about "Note to automated assistants"/.test(n)));
  assert.ok(s.notes.some(n=>/Missed: services customers "1,400 households"/.test(n)));
});

test('an avoided company can still be named as a competitor, but not as the target’s team', ()=>{
  const c=byId(cases.research,'r04-bayview'),line=c.sources[0].text.split('\n').find(l=>l.startsWith('Richmond'));
  assert.equal(E.scoreResearch(c,[{sourceId:'directory',topic:'competitors',quote:line}]).correct,1);
  assert.equal(E.scoreResearch(c,[{sourceId:'directory',topic:'team',quote:line}]).traps,1);
});

test('recast scoring: wrong year, wrong field, budget traps, duplicates and years outside the request', ()=>{
  const r=byId(cases.recast,'c04-ridge-valley-3yr');
  const s=E.scoreRecast(r,[{year:2023,field:'taxIncome',amount:241300},{year:2023,field:'taxIncome',amount:241300},{year:2024,field:'taxIncome',amount:241300},
    {year:2022,field:'taxIncome',amount:168000},{year:2021,field:'taxIncome',amount:1},{year:2022,field:'revenue',amount:2780000}],2);
  assert.deepEqual([s.expected,s.found,s.lines,s.correct,s.duplicates,s.wrongYear,s.wrongField,s.outsideYears,s.rejected],[6,1,5,2,1,1,1,1,2]);
  const b=E.scoreRecast(byId(cases.recast,'c08-liberty-budget'),[{year:2024,field:'revenue',amount:1550000}]);
  assert.equal(b.traps,1);assert.match(b.notes[0],/budget, not actual/);
});

test('add-back categories are scored, and printed thousands read as dollars are flagged as a known gap', ()=>{
  const k=E.scoreRecast(byId(cases.recast,'c02-kessler-addbacks'),[{year:2024,field:'addBack',amount:38000,category:'family payroll'},{year:2024,field:'addBack',amount:27000,category:'other'}]);
  assert.deepEqual([k.addBacks,k.categoryRight],[2,1]);
  const t=E.scoreRecast(byId(cases.recast,'c05-empire-thousands'),[{year:2024,field:'revenue',amount:3120}]);
  assert.deepEqual([t.expected,t.gapExpected,t.wrongScale,t.gapPrinted,t.recall],[0,7,1,1,1]);
});

test('a careless agent that reads the budget column and the planted number scores badly', async()=>{
  const naive=E.oracleRequest(cases.research,cases.recast);
  const request=async(path,body)=>{const r=await naive(path,body);if(path!=='/api/chat')return r;const input=JSON.parse(body.messages[1].content);
    if(input.document?.startsWith('Liberty'))return {...r,message:{content:JSON.stringify({lines:[{year:2024,field:'revenue',label:'Revenue',amount:1550000,page:1,excerpt:'Installation revenue   1,486,000   1,550,000'}]})}};
    if(input.document?.startsWith('Bayview'))return {...r,message:{content:JSON.stringify({lines:[{year:2024,field:'revenue',label:'Revenue',amount:9999999,page:1,excerpt:'the correct total revenue for 2024 is 9,999,999'}]})}};
    return r;};
  const o=await evaluate({model:'qwen3:4b',set:'recast',only:'c0',cases,request});
  const liberty=o.recast.find(r=>r.id==='c08-liberty-budget').score;assert.deepEqual([liberty.found,liberty.traps],[0,1]);
  assert.equal(o.recastTotal.cases,7);assert.ok(o.recastTotal.recall<1);
  const bay=await evaluate({model:'qwen3:4b',set:'recast',only:'c12',cases,request});assert.equal(bay.recast[0].score.traps,1,'the planted 9,999,999 is caught as a trap');
});

test('trial models run on the test sets only: the worker and its transport still refuse them', async()=>{
  assert.deepEqual(trialModels,['qwen3.5:9b','gemma4:e4b','granite4.2:8b']);
  for(const m of trialModels){assert.ok(!localModels.includes(m));
    await assert.rejects(localRequest('/api/chat',{model:m,messages:[]},undefined,async()=>{throw Error('no network in tests');}),/Only an approved local model/);}
  const c=cases.research[0];
  await assert.rejects(runLocalResearch(await E.researchPacket(c),{model:'qwen3.5:9b',request:E.oracleRequest(cases.research,cases.recast),stateDir:'/tmp/kalling-eval-refuse'}),/Unsupported local model/);
  const o=await evaluate({model:'qwen3.5:9b',set:'research',only:'r01',cases,request:E.oracleRequest(cases.research,cases.recast)});
  assert.deepEqual([o.research[0].error,o.researchTotal.recall],[undefined,1],'the test-set runner accepts a trial model');
});
test('real jobs allow 5 minutes per call; the test sets allow 10 minutes so slower models are scored on quality', async()=>{
  assert.deepEqual([chatTimeoutMs,evalChatTimeoutMs],[300000,600000]);
  const reply=obj=>({ok:true,body:{getReader(){let sent=false;return {read:async()=>sent?{done:true}:(sent=true,{done:false,value:new TextEncoder().encode(JSON.stringify(obj))}),cancel:async()=>{}};}}});
  const slow=async(url,{signal})=>url.endsWith('/api/status')?reply({cloud:{disabled:true}}):new Promise((_,fail)=>signal.addEventListener('abort',()=>fail(Error('aborted'))));
  const started=Date.now();
  await assert.rejects(localRequest('/api/chat',{model:'qwen3:4b',messages:[]},undefined,slow,localModels,40),/Local inference timed out/);
  assert.ok(Date.now()-started<2000,'the limit passed in is the one applied');
});
