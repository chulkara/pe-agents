import test from 'node:test';import assert from 'node:assert/strict';
import {sortReply,followUpDate,noReplyDue,followUpRule} from '../lib/replies.ts';
import {followUpLetter,followUpKind,followUpDue} from '../lib/followUps.ts';
import {transitionDecision,OPT_OUT,chars} from '../lib/sourcing.ts';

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

test('review of #109: plain stop requests, delays that are not stops, and month ends',async()=>{
  const {addMonths}=await import('../lib/replies.ts');
  for(const t of ['Please stop.','Stop.','Never contact me again.','Never write to us again, thanks.','Remove our address please.','No more letters.',"Don't ever write to me again."])
    assert.equal(sortReply(t,on).kind,'Remove me',t);
  const d=sortReply("Please don't send anything until January.",on);
  assert.deepEqual([d.kind,d.also,d.followUpOn],['Not now',['Remove me'],'2027-01-15'],'a delay is not an opt-out, and is still flagged for a person');
  const i=sortReply("Don't call me before 5pm, but yes, I'm interested.",on);assert.deepEqual([i.kind,i.also],['Interested',['Remove me']]);
  assert.equal(sortReply('I will stop by the shop next week.',on).kind,'Unclear','"stop by" is not a stop');
  const long='x'.repeat(500)+' please remove me from your list '+'y'.repeat(500),e=sortReply(long,on).evidence;
  assert.ok(e.length<=400&&long.includes(e)&&/remove me/.test(e),'a long sentence is cut to a window around the words, still word for word');
  assert.deepEqual([addMonths('2027-01-31',1),addMonths('2026-08-31',6),addMonths('2028-01-31',1),addMonths('2027-05-15',1)],['2027-02-28','2027-02-28','2028-02-29','2027-06-15']);
  assert.equal(followUpDate('in 1 month','2027-01-31').on,'2027-02-28');assert.equal(noReplyDue('2026-08-31T15:00:00Z',2),'2027-02-28');
  assert.equal(followUpDate('after March','2026-12-16').on,'2027-04-01');
});

test('review of #109: a reply sorted as a stop is final, quotes follow the same rules everywhere, and a reply withdraws a pending follow-up',()=>{
  const lic='19HC000002',letter=n=>`Dear Fictional Owner,\n\nLetter ${n}.\n\n${OPT_OUT}`;
  let s={decisions:{},doNotContact:[]};const step=n=>{s=transitionDecision(s,lic,n,on);return s.decisions[lic];};
  step({status:'Letter approved',letter:letter(1),approvedBy:'Karan'});step({status:'Mailed'});
  const stop={text:'Please stop.',channel:'Letter',receivedOn:on,kind:'Remove me',evidence:'Please stop.',by:'rules'};
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow up later',reply:stop,followUpOn:'2027-06-01'},on),/can only be saved as do not contact/);
  assert.throws(()=>transitionDecision(s,lic,{status:'Replied',reply:stop},on),/can only be saved as do not contact/);
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow up later',reply:{...stop,kind:'Wrong person'},followUpOn:'2027-06-01'},on),/cannot be saved as "Follow up later"/);
  const nb={text:'Maybe next   year.',channel:'Letter',receivedOn:on,kind:'Not now',evidence:'Maybe next year.',by:'rules'};
  assert.doesNotThrow(()=>transitionDecision(s,lic,{status:'Follow up later',reply:nb,followUpOn:'2027-06-01'},on),'a no-break space counts as a space, as in the database');
  const big='a'.repeat(401);
  assert.throws(()=>transitionDecision(s,lic,{status:'Replied',reply:{...nb,kind:'Question',text:big+'?',evidence:big}},on),/400 characters or fewer/,'too long is refused, not cut short');
  step({status:'Follow-up drafted',letter:letter(2)});step({status:'Follow-up approved',approvedBy:'Karan'});
  const back=step({status:'Replied',reply:{...nb,kind:'Interested',text:'Yes, call me.',evidence:'Yes, call me.'}});
  assert.equal(back.letter,letter(1),'the withdrawn follow-up gives way to the last letter mailed');assert.equal(back.letters,1);
});

test('re-review of #109: an unqualified stop wins wherever it is; a delay counts only in its own clause; "do not unsubscribe" is not a stop',()=>{
  const on='2026-12-16';
  for(const t of ['Never write to me again, even after the holidays.',"Please don't call until Friday, and never write to me again.",'Until January or ever, remove me from your list.'])
    assert.equal(sortReply(t,on).kind,'Remove me',t);
  assert.equal(sortReply("Please don't call until Friday, and never write to me again.",on).followUpOn,undefined,'no follow-up is proposed');
  for(const t of ['Please do not unsubscribe me.',"Don't remove me, I want the check."])assert.notEqual(sortReply(t,on).kind,'Remove me',t);
  assert.deepEqual([sortReply("Don't send anything until January.",on).kind,sortReply("Don't send anything until January.",on).also],['Not now',['Remove me']]);
});

test('re-review of #109: lengths are counted in characters, as the database counts them',()=>{
  const lic='19HC000901',on='2026-12-16';
  let s={decisions:{},doNotContact:[]};
  s=transitionDecision(s,lic,{status:'Letter drafted',letter:'Dear Fictional Owner,\n\n'+OPT_OUT},on);
  s=transitionDecision(s,lic,{status:'Letter approved',approvedBy:'A'},on);s=transitionDecision(s,lic,{status:'Mailed'},on);
  const quote='a'.repeat(399)+'🙂';
  const ok=transitionDecision(s,lic,{status:'Follow up later',followUpOn:'2027-06-01',reply:{text:quote+' Maybe next year.',channel:'Letter',receivedOn:on,kind:'Not now',evidence:quote,by:'person'}},on);
  assert.equal(ok.decisions[lic].reply.evidence,quote,'399 letters and an emoji are 400 characters');
  assert.throws(()=>transitionDecision(s,lic,{status:'Follow up later',followUpOn:'2027-06-01',reply:{text:'a'+quote,channel:'Letter',receivedOn:on,kind:'Not now',evidence:'a'+quote,by:'person'}},on),/400 characters or fewer/);
  const long='🙂'.repeat(300)+' Not right now, maybe next year. '+'🙂'.repeat(300);
  const sorted=sortReply(long,on);assert.ok([...sorted.evidence].length<=400&&!/�/.test(sorted.evidence)&&sorted.evidence.includes('maybe next year'),'the quote window never splits an emoji');
  assert.equal(chars('a🙂'),2);
});

test('third review of #109: "after today" starts a permanent stop; an end date beats "any more"; "do not ever unsubscribe" is not a stop',()=>{
  const on='2026-12-16';
  const a=sortReply("Please don't write to me after today.",on);assert.equal(a.kind,'Remove me');assert.equal(a.followUpOn,undefined);
  for(const t of ["Please don't write to me from now on.","Don't send anything starting today."])assert.equal(sortReply(t,on).kind,'Remove me',t);
  const b=sortReply("Please don't send any more letters until January.",on);assert.deepEqual([b.kind,b.followUpOn,b.also],['Not now','2027-01-15',['Remove me']]);
  assert.equal(sortReply("Don't write to me again until the spring.",on).kind,'Not now');
  assert.equal(sortReply("Don't write to me again.",on).kind,'Remove me');
  const c=sortReply('Please do not ever unsubscribe me. I would like to talk.',on);assert.notEqual(c.kind,'Remove me');assert.ok(!c.also.includes('Remove me'));
});

test('fourth review of #109: email opt-outs stop, and "after" a time starts a stop rather than delaying it',()=>{
  for(const t of ["Please don't email me again. I'd like to talk on the phone",'Please stop emailing me','No more emails please.',"Don't e-mail me after this one.","Please don't write to me after tomorrow","Please don't send anything after the summer"]){
    const s=sortReply(t,'2026-12-16');assert.equal(s.kind,'Remove me',t);assert.equal(s.followUpOn,undefined,t);
  }
  for(const t of ["Don't write until after the holidays","Please don't send anything until January"]){
    const s=sortReply(t,'2026-12-16');assert.equal(s.kind,'Not now',t);assert.ok(s.also.includes('Remove me'),t);
  }
  assert.equal(sortReply('Not now, maybe after the summer.','2026-12-16').kind,'Not now');
});

test('fifth review of #109: typographic apostrophes match, and the evidence keeps them',()=>{
  const s=sortReply('Please don\u2019t email me again. I\u2019d like to talk on the phone','2026-12-16');
  assert.equal(s.kind,'Remove me');assert.match(s.evidence,/don\u2019t email me again/);
  assert.equal(sortReply('Please don\u02BCt write to me after tomorrow','2026-12-16').kind,'Remove me');
  assert.equal(sortReply('Don\u2019t write until after the holidays','2026-12-16').kind,'Not now');
});

test('sixth review of #109: "until further notice" is a stop with no follow-up date',()=>{
  for(const t of ["Please don't email me until further notice",'Please stop writing until I let you know.','No more letters until you hear from us.','Please don’t contact us indefinitely.']){
    const s=sortReply(t,'2026-12-16');assert.equal(s.kind,'Remove me',t);assert.equal(s.followUpOn,undefined,t);
  }
  assert.equal(sortReply("Don't write until June",'2026-12-16').kind,'Not now');
});

test('seventh review of #109: "till I let you know" and other conditions the owner controls are stops',()=>{
  for(const t of ["Please don't email me till I let you know","Please don’t email me until I’ve had a chance to review this","Don't write 'til we're ready",'No more letters until our accountant finishes.']){
    const s=sortReply(t,'2026-12-16');assert.equal(s.kind,'Remove me',t);assert.equal(s.followUpOn,undefined,t);
  }
  for(const t of ["Don't write till June","Please hold off until after the holidays"])assert.notEqual(sortReply(t,'2026-12-16').kind,'Remove me',t);
});

test('eighth review of #109: a delay needs a time the owner gave',()=>{
  const on='2026-12-16';
  for(const t of ["Please don't contact me before I reach out to you","Please don't email me till I let you know","Please don't write for now"]){
    const s=sortReply(t,on);assert.equal(s.kind,'Remove me',t);assert.equal(s.followUpOn,undefined,t);
  }
  const back=sortReply("Please don't email me until I'm back on January 10",on);
  assert.equal(back.kind,'Not now');assert.ok(back.also.includes('Remove me'));assert.equal(back.followUpOn,'2027-01-10');
  assert.equal(sortReply("Don't write before spring",on).followUpOn,'2027-03-15');
  assert.equal(sortReply('I may write back. Please stop writing until I decide.',on).kind,'Remove me','"may" the verb is not a month');
});

test('Codex review of #109: a written year is kept; a reply to an earlier letter does not answer the latest one',()=>{
  assert.equal(sortReply("Please don't write until January 10, 2028",'2026-12-16').followUpOn,'2028-01-10');
  assert.equal(followUpDate('Write to me in March 2028','2026-12-16').on,'2028-03-15');
  assert.equal(followUpDate("Don't write until January 10",'2026-12-16').on,'2027-01-10');
  // A Not now reply in March; the follow-up mailed in June has no answer, so the no-reply letters still come.
  const d={status:'Mailed',mailedAt:'2027-06-16T15:00:00Z',letters:2,updatedAt:'',reply:{text:'Not now',channel:'Letter',receivedOn:'2027-03-01',kind:'Not now',evidence:'Not now',by:'rules'}};
  assert.equal(followUpKind(d),'last');
  assert.equal(followUpDue(d,'2027-12-31').due,true);
  const answered={...d,reply:{...d.reply,receivedOn:'2027-06-20',kind:'Interested'}};
  assert.equal(followUpKind(answered),'interested');assert.equal(followUpDue(answered,'2027-12-31'),null);
});

test('Codex review (round 2) of #109: a refusal in its own words beside a Not now is shown',()=>{
  const s=sortReply('Not now. Actually, no thanks; I am not selling.','2026-12-16');
  assert.equal(s.kind,'Not now');assert.ok(s.also.includes('Not interested'),JSON.stringify(s));
  assert.deepEqual(sortReply("I'm not interested right now.",'2026-12-16').also,[],'the words Not now matched are not a second reading');
});
test('Follow-ups from review of #109: "after March 2028" and dates in numbers',async()=>{
  const {followUpDate:f}=await import('../lib/replies.ts');const on='2026-12-18';
  assert.deepEqual(f('Write again after March 2028.',on),{on:'2028-04-01',timing:'after march 2028'},'after a month and year is the start of the next month');
  assert.equal(f('Not until March 2028.',on).on,'2028-03-15','until a month and year stays mid-month');
  assert.equal(f('After the end of March 2028 please.',on).on,'2028-04-01');
  assert.deepEqual(f('Not until 1/10/2028.',on),{on:'2028-01-10',timing:'1/10/2028'},'a numeric date with a year');
  assert.equal(f('not until 1/10/28',on).on,'2028-01-10','a two-digit year');
  assert.deepEqual(f('Call me after 3/15.',on),{on:'2027-03-16',timing:'after 3/15'},'after a numeric date is the day after');
  assert.equal(f('After 12/31/2027 works.',on).on,'2028-01-01');
  assert.equal(f('We sold 1/2 of the business in 2019.',on).timing,'','a fraction is not a date');
  assert.equal(f('Back on 2/30.',on).timing,'','a day the calendar does not have is not a date');
  assert.equal(f('Not until 1/10/2025.',on).on,'2026-12-19','a date already past is the next day, never the past');
  assert.equal(f('Write again on 2/29',  '2027-12-18').on,'2028-02-29','February 29 waits for a leap year (Codex review of #122)');
  assert.equal(f('after 2/29','2027-12-18').on,'2028-03-01','and "after" is the day after it');
});
