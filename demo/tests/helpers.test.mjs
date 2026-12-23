import {test} from 'node:test';import assert from 'node:assert/strict';
import * as H from '../lib/helpers.ts';import * as P from '../lib/portal.ts';
const firm={side:'firm',name:'Fictional Advisor',email:'advisor@k.invalid'},owner={side:'seller',name:'Fictional Owner',email:'owner@russo.invalid'},sha=c=>c.repeat(64);
function world(){
  let db=P.emptyPortalDb();const c=P.createPortal(db,firm,{firmId:'f',firmName:'Kalling',companyId:'c1',businessName:'Fictional Russo HVAC',ownerName:'Fictional Owner',ownerEmail:'owner@russo.invalid',help:{name:'Fictional Advisor',email:'a@k.invalid'}});db=c.db;
  db={...db,portals:db.portals.map(p=>({...p,status:'Active'}))};
  db=P.saveRequest(db,firm,c.id,{title:'2025 profit and loss',needed:'Full-year P&L',why:'Buyers will ask for it',sharing:'Shared with approved buyers',contact:{name:'Fictional Advisor',email:'a@k.invalid'},due:'2026-12-15'});
  db=P.saveRequest(db,firm,c.id,{title:'Customer list',needed:'Top 50 customers by revenue',why:'Buyer diligence',sharing:'After a letter of intent only',contact:{name:'Fictional Advisor',email:'a@k.invalid'},due:'2026-12-20'});
  return {db,portal:c.id,pl:db.requests[0].id,cust:db.requests[1].id};
}
const mary={email:'mary@russo.invalid',confirmed:true};

test('only the owner adds and assigns; the helper sees assigned titles and nothing about the sale',()=>{
  let {db,portal,pl,cust}=world();
  assert.throws(()=>H.addHelper(db,firm,portal,{name:'Mary',email:'mary@russo.invalid'}),/Only the business owner/);
  const add=H.addHelper(db,owner,portal,{name:'Fictional Mary',email:'Mary@russo.invalid'});db=add.db;
  assert.throws(()=>H.addHelper(db,owner,portal,{name:'Me',email:'owner@russo.invalid'}),/own email/);
  assert.throws(()=>H.acceptHelper(db,{email:'x@y.invalid',confirmed:true},add.token),/invitation was sent to/);
  db=H.acceptHelper(db,mary,add.token);
  db=H.assignRequests(db,owner,add.id,[pl]);
  const home=H.helperHome(db,mary)[0];
  assert.equal(home.requests.length,1);assert.equal(home.requests[0].title,'2025 profit and loss');
  const json=JSON.stringify(home);for(const leak of ['Buyers will ask','approved buyers','Customer list','Kalling'])assert.ok(!json.includes(leak),'helper view leaks '+leak);
  assert.throws(()=>H.helperUpload(db,mary,add.id,cust,{name:'c.pdf',mime:'application/pdf',size:10,sha256:sha('c')}),/not assigned/);
});

test('helper uploads wait for the owner; the brokerage sees nothing until approval',()=>{
  let {db,portal,pl}=world();const add=H.addHelper(db,owner,portal,{name:'Fictional Mary',email:'mary@russo.invalid'});db=H.assignRequests(H.acceptHelper(add.db,mary,add.token),owner,add.id,[pl]);
  const up=H.helperUpload(db,mary,add.id,pl,{name:'pl.pdf',mime:'application/pdf',size:100,sha256:sha('a'),note:'From QuickBooks'});db=up.db;
  assert.throws(()=>H.helperUpload(db,mary,add.id,pl,{name:'pl.pdf',mime:'application/pdf',size:100,sha256:sha('a')}),/already sent/);
  const firmView=P.bundle(db,firm,portal,[]);assert.equal(firmView.files.length,0);assert.equal(firmView.requests[0].fileIds.length,0);
  assert.throws(()=>H.decideUpload(db,firm,up.id,'Approved'),/Only the business owner/);
  db=H.decideUpload(db,owner,up.id,'Approved');
  const after=P.bundle(db,firm,portal,[]);assert.equal(after.files.length,1);assert.equal(after.requests[0].fileIds[0],up.id);assert.match(after.files[0].uploadedBy,/gathered by Fictional Mary/);
  assert.equal(H.helperHome(db,mary)[0].requests[0].uploads[0].status,'Approved');
  const up2=H.helperUpload(db,mary,add.id,pl,{name:'pl-old.pdf',mime:'application/pdf',size:100,sha256:sha('b')});db=H.decideUpload(up2.db,owner,up2.id,'Declined','Wrong year');
  assert.equal(P.bundle(db,firm,portal,[]).files.length,1);assert.equal(H.ownerHelpers(db,owner,portal)[0].uploads[0].ownerNote,'Wrong year');
});

test('removal, expiry and completed requests end the helper’s access',()=>{
  let {db,portal,pl}=world();const add=H.addHelper(db,owner,portal,{name:'Fictional Mary',email:'mary@russo.invalid',days:30});db=H.assignRequests(H.acceptHelper(add.db,mary,add.token),owner,add.id,[pl]);
  const up=H.helperUpload(db,mary,add.id,pl,{name:'pl.pdf',mime:'application/pdf',size:100,sha256:sha('a')});
  const removed=H.removeHelper(up.db,owner,add.id);assert.equal(H.helperHome(removed,mary).length,0);assert.equal(removed.helperUploads[0].status,'Withdrawn');
  const expired={...db,helpers:db.helpers.map(h=>({...h,expiresAt:new Date(Date.now()-1).toISOString()}))};
  assert.equal(H.helperHome(expired,mary)[0].requests.length,0);assert.throws(()=>H.helperUpload(expired,mary,add.id,pl,{name:'pl.pdf',mime:'application/pdf',size:100,sha256:sha('c')}),/access has ended/);
  const accepted={...db,requests:db.requests.map(r=>r.id===pl?{...r,status:'Accepted'}:r)};
  assert.throws(()=>H.helperUpload(accepted,mary,add.id,pl,{name:'pl.pdf',mime:'application/pdf',size:100,sha256:sha('d')}),/already complete/);
  const hidden={...db,portals:db.portals.map(p=>({...p,requestsHidden:true}))};assert.equal(H.helperHome(hidden,mary)[0].requests.length,0);
});

test('the owner names what a helper may do; drafting and uploads obey it',()=>{
  let {db,portal,pl}=world();
  const add=H.addHelper(db,owner,portal,{name:'Fictional Priya',email:'priya@russo.invalid',can:{upload:false,draft:true}});
  db=H.acceptHelper(add.db,{email:'priya@russo.invalid',confirmed:true},add.token);db=H.assignRequests(db,owner,add.id,[pl]);
  const priya={email:'priya@russo.invalid',confirmed:true};
  assert.deepEqual(H.helperHome(db,priya)[0].can,{upload:false,draft:true});
  assert.throws(()=>H.helperUpload(db,priya,add.id,pl,{name:'a.pdf',mime:'application/pdf',size:10,sha256:sha('a')}),/not turned on document uploads/);
  assert.throws(()=>H.draftReply(db,priya,add.id,pl,'Hi'),/5 to 2,000/);
  const d=H.draftReply(db,priya,add.id,pl,'The 2019 return is with the old accountant.');db=d.db;
  assert.throws(()=>H.draftReply(db,priya,add.id,pl,'Another one.'),/already sent a draft/);
  // Nothing reaches the request until the owner decides; the firm cannot decide.
  assert.equal(db.requests.find(r=>r.id===pl).sellerNote,'');
  assert.throws(()=>H.decideDraft(db,firm,d.id,'Used'),/Only the business owner/);
  db=H.decideDraft(db,owner,d.id,'Used');
  const r=db.requests.find(x=>x.id===pl);
  assert.equal(r.sellerNote,'The 2019 return is with the old accountant.');
  assert.equal(r.status,'In progress','saved, not sent: the owner still sends');
  assert.throws(()=>H.decideDraft(db,owner,d.id,'Used'),/no longer waiting/);
  // Access flips: drafting off blocks new drafts, uploads on allows files.
  assert.throws(()=>H.setHelperAccess(db,firm,add.id,{upload:true,draft:false}),/Only the business owner/);
  db=H.setHelperAccess(db,owner,add.id,{upload:true,draft:false});
  assert.throws(()=>H.draftReply(db,priya,add.id,pl,'One more thought.'),/not turned on drafting/);
  db=H.helperUpload(db,priya,add.id,pl,{name:'a.pdf',mime:'application/pdf',size:10,sha256:sha('a')}).db;
  // Withdraw and decline leave the saved reply alone; removal withdraws waiting drafts.
  db=H.setHelperAccess(db,owner,add.id,{upload:true,draft:true});
  const d2=H.draftReply(db,priya,add.id,pl,'Second note.');
  db=H.withdrawDraft(d2.db,priya,d2.id);
  const d3=H.draftReply(db,priya,add.id,pl,'Third, wrong year.');db=H.decideDraft(d3.db,owner,d3.id,'Declined','Check the year');
  assert.equal(db.requests.find(x=>x.id===pl).sellerNote,'The 2019 return is with the old accountant.');
  const views=H.ownerHelpers(db,owner,portal);
  assert.equal(views[0].drafts.find(x=>x.id===d3.id).ownerNote,'Check the year');
  // A request sent for review keeps its sent words: a waiting draft cannot be used until the
  // firm sends it back, though sending the draft back still works.
  const d5=H.draftReply(db,priya,add.id,pl,'Use me after submission.');db=d5.db;
  db=P.submitRequest(db,owner,pl);
  assert.throws(()=>H.decideDraft(db,owner,d5.id,'Used'),/sent for review/);
  db=H.decideDraft(db,owner,d5.id,'Declined','Already sent');
  assert.equal(db.requests.find(x=>x.id===pl).status,'Submitted');
  db=P.reviewRequest(db,firm,pl,'Needs changes','Wrong year on the return.');
  const d6=H.draftReply(db,priya,add.id,pl,'Corrected year note.');db=H.decideDraft(d6.db,owner,d6.id,'Used');
  assert.equal(db.requests.find(x=>x.id===pl).sellerNote,'Corrected year note.');
  assert.equal(db.requests.find(x=>x.id===pl).status,'In progress');
  const d4=H.draftReply(db,priya,add.id,pl,'Waiting when removed.');db=H.removeHelper(d4.db,owner,add.id);
  assert.equal(db.helperDrafts.find(x=>x.id===d4.id).status,'Withdrawn');
});

test('the Home line says what the trusted person did and what waits',()=>{
  assert.deepEqual(H.trustSummary([]),{none:true,line:'',waiting:0});
  const today=new Date().toISOString();
  const v=(name,uploads,drafts)=>({helper:{name,status:'Active'},expired:false,uploads,drafts});
  const one=H.trustSummary([v('Fictional Priya R',[{status:'Waiting for owner',createdAt:today}],[])]);
  assert.equal(one.none,false);assert.equal(one.waiting,1);assert.equal(one.line,'Fictional uploaded a file today.');
  const two=H.trustSummary([v('Priya',[{status:'Waiting for owner',createdAt:today},{status:'Approved',createdAt:today}],[{status:'Waiting for owner',createdAt:today}])]);
  assert.equal(two.waiting,2);assert.equal(two.line,'Priya uploaded 2 files and drafted a reply today.');
  const old=new Date(Date.now()-864e5).toISOString();
  assert.equal(H.trustSummary([v('Priya',[{status:'Approved',createdAt:old}],[])]).line,'Priya uploaded a file yesterday.');
  assert.equal(H.trustSummary([v('Priya',[],[])]).line,'');
});
