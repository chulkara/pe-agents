import test from 'node:test';
import assert from 'node:assert/strict';
import {teaserSections,teaserMatches,teaserState,teaserGate,teaserGateMessage} from '../lib/teaserReview.ts';
import {localBrokerStore} from '../lib/brokerStore.ts';
import {localPortalStore,memoryBytes} from '../lib/portalStore.ts';

// Fictional company only.
const l={headline:'Central Jersey residential HVAC company',summary:'x'.repeat(130),reason:'Owner is retiring',highlights:['a','b','c'],growth:['d'],askingPrice:1950000,revenue:2600000,sde:500000,region:'Central Jersey',focus:'Residential service & replacement',confidential:{businessName:'Maple Ridge Heating',city:'Edison',website:'mapleridge.test',ownerName:'Pat Lane'}};

test('the owner sees the public text, the figures and what stays hidden',()=>{
  const s=teaserSections(l);
  assert.deepEqual(s.map(x=>x.key),['headline','summary','reason','highlights','growth','figures','hidden']);
  assert.equal(s.find(x=>x.key==='highlights').text,'a\nb\nc');
  assert.match(s.find(x=>x.key==='figures').text,/Asking price \$1,950,000\. Revenue \$2,600,000\. Earnings \$500,000\./);
  assert.deepEqual(s.find(x=>x.key==='figures').values,{askingPrice:1950000,revenue:2600000,sde:500000});
  const hidden=s.find(x=>x.key==='hidden').text;assert.match(hidden,/Business name: Maple Ridge Heating/);assert.match(hidden,/Town: Edison/);assert.match(hidden,/Your name: Pat Lane/);
  assert.ok(!s.slice(0,6).some(x=>/Maple Ridge|Edison|Pat Lane/.test(x.text)),'nothing identifying in the public sections');
  assert.ok(!s.some(x=>/--/.test(x.text)));
});

test('any change to the public text or figures needs a new approval',()=>{
  const s=teaserSections(l);
  assert.ok(teaserMatches(s,l));
  assert.ok(!teaserMatches(s,{...l,headline:l.headline+'!'}));
  assert.ok(!teaserMatches(s,{...l,highlights:['a','b']}));
  assert.ok(!teaserMatches(s,{...l,askingPrice:2000000}));
  assert.ok(teaserMatches(s,{...l,confidential:{...l.confidential,city:'Metuchen'}}),'hidden details are not public text');
  assert.ok(!teaserMatches(s.filter(x=>x.key!=='figures'),l));
});

test('the latest review decides where approval stands',()=>{
  const r=(version,status,extra={})=>({kind:'teaser',version,status,sections:teaserSections(l),comments:[],...extra});
  assert.deepEqual(teaserState([],l),{kind:'none'});
  assert.deepEqual(teaserState([{...r(1,'Approved'),kind:'cim'}],l),{kind:'none'});
  assert.deepEqual(teaserState([r(1,'Waiting for owner')],l),{kind:'waiting',version:1});
  assert.equal(teaserState([r(1,'Approved'),r(2,'Changes requested',{comments:[{section:'headline',text:'Say retiring'}]})],l).kind,'changes');
  assert.deepEqual(teaserState([r(1,'Approved'),r(2,'Withdrawn')],l),{kind:'approved',version:1,current:true});
  assert.deepEqual(teaserState([r(1,'Approved')],{...l,sde:510000}),{kind:'approved',version:1,current:false});
});

test('publishing waits for the owner only when they have joined a portal',()=>{
  const p={id:'p1',companyId:'c1',status:'Active',acceptedAt:'2026-12-05'},ok={portalId:'p1',kind:'teaser',version:1,status:'Approved',sections:teaserSections(l),comments:[]};
  assert.equal(teaserGate({...l,companyId:'c1'},[],[]),'','no portal');
  assert.equal(teaserGate({...l,companyId:'c1'},[{...p,status:'Invited',acceptedAt:undefined}],[]),'','owner has not joined');
  assert.equal(teaserGate({...l},[p],[]),'','not linked to a company');
  assert.equal(teaserGate({...l,companyId:'c1',sample:true},[p],[]),'','sample listing');
  assert.equal(teaserGate({...l,companyId:'c1'},[p],[]),teaserGateMessage);
  assert.equal(teaserGate({...l,companyId:'c1'},[p],[{...ok,portalId:'other'}]),teaserGateMessage,'another portal’s approval does not count');
  assert.equal(teaserGate({...l,companyId:'c1'},[p],[ok]),'');
  assert.equal(teaserGate({...l,companyId:'c1',headline:'Changed'},[p],[ok]),teaserGateMessage);
});

test('the local demo store enforces the same rule end to end',async()=>{
  const m=new Map(),kv={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
  const firm=localPortalStore({actor:{side:'firm',name:'Karan',email:'k@kalling.test'},firmId:'f',firmName:'Kalling',team:['k@kalling.test'],kv,bytes:memoryBytes()});
  const portalId=await firm.create({companyId:'c1',businessName:'Maple Ridge Heating',ownerName:'Pat Lane',ownerEmail:'pat@mapleridge.test',help:{name:'Karan',email:'k@kalling.test'}});
  const token=await firm.invite(portalId);
  const adv=localBrokerStore({kind:'advisor',name:'Karan',canWrite:true},kv);
  const id=await adv.saveListing({...l,companyId:'c1'});
  // Invited but not joined: publishes as before.
  const id0=await adv.saveListing({...l,companyId:'c2'});await adv.setStatus(id0,'Live');
  await firm.acceptInvite('pat@mapleridge.test',token);
  await assert.rejects(()=>adv.setStatus(id,'Live'),/has not approved this public text/);
  await firm.publishReview(portalId,{kind:'teaser',version:1,title:'Your public listing',sections:teaserSections(l)});
  await assert.rejects(()=>adv.setStatus(id,'Live'),/has not approved/);
  const owner=localPortalStore({actor:{side:'seller',name:'Pat Lane',email:'pat@mapleridge.test'},firmId:'f',firmName:'Kalling',team:['k@kalling.test'],kv,bytes:memoryBytes()});
  const rid=(await owner.load(portalId)).reviews.find(r=>r.kind==='teaser').id;
  await assert.rejects(()=>firm.decideReview(rid,'Approved',[]),/not available/,'only the owner decides');
  await owner.decideReview(rid,'Approved',[]);
  await adv.saveListing({id,askingPrice:2100000});await assert.rejects(()=>adv.setStatus(id,'Live'),/has not approved/,'a price change needs a new approval');
  await adv.saveListing({id,askingPrice:1950000});await adv.setStatus(id,'Live');
  assert.equal((await localBrokerStore({kind:'public'},kv).listing(id)).status,'Live');
});
