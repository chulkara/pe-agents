import test from 'node:test';import assert from 'node:assert/strict';
import {sortReply,followUpDate,noReplyDue,followUpRule} from '../lib/replies.ts';
import {followUpLetter,followUpKind,followUpDue} from '../lib/followUps.ts';
import {transitionDecision,OPT_OUT} from '../lib/sourcing.ts';

const on='2026-12-16';
const kind=t=>sortReply(t,on).kind;

test('replies are sorted by their words, and the words it went by are quoted exactly',()=>{
  const cases=[
    ['Please take me off your list. I am not selling.','Remove me'],
    ["Don't write to me again.",'Remove me'],
    ["Don't call me before 5pm, but yes, I'm interested.",'Interested'],
    ['I sold the business to my nephew last spring.','Wrong person'],
    ['Interested, but not until next year. Write me again in 2028.','Not now'],
    ["Not interested right now, maybe in a few years.",'Not now'],
    ['No thanks, not for sale.','Not interested'],
    ["Yes please, call me. What does the check involve?",'Interested'],
    ['How much do you charge for this?','Question'],
    ['Got your letter.','Unclear'],
  ];
  for(const [t,k] of cases){const r=sortReply(t,on);assert.equal(r.kind,k,t);if(k!=='Unclear')assert.ok(t.replace(/\s+/g,' ').includes(r.evidence)&&r.evidence.length>0,'evidence is from the reply: '+r.evidence);}
  assert.deepEqual(sortReply('Stop writing to me. Call me next year instead?',on).also.includes('Not now'),true,'a stop request wins and the rest is shown');
  assert.equal(sortReply('',on).kind,'Unclear');
});

test('follow-up dates come from the owner\'s own words, computed in code',()=>{
  const d=t=>followUpDate(t,on);
  assert.deepEqual(d('next year'),{on:'2027-12-16',timing:'next year'});
  assert.equal(d('in 3 months').on,'2027-03-16');assert.equal(d('in 2 years').on,'2028-12-16');
  assert.equal(d('maybe in a few years').on,'2029-12-16');assert.equal(d('in a couple of years').on,'2028-12-16');
  assert.equal(d('write again in 2028').on,'2028-01-15');
  assert.equal(d('after the holidays').on,'2027-01-15');assert.equal(d('after tax season').on,'2027-05-01');
  assert.equal(d('after the summer').on,'2027-09-15');assert.equal(d('in the spring').on,'2027-03-15');
  assert.deepEqual(d('not now'),{on:'2027-06-16',timing:''},'six months when they give no time');
  assert.equal(sortReply('Not now, try me after the summer.',on).followUpOn,'2027-09-15');
});

test('no reply: a second letter after 45 days, a last one 6 months later, then stop',()=>{
  assert.equal(noReplyDue('2026-12-16T15:00:00Z',1),'2027-01-30');
  assert.equal(noReplyDue('2027-01-30T15:00:00Z',2),'2027-07-30');
  assert.equal(noReplyDue('2027-07-30T15:00:00Z',3),null);assert.equal(followUpRule.maxUnanswered,3);
  const mailed={status:'Mailed',mailedAt:'2026-12-16T15:00:00Z',letters:1,updatedAt:''};
  assert.equal(followUpDue(mailed,'2027-01-01').text,"Second letter due 2027-01-30 if they don't reply");
  assert.deepEqual([followUpDue(mailed,'2027-01-30').due,followUpKind(mailed)],[true,'second']);
  assert.equal(followUpKind({...mailed,letters:2}),'last');assert.equal(followUpKind({...mailed,letters:3}),null);
  assert.match(followUpDue({...mailed,letters:3},'2027-12-01').text,/No reply to 3 letters/);
});

test('follow-up letters: neutral, the opt-out word for word, no --, and a question needs a real answer',()=>{
  const r={licenseNo:'A',name:'Fictional Owner',address:'',city:'Edison',state:'NJ',zip:'08817',county:'Middlesex',firstLicensed:'1990-01-01',expires:'',status:''};
  const from={name:'Karan',firm:'Kalling',email:'karan@kalling.test'};
  for(const k of ['second','last','not now','interested','question']){
    const l=followUpLetter(k,r,from,{business:'Fictional Heating LLC'},{firstMailedAt:'2026-12-16T15:00:00Z',repliedOn:'2026-12-20'});
    assert.ok(l.startsWith('Dear Fictional Owner,'));assert.ok(l.includes(OPT_OUT));assert.doesNotMatch(l,/--|retire|\bold\b|\bage\b/i);
  }
  assert.match(followUpLetter('second',r,from,{},{firstMailedAt:'2026-12-16T15:00:00Z'}),/I wrote to you in December 2026/);
  assert.match(followUpLetter('question',r,from,{}),/\[Write your answer here\]/);
});

test('the decision rules: follow-ups get their own approval, three unanswered letters is the limit, replies are checked',()=>{
  const lic='19HC000001',letter='Dear Fictional Owner,\n\n'+OPT_OUT;
  let s={decisions:{},doNotContact:[]};const step=(n)=>{s=transitionDecision(s,lic,n,on);return s.decisions[lic];};
  step({status:'Letter approved',letter,approvedBy:'Karan'});assert.equal(step({status:'Mailed'}).letters,1);
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow-up drafted'},on),/Write the follow-up letter/,'a follow-up never reuses the mailed letter');
  step({status:'Follow-up drafted',letter:letter+'\nSecond.'});
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow-up approved',letter:'Thanks.\n[Write your answer here]\n'+OPT_OUT,approvedBy:'Karan'},on),/\[brackets\]/);
  step({status:'Follow-up approved',approvedBy:'Karan'});assert.equal(step({status:'Mailed'}).letters,2);
  step({status:'Follow-up drafted',letter:letter+'\nLast.'});step({status:'Follow-up approved',approvedBy:'Karan'});assert.equal(step({status:'Mailed'}).letters,3);
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow-up drafted',letter},on),/3 letters without a reply is the limit/);
  const reply={text:'Maybe next year.',channel:'Letter',receivedOn:on,kind:'Not now',evidence:'Maybe next year.',by:'rules'};
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow up later',reply},on),/follow-up date/);
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow up later',reply,followUpOn:'2026-01-01'},on),/today or later/);
  assert.throws(()=>transitionDecision(s,lic,{status:'Replied',reply:{...reply,evidence:'Words they never wrote.'}},on),/come from the reply/);
  assert.throws(()=>transitionDecision(s,lic,{status:'Replied',reply:{...reply,receivedOn:'2027-01-01'}},on),/today or earlier/);
  const later=step({status:'Follow up later',reply,followUpOn:'2027-12-16'});
  assert.deepEqual([later.reply.kind,later.followUpOn,later.letters],['Not now','2027-12-16',3]);
  step({status:'Follow-up drafted',letter:letter+'\nChecking in.'});assert.equal(s.decisions[lic].status,'Follow-up drafted','an owner who replied can be answered past the limit');
  step({status:'Do not contact'});assert.throws(()=>transitionDecision(s,lic,{status:'Follow-up drafted',letter},on),/asked not to be contacted/);
});
