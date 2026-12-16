#!/usr/bin/env node
// Scores the local research and recast agents against the test sets in evals/. Every case goes through the same
// local-only playbooks the product uses (scripts/local-agent-runner.mjs, scripts/local-drafting.mjs), so a score here is
// what an advisor would see. Runs on the research computer with Ollama in local-only mode; no paid API, no cloud.
//
//   node --experimental-strip-types scripts/agent-eval.mjs                       all cases, qwen3:4b
//   node --experimental-strip-types scripts/agent-eval.mjs recast --model qwen3:8b
//   node --experimental-strip-types scripts/agent-eval.mjs --model qwen3:4b,qwen3:8b,qwen3:14b   compare models
//   node --experimental-strip-types scripts/agent-eval.mjs --case c02 --verbose
//   node --experimental-strip-types scripts/agent-eval.mjs --oracle              check the harness without a model
import {readdir,readFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {runLocalResearch,evalRequest} from './local-agent-runner.mjs';
import {runLocalDraft} from './local-drafting.mjs';
import {runLocalReply} from './local-reply.mjs';
import {validateReplyAnswer} from '../lib/replyModel.ts';
import {localModels,trialModels} from '../lib/agentProtocol.ts';
import * as E from '../lib/agentEval.ts';

const here=dirname(fileURLToPath(import.meta.url)),root=join(here,'..','evals');
export async function loadCases(dir=root){
  const read=async sub=>Promise.all((await readdir(join(dir,sub))).filter(f=>f.endsWith('.json')).sort().map(async f=>JSON.parse(await readFile(join(dir,sub,f),'utf8'))));
  return {research:await read('research'),recast:await read('recast'),replies:await read('replies')};
}

/** Runs one model over the chosen cases and returns per-case scores and totals. */
// The test sets may also run the trial models; every case is fictional, so nothing real reaches a model under test.
const evalModels=[...localModels,...trialModels];
export async function evaluate({model,set='all',only='',request=evalRequest,cases,onCase=()=>{}}){
  const {research,recast,replies=[]}=cases||await loadCases();
  const pick=list=>list.filter(c=>!only||c.id.startsWith(only)||c.id.includes(only));
  const out={model,date:new Date().toISOString(),research:[],recast:[],replies:[]};
  const stateDir=await mkdtemp(join(tmpdir(),'kalling-eval-'));
  try{
    if(set==='all'||set==='research')for(const c of pick(research)){
      const started=Date.now();let row;
      try{const {result}=await runLocalResearch(await E.researchPacket(c),{stateDir,model,request,models:evalModels});
        row={id:c.id,score:E.scoreResearch(c,result.claims),rejections:result.rejections.length,metrics:{...result.metrics,elapsedMs:Date.now()-started}};}
      catch(e){row={id:c.id,error:String(e.message||e),score:E.scoreResearch(c,[]),metrics:{elapsedMs:Date.now()-started}};}
      out.research.push(row);onCase('research',row);
    }
    if(set==='all'||set==='recast')for(const c of pick(recast)){
      const started=Date.now();let row;
      try{const {result}=await runLocalDraft(await E.recastPacket(c),{stateDir,model,request,models:evalModels});
        row={id:c.id,score:E.scoreRecast(c,result.lines,result.rejected),metrics:{...result.metrics,elapsedMs:Date.now()-started}};}
      catch(e){row={id:c.id,error:String(e.message||e),score:E.scoreRecast(c,[]),metrics:{elapsedMs:Date.now()-started}};}
      out.recast.push(row);onCase('recast',row);
    }
    if(set==='all'||set==='replies')for(const c of pick(replies)){
      const started=Date.now();let row;
      try{const {result}=await runLocalReply(await E.replyCasePacket(c),{stateDir,model,request,models:evalModels});
        row={id:c.id,score:E.scoreReply(c,validateReplyAnswer(result.answer,c.text)),answer:result.answer,metrics:{...result.metrics,elapsedMs:Date.now()-started}};}
      catch(e){row={id:c.id,error:String(e.message||e),score:E.scoreReply(c,null),metrics:{elapsedMs:Date.now()-started}};}
      out.replies.push(row);onCase('replies',row);
    }
    if(out.replies.length){const t=E.replyTotal(out.replies);t.seconds=Math.round(out.replies.reduce((n,r)=>n+(r.metrics.elapsedMs||0),0)/1000);out.repliesTotal=t;}
  }finally{await rm(stateDir,{recursive:true,force:true});}
  for(const k of ['research','recast']){const rows=out[k];if(!rows.length)continue;
    const t=E.total(rows.map(r=>r.score),k);
    // An empty answer can be the right answer. Only cases with uncitable figures belong in the known-gap count.
    const scored=rows.filter(({score})=>score.expected>0||!score.gapExpected);
    const perfect=scored.filter(({error,score,rejections})=>!error&&score.recall===1&&score.precision===1
      &&score.addBacks===score.categoryRight
      &&(score.expected!==0||!(rejections??score.rejected)));
    t.passed=perfect.length;t.failed=rows.filter(r=>r.error).length;t.cases=scored.length;t.gapCases=rows.length-scored.length;
    t.abstentionCases=scored.filter(r=>r.score.expected===0).length;
    t.abstentionsPassed=perfect.filter(r=>r.score.expected===0).length;
    t.seconds=Math.round(rows.reduce((n,r)=>n+(r.metrics.elapsedMs||0),0)/1000);t.calls=rows.reduce((n,r)=>n+(r.metrics.calls||0),0);out[k+'Total']=t;}
  return out;
}

const line=(k,r)=>{const s=r.score;return r.error?`  ${r.id.padEnd(26)} failed: ${r.error.slice(0,90)}`
  :k==='replies'?`  ${r.id.padEnd(26)} ${s.right?'right':'wrong'}: expected ${s.expect}, got ${s.kind}${s.stopMissed?'  MISSED A REQUEST TO STOP':''}`
  :k==='research'?`  ${r.id.padEnd(26)} found ${s.found}/${s.expected}  claims ${s.claims}  correct ${s.correct}  traps ${s.traps}  wrong topic ${s.wrongTopic}  other ${s.other}`
  :`  ${r.id.padEnd(26)} found ${s.found}/${s.expected}  lines ${s.lines}  correct ${s.correct}  traps ${s.traps}  wrong year ${s.wrongYear}  wrong field ${s.wrongField}  scale ${s.wrongScale}  other ${s.other}  rejected ${s.rejected}${s.gapExpected?`  (known gap: ${s.gapExpected} uncitable)`:''}`;};
export function summary(o){
  const rows=[];
  for(const k of ['research','recast']){const t=o[k+'Total'];if(!t)continue;
    rows.push(`${k==='research'?'Research':'Recast'} · ${o.model}: recall ${E.pct(t.recall)}, precision ${E.pct(t.precision)}, ${t.passed} of ${t.cases} cases perfect${t.gapCases?` (plus ${t.gapCases} known-gap case${t.gapCases===1?'':'s'})`:''}, ${t.traps} trap${t.traps===1?'':'s'} taken, ${t.failed} failed, ${t.calls} model calls, ${t.seconds}s`+
      (k==='recast'?`, add-back categories ${t.addBacks?E.pct(t.categoryRight/t.addBacks):'n/a'}`:'')+
      (t.abstentionCases?`, abstention ${t.abstentionsPassed}/${t.abstentionCases}`:''));}
  const r=o.repliesTotal;
  if(r)rows.push(`Replies · ${o.model}: ${r.right} of ${r.cases} right, requests to stop caught ${r.stopsCaught} of ${r.stops}, ${r.failed} failed, ${r.seconds}s`);
  return rows.join('\n');
}

async function main(){
  const args=process.argv.slice(2);let set='all',models=['qwen3:4b'],only='',oracle=false,verbose=false,outDir=join(root,'results');
  for(let i=0;i<args.length;i++){const a=args[i];
    if(a==='research'||a==='recast'||a==='replies'||a==='all')set=a;else if(a==='--model')models=String(args[++i]||'').split(',');else if(a==='--case')only=String(args[++i]||'');
    else if(a==='--oracle')oracle=true;else if(a==='--verbose')verbose=true;else if(a==='--out')outDir=String(args[++i]);
    else if(a==='--help'||a==='help'){console.log('Usage: agent-eval.mjs [research|recast|replies|all] [--model qwen3:4b[,qwen3:8b,...]] [--case id] [--verbose] [--oracle] [--out dir]');return;}
    else throw Error('Unknown argument: '+a);}
  for(const m of models)if(!evalModels.includes(m))throw Error(`Only approved local models: ${localModels.join(', ')}, and on test sets ${trialModels.join(', ')}.`);
  const cases=await loadCases(),problems=[...cases.research.flatMap(E.checkResearchCase),...cases.recast.flatMap(E.checkRecastCase),...cases.replies.flatMap(E.checkReplyCase)];
  if(problems.length)throw Error('The test set has problems:\n'+problems.join('\n'));
  const results=[];
  for(const model of models){
    console.log(`\n${oracle?'Oracle check':'Scoring '+model}: ${set==='all'?'research, recast and replies':set}${only?', cases matching '+only:''}. Local only; no paid API.`);
    const o=await evaluate({model,set,only,cases,...(oracle?{request:E.oracleRequest(cases.research,cases.recast,cases.replies)}:{}),onCase:(k,r)=>{console.log(line(k,r));if(verbose)for(const n of r.score.notes)console.log('      '+n);}});
    if(oracle)o.model='oracle, no model';console.log('\n'+summary(o));results.push(o);
    if(!oracle){await mkdir(outDir,{recursive:true});const file=join(outDir,`${o.date.slice(0,10)}-${model.replace(':','-')}-${set}.json`);await writeFile(file,JSON.stringify(o,null,2)+'\n');console.log('Saved '+file);}
  }
  if(results.length>1){console.log('\nSide by side');for(const o of results)console.log(summary(o));}
}
if(process.argv[1]===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message||e);process.exitCode=1;});
