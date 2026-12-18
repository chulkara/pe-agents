import assert from 'node:assert/strict';
import {test} from 'node:test';
import {OPT_OUT,transitionDecision,releasableLetter,emailsIn} from '../lib/sourcing.ts';
import {SOLICITATION,emailParts,emailProblem,isEmailAddress,mailto,subjectFor,toEmail,toLetter} from '../lib/emails.ts';
import {followUpLetter} from '../lib/followUps.ts';
import {cloudSourcingStore,localSourcingStore} from '../lib/sourcingStore.ts';

// Dec 16: letters as emails. Fictional data only.
const postal='12 Example Road, Edison, NJ 08817';
const letter=`Dear Fictional Owner,\n\nIf you'd like one, reply to this letter. ${OPT_OUT}\n\nFictional Advisor`;
const license='19HC009001';

test('an email keeps the letter word for word and adds a subject, the solicitation line and the postal address',()=>{
  const email=toEmail(letter,{subject:subjectFor('first','Fictional Air'),postal:postal+'.'});
  assert.equal(email,`Subject: A free sale-ready check for Fictional Air\n\nDear Fictional Owner,\n\nIf you'd like one, reply to this email. ${OPT_OUT}\n\nFictional Advisor\n\n${SOLICITATION} Kalling, ${postal}.`);
  assert.equal(toEmail(email,{subject:'Other',postal}),email,'an email is never wrapped twice');
  assert.equal(toLetter(email),letter,'turning it back gives the same letter');
  assert.equal(toLetter(letter),letter);
  assert.deepEqual(emailParts(email).subject,'A free sale-ready check for Fictional Air');
  assert.equal(emailParts(letter),null);
  assert.match(toEmail(letter,{subject:'S',postal:''}),/\[Kalling's postal address\]/,'a missing address stays a blank to fill in');
});

test('each kind of letter has its own plain subject; a follow-up email reads as an email',()=>{
  for(const k of ['first','second','last','not now','interested','question'])assert.ok(subjectFor(k,'Fictional Air').length<=120);
  assert.equal(subjectFor('second',' '),'Following up: a free sale-ready check for your business');
  const r={licenseNo:license,name:'Fictional Owner',business:'Fictional Air'};
  const last=followUpLetter('last',r,{name:'Fictional Advisor',firm:'Kalling'},{business:'Fictional Air'});
  const email=toEmail(last,{subject:subjectFor('last','Fictional Air'),postal});
  assert.match(email,/This is my last email about/);
  assert.match(email,/You can reply to this email\./);
  assert.equal(emailProblem(email,'owner@example.com'),null);
  assert.equal(toLetter(email),last.trimEnd());
});

test('an email needs an address, a subject, the opt-out, the solicitation line and a postal address before approval',()=>{
  const ok=toEmail(letter,{subject:'A free sale-ready check',postal});
  assert.equal(emailProblem(ok,'owner@example.com'),null);
  assert.equal(emailProblem(toEmail(letter,{subject:'A check',postal:'PO Box 41, Edison, NJ 08818-0041'}),'owner@example.com'),null);
  assert.match(emailProblem(ok,undefined),/email address/);
  assert.match(emailProblem(ok,'owner at example'),/email address/);
  assert.match(emailProblem(letter,'owner@example.com'),/subject line/);
  assert.match(emailProblem(ok.replace(/^Subject: [^\n]*/,'Subject: '+'x'.repeat(121)),'owner@example.com'),/subject line/);
  assert.match(emailProblem(ok.replace(OPT_OUT,''),'owner@example.com'),/opt-out/);
  assert.match(emailProblem(ok.replace(SOLICITATION,'From Kalling.'),'owner@example.com'),/solicitation/);
  assert.match(emailProblem(toEmail(letter,{subject:'S12',postal:'Edison, NJ'}),'owner@example.com'),/postal address/);
  for(const good of ['owner@example.com','first.last+tag@sub.example.org'])assert.ok(isEmailAddress(good),good);
  for(const bad of ['owner@example','owner@@example.com','a b@example.com','owner@example.com,other@example.com','<owner@example.com>'])assert.ok(!isEmailAddress(bad),bad);
});

test('mailto opens the advisor\'s own email app with the approved words; nothing is sent by Kalling',()=>{
  const email=toEmail(letter,{subject:'A check & more',postal});
  const link=mailto('owner@example.com',email);
  assert.match(link,/^mailto:owner%40example\.com\?subject=A%20check%20%26%20more&body=Dear%20Fictional%20Owner/);
  assert.equal(decodeURIComponent(link.split('&body=')[1]),emailParts(email).body);
  assert.equal(mailto('owner@example.com',letter),'');
});

test('the channel changes only before approval, and approval checks the email rules',async()=>{
  const store=localSourcingStore('Fictional Advisor');
  await assert.rejects(store.channel(license,{channel:'Email',emailTo:'not an address'}),/owner@example.com/);
  const set=await store.channel(license,{channel:'Email',emailTo:' Owner@Example.com '});
  assert.deepEqual([set.status,set.channel,set.emailTo],['New','Email','owner@example.com']);
  await store.decide(license,{status:'Letter drafted',letter});
  await assert.rejects(store.decide(license,{status:'Letter approved'}),/subject line/);
  const email=toEmail(letter,{subject:'A free sale-ready check',postal});
  await assert.rejects(store.decide(license,{status:'Letter approved',letter:toEmail(letter,{subject:'A check',postal:''})}),/\[brackets\]/);
  const approved=await store.decide(license,{status:'Letter approved',letter:email});
  assert.deepEqual([approved.channel,approved.emailTo,approved.letter],['Email','owner@example.com',email]);
  await assert.rejects(store.channel(license,{channel:'Letter'}),/already approved/);
  const sent=await store.decide(license,{status:'Mailed'});
  assert.equal(sent.lastMailed,email);
  const back=await store.channel(license,{channel:'Letter'});
  assert.deepEqual([back.channel,back.emailTo],[undefined,undefined]);
  await store.decide(license,{status:'Follow-up drafted',letter:email});
  await assert.rejects(store.decide(license,{status:'Follow-up approved'}),/This draft is an email/);
  await store.decide(license,{status:'Do not contact'});
  await assert.rejects(store.channel(license,{channel:'Email'}),/asked not to be contacted/);
});

test('a plain transition keeps the channel and address; a letter approval with an email draft is refused',()=>{
  let s={decisions:{},doNotContact:[]};
  s=transitionDecision(s,license,{status:'Letter drafted',letter:toEmail(letter,{subject:'A check',postal})});
  assert.throws(()=>transitionDecision(s,license,{status:'Letter approved',approvedBy:'A'}),/This draft is an email/);
  s={...s,decisions:{[license]:{...s.decisions[license],channel:'Email',emailTo:'owner@example.com'}}};
  s=transitionDecision(s,license,{status:'Letter approved',approvedBy:'A'});
  s=transitionDecision(s,license,{status:'Mailed'});
  assert.deepEqual([s.decisions[license].channel,s.decisions[license].emailTo],['Email','owner@example.com']);
});

test('cloud: the channel goes to the server, comes back on the row, and an old database says what is missing',async()=>{
  const at='2026-12-16T12:00:00.000Z';
  const row={license_no:license,status:'Letter drafted',letter,approved_by:null,approved_at:null,mailed_at:null,note:null,updated_by:'A',updated_at:at,channel:'Email',email_to:'owner@example.com'};
  let sent;const store=cloudSourcingStore({async rpc(name,args){sent=[name,args];return {data:name==='kalling_sourcing_list'?[row]:row,error:null};}});
  const d=await store.channel(license,{channel:'Email',emailTo:'owner@example.com'});
  assert.deepEqual(sent,['kalling_sourcing_channel',{p_license:license,p_channel:'Email',p_email:'owner@example.com'}]);
  assert.deepEqual([d.channel,d.emailTo],['Email','owner@example.com']);
  assert.equal((await store.list()).decisions[license].channel,'Email');
  const letterRow={...row,channel:'Letter',email_to:null};
  const paper=cloudSourcingStore({async rpc(){return {data:letterRow,error:null};}});
  assert.equal((await paper.channel(license,{channel:'Letter'})).channel,undefined);
  await assert.rejects(paper.channel(license,{channel:'Email'}),/Could not confirm how this letter is sent/);
  const old=cloudSourcingStore({async rpc(){return {data:null,error:{code:'PGRST202',message:'Missing'}};}});
  await assert.rejects(old.channel(license,{channel:'Email'}),/database update 20261216110000_kalling_sourcing_email/);
});

test('re-review of #111: approval names what the approver saw; an opted-out address is closed under every record; a withdrawn follow-up restores the channel',async()=>{
  const store=localSourcingStore('Fictional Advisor'),email=toEmail(letter,{subject:'A check',postal});
  await store.channel('L1',{channel:'Email',emailTo:'first@example.com'});
  await store.decide('L1',{status:'Letter drafted',letter:email});
  await store.channel('L1',{channel:'Email',emailTo:'second@example.com'});
  await assert.rejects(store.decide('L1',{status:'Letter approved',expect:{channel:'Email',emailTo:'first@example.com'}}),/It now goes by email to second@example\.com/);
  await assert.rejects(store.decide('L1',{status:'Letter approved',expect:{channel:'Letter'}}),/changed while you were reading it/);
  await store.decide('L1',{status:'Letter approved',expect:{channel:'Email',emailTo:'Second@example.com'}});
  const sent=await store.decide('L1',{status:'Mailed'});
  assert.deepEqual([sent.lastChannel,sent.lastEmailTo],['Email','second@example.com']);
  await store.channel('L1',{channel:'Letter'});
  await store.decide('L1',{status:'Follow-up drafted',letter});
  const back=await store.decide('L1',{status:'Replied',reply:{text:'Yes, call me.',channel:'Email',receivedOn:new Date().toISOString().slice(0,10),kind:'Interested',evidence:'Yes, call me.',by:'rules'}});
  assert.deepEqual([back.letter,back.channel,back.emailTo],[email,'Email','second@example.com']);
  // Opt-outs follow the address.
  await store.channel('L2',{channel:'Email',emailTo:'stop@example.com'});await store.decide('L2',{status:'Do not contact'});
  await assert.rejects(store.channel('L3',{channel:'Email',emailTo:'STOP@example.com'}),/asked not to be contacted/);
  await store.channel('L4',{channel:'Email',emailTo:'later@example.com'});await store.decide('L4',{status:'Letter drafted',letter:email});
  await store.channel('L5',{channel:'Email',emailTo:'later@example.com'});await store.decide('L5',{status:'Do not contact'});
  await assert.rejects(store.decide('L4',{status:'Letter approved',expect:{channel:'Email',emailTo:'later@example.com'}}),/asked not to be contacted/);
});

test('re-review of #111: cloud approvals go through the checking function, and an old database without email says so',async()=>{
  const row={license_no:license,status:'Letter approved',letter,approved_by:'A',approved_at:'2026-12-16T12:00:00Z',mailed_at:null,note:null,updated_by:'A',updated_at:'2026-12-16T12:00:00Z',channel:'Email',email_to:'owner@example.com'};
  const calls=[];const store=cloudSourcingStore({async rpc(name,args){calls.push([name,args]);return {data:row,error:null};}});
  await store.decide(license,{status:'Letter approved',expect:{channel:'Email',emailTo:'owner@example.com'}});
  assert.deepEqual(calls,[['kalling_sourcing_approve',{p_license:license,p_status:'Letter approved',p_letter:null,p_note:null,p_channel:'Email',p_email:'owner@example.com'}]]);
  const steps=[];const old=cloudSourcingStore({async rpc(name,args){steps.push(name);return name==='kalling_sourcing_approve'?{data:null,error:{code:'PGRST202',message:'Missing'}}:{data:{...row,channel:undefined,email_to:undefined,status:args.p_status},error:null};}});
  assert.equal((await old.decide(license,{status:'Letter approved',expect:{channel:'Letter'}})).status,'Letter approved');
  assert.deepEqual(steps,['kalling_sourcing_approve','kalling_sourcing_step']);
  await assert.rejects(old.decide(license,{status:'Letter approved',expect:{channel:'Email',emailTo:'owner@example.com'}}),/database update 20261216110000/);
  const refused=cloudSourcingStore({async rpc(){return {data:null,error:{code:'40001',message:'How this letter is sent changed while you were reading it.'}};}});
  await assert.rejects(refused.decide(license,{status:'Letter approved',expect:{channel:'Letter'}}),/changed while you were reading it/);
});

test('third review of #111: an opt-out covers every address a record emailed or named; an approved email is not sent after it',async()=>{
  const store=localSourcingStore('Fictional Advisor'),email=toEmail(letter,{subject:'A check',postal}),on=new Date().toISOString().slice(0,10);
  const sendTo=async(no,addr,status='Letter')=>{await store.channel(no,{channel:'Email',emailTo:addr});await store.decide(no,{status:`${status} drafted`,letter:email});await store.decide(no,{status:`${status} approved`,expect:{channel:'Email',emailTo:addr}});return store.decide(no,{status:'Mailed'});};
  await sendTo('H1','h-prior@example.com');await store.channel('H1',{channel:'Email',emailTo:'h-later@example.com'});
  const second=await sendTo('H1','h-later@example.com','Follow-up');assert.deepEqual(second.emailedTo,['h-prior@example.com','h-later@example.com']);
  await store.decide('H1',{status:'Do not contact'});
  await assert.rejects(store.channel('H2',{channel:'Email',emailTo:'h-prior@example.com'}),/asked not to be contacted/);
  await sendTo('H3','h-office@example.com');
  await store.decide('H3',{status:'Do not contact',reply:{text:'Please stop emailing owner.home@example.com too.',channel:'Email',receivedOn:on,kind:'Remove me',evidence:'Please stop emailing owner.home@example.com too.',by:'person'}});
  await assert.rejects(store.channel('H4',{channel:'Email',emailTo:'owner.home@example.com'}),/asked not to be contacted/);
  await store.channel('H5',{channel:'Email',emailTo:'h-shared@example.com'});await store.decide('H5',{status:'Letter drafted',letter:email});
  await store.decide('H5',{status:'Letter approved',expect:{channel:'Email',emailTo:'h-shared@example.com'}});
  await store.channel('H6',{channel:'Email',emailTo:'h-shared@example.com'});await store.decide('H6',{status:'Do not contact'});
  await assert.rejects(store.decide('H5',{status:'Mailed'}),/since this email was approved/);
});

test('fourth review of #111: whole addresses only, and both handoffs check the decisions as they stand at the click',async()=>{
  assert.deepEqual(emailsIn('Please stop emailing BackOffice@Example.com. Thanks.'),['backoffice@example.com']);
  const store=localSourcingStore('Fictional Advisor'),email=toEmail(letter,{subject:'A check',postal}),on=new Date().toISOString().slice(0,10);
  await store.channel('S1',{channel:'Email',emailTo:'s-main@example.com'});
  await store.decide('S1',{status:'Do not contact',reply:{text:'Please stop emailing backoffice@example.com.',channel:'Email',receivedOn:on,kind:'Remove me',evidence:'Please stop emailing backoffice@example.com.',by:'person'}});
  await store.channel('S2',{channel:'Email',emailTo:'office@example.com'});
  await store.decide('S2',{status:'Letter drafted',letter:email});
  await store.decide('S2',{status:'Letter approved',expect:{channel:'Email',emailTo:'office@example.com'}});
  assert.equal(releasableLetter(await store.list(),'S2').emailTo,'office@example.com','a suffix of a stopped address is a different mailbox');
  // A tab opened before another record's opt-out: the refreshed decisions refuse the handoff.
  const before=await store.list();
  await store.channel('S3',{channel:'Email',emailTo:'office@example.com'});await store.decide('S3',{status:'Do not contact'});
  assert.equal(releasableLetter(before,'S2').status,'Letter approved','the old snapshot would still release it');
  const now=await store.list();
  assert.throws(()=>releasableLetter(now,'S2'),/since this email was approved/);
  assert.throws(()=>releasableLetter(now,'NONE'),/no longer available/);
});

test('fifth review of #111: an apostrophe or plus in the mailbox is part of the address',()=>{
  assert.deepEqual(emailsIn("Please stop emailing o'connor@example.com. Thanks."),["o'connor@example.com"]);
  assert.deepEqual(emailsIn("Write to 'office@example.com' or +sales@example.com instead"),['office@example.com','+sales@example.com']);
});

test('sixth review of #111: addresses are read by the recipient rule, accents included',()=>{
  assert.deepEqual(emailsIn('Please stop emailing joséowner@example.com.'),['joséowner@example.com']);
  assert.deepEqual(emailsIn("(o'connor@example.com) and 'office@example.com', mailto:+sales@example.com!"),["o'connor@example.com",'office@example.com','+sales@example.com']);
  assert.deepEqual(emailsIn('Email me at owner at example dot com'),[]);
});

test('seventh review of #111: a label before a colon is not part of the address',()=>{
  assert.deepEqual(emailsIn('Please stop emailing me.\nAddress:joséowner@example.com'),['joséowner@example.com']);
  assert.deepEqual(emailsIn('Email: office@example.com (Email:+sales@example.com)'),['office@example.com','+sales@example.com']);
});

test('eighth review of #111: a label in any language before a colon is set aside',()=>{
  assert.deepEqual(emailsIn('Dirección:joséowner2@example.com Correo: "o\'connor@example.com" Адрес:owner@example.com'),['joséowner2@example.com',"o'connor@example.com",'owner@example.com']);
});

test('Codex review of #111: an opt-out keeps a pending email follow-up address after a paper letter (local store)',async()=>{
  const store=localSourcingStore('Fictional Advisor'),on=new Date().toISOString().slice(0,10);
  await store.decide('P1',{status:'Letter drafted',letter});await store.decide('P1',{status:'Letter approved',expect:{channel:'Letter'}});await store.decide('P1',{status:'Mailed'});
  await store.channel('P1',{channel:'Email',emailTo:'pending-local@example.com'});
  await store.decide('P1',{status:'Follow-up drafted',letter:toEmail(letter,{subject:'Again',postal})});
  await store.decide('P1',{status:'Do not contact',reply:{text:'Please stop.',channel:'Letter',receivedOn:on,kind:'Remove me',evidence:'Please stop.',by:'person'}});
  await assert.rejects(store.channel('P2',{channel:'Email',emailTo:'pending-local@example.com'}),/asked not to be contacted/);
});
