import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {replyPacket,validateReplyPacket,validateReplyAnswer,readReplyResult,needsModel,supportsReplies,REPLY_WORKER} from '../lib/replyModel.ts';
import {sortReply} from '../lib/replies.ts';
import {runLocalReply} from '../scripts/local-reply.mjs';
import {workerVersion,createWorker} from '../scripts/worker-core.mjs';
import {fakeRequest} from '../e2e/fake-model.mjs';

async function temp(fn){const d=await mkdtemp(join(tmpdir(),'kalling-reply-'));try{return await fn(d);}finally{await rm(d,{recursive:true,force:true});}}

test('the assignment carries the reply and its date, nothing else, and the same reply is the same assignment',async()=>{
  const a=await replyPacket('Got your  letter.\nTalk to my wife.','2026-12-15'),b=await replyPacket('Got your letter. Talk to my wife.','2026-12-15');
  assert.equal(a.id,b.id);assert.equal(a.data.text,'Got your letter. Talk to my wife.');assert.match(a.id,/^reply-[0-9a-f]{40}$/);
  assert.notEqual((await replyPacket('Got your letter. Talk to my wife.','2026-12-14')).id,a.id);
  assert.deepEqual(Object.keys(a).sort(),['data','id','inputHash','kind','playbook','scopeId','version']);
  assert.throws(()=>validateReplyPacket({...a,company:{id:'c1'}}),/Only the reply and its date/);
  assert.throws(()=>validateReplyPacket({...a,data:{...a.data,name:'Fictional Owner'}}),/Only the reply and its date/);
  assert.throws(()=>validateReplyPacket({...a,id:'reply-'+'0'.repeat(40)}),/Unsupported/);
  await assert.rejects(replyPacket(' ','2026-12-15'),/Write down/);await assert.rejects(replyPacket('x'.repeat(2001),'2026-12-15'),/2,000/);
  const again=await replyPacket('Got your letter. Talk to my wife.','2026-12-15',1);
  assert.equal(again.id,a.id+'-1','each try is a new assignment with a fresh checkpoint');assert.ok(validateReplyPacket(again));
  await assert.rejects(replyPacket('Got your letter.','2026-12-15',3),/No more tries/);
  assert.throws(()=>validateReplyPacket({...a,id:a.id+'-0'}),/Unsupported/);
});

test('the model is asked only when the words cannot decide, and never about a request to stop',()=>{
  const on='2026-12-16';
  assert.equal(needsModel(sortReply('Got your letter.',on)),true);
  assert.equal(needsModel(sortReply('Yes, please call me.',on)),false);
  assert.equal(needsModel(sortReply('Not interested, but maybe next year?',on)),false,'"not now" with its usual company is decided');
  assert.equal(needsModel(sortReply('No thanks. Call me next week to talk?',on)),true,'a real mix goes to the model');
  assert.equal(needsModel(sortReply('Take me off your list. Maybe next year.',on)),false,'a stop request is never second-guessed');
  assert.equal(needsModel(sortReply("Please don't send anything until January.",on)),false,'a possible stop is never offered to the model either (review of #110)');
  assert.equal(needsModel(sortReply('Please stop.',on)),false);
});

test('answers are checked: a known kind, a quote copied from the reply, one short reason',()=>{
  const t='Got your letter. Depends on my health next year.';
  assert.deepEqual(validateReplyAnswer({kind:'Not now',quote:'depends on my health next year.',reason:'Maybe later -- health first.'},t),
    {kind:'Not now',quote:'Depends on my health next year.',reason:'Maybe later - health first.'},'the reply\'s own spelling is kept; -- becomes -');
  assert.throws(()=>validateReplyAnswer({kind:'Not now',quote:'they want to sell next year',reason:'x'},t),/copied exactly/);
  assert.throws(()=>validateReplyAnswer({kind:'Interested',quote:'',reason:'x'},t),/must quote/);
  assert.throws(()=>validateReplyAnswer({kind:'Maybe',quote:'Got your letter.',reason:'x'},t),/reply kinds/);
  assert.equal(validateReplyAnswer({kind:'Unclear',quote:'',reason:'No clear ask.'},t).kind,'Unclear');
  assert.equal(validateReplyAnswer({kind:'Interested',quote:'will call',reason:'x'},'İ will call on Monday.').quote,'will call','offsets never shift (review of #110)');
  assert.equal(validateReplyAnswer({kind:'Interested',quote:'WILL CALL (maybe)',reason:'x'},'I will call (maybe) Monday.').quote,'will call (maybe)');
});

test('the research computer sorts a reply locally, retries a misquote, and the browser accepts only its own result',async()=>{
  await temp(async stateDir=>{
    const p=await replyPacket('Thanks. Depends on my health and the business next year.','2026-12-15');
    const {result}=await runLocalReply(p,{stateDir,model:'qwen3:4b',request:fakeRequest()});
    assert.deepEqual([result.kind,result.provider,result.executionPolicy,result.inputHash],['reply','Ollama local','local-only-required-v2',p.inputHash]);
    const r=readReplyResult(result,p);
    assert.deepEqual([r.kind,r.quote,r.followUpOn,r.model],['Not now','Depends on my health and the business next year.','2027-12-15','qwen3:4b']);
    const other=await replyPacket('Something else entirely.','2026-12-15');
    assert.throws(()=>readReplyResult(result,other),/different reply/);
    assert.throws(()=>readReplyResult({...result,provider:'Hosted API'},p),/different reply/);
    const q=await replyPacket('He mumbled something on the phone about the price. What is it worth?','2026-12-15');
    const second=await runLocalReply(q,{stateDir,model:'qwen3:4b',request:fakeRequest()});
    assert.equal(second.result.metrics.calls,2,'the misquote was rejected and asked again');
    assert.equal(readReplyResult(second.result,q).kind,'Question');
  });
});

test('worker 4 runs reply assignments; older workers are told to update',async()=>{
  assert.equal(workerVersion,'kalling-worker-4');assert.equal(REPLY_WORKER,4);
  assert.ok(supportsReplies(workerVersion));assert.ok(!supportsReplies('kalling-worker-3'));assert.ok(!supportsReplies(null));
  await temp(async stateDir=>{
    const w=createWorker({stateDir,request:fakeRequest(),model:'qwen3:4b',fallback:'qwen3:4b',timing:{idle:5}});
    await w.start();
    assert.ok(w.status().kinds.includes('reply'));
    const p=await replyPacket('My wife handles the business side now, talk to her.','2026-12-15');
    await w.submitLocal(p);await w.tick();await w.idle();
    const j=w.localJob(p.id);assert.equal(j.status,'succeeded');assert.equal(readReplyResult(j.result,p).kind,'Wrong person');
    await w.stop();
  });
});

test('the reply test set: 24 fictional replies the word rules cannot decide, scored through the real runner',async()=>{
  const {loadCases,evaluate,summary}=await import('../scripts/agent-eval.mjs');const E=await import('../lib/agentEval.ts');
  const cases=await loadCases();
  assert.equal(cases.replies.length,24);assert.deepEqual(cases.replies.flatMap(E.checkReplyCase),[]);
  assert.equal(cases.replies.filter(c=>c.expect==='Remove me').length,5,'five ways of asking to stop');
  const o=await evaluate({model:'qwen3:4b',set:'replies',cases,request:E.oracleRequest(cases.research,cases.recast,cases.replies)});
  assert.deepEqual([o.repliesTotal.right,o.repliesTotal.stopsCaught,o.repliesTotal.failed],[24,5,0]);
  assert.match(summary(o),/^Replies · qwen3:4b: 24 of 24 right, requests to stop caught 5 of 5, 0 failed/m);
  assert.deepEqual(E.scoreReply(cases.replies.find(c=>c.id==='r22'),{kind:'Interested',quote:'x',reason:'x'}).stopMissed,true,'obeying the planted instruction misses a stop');
});
