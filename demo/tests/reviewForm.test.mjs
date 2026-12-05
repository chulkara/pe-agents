import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAmount,needsEcho,dollars} from '../lib/amounts.ts';
import {contactProblem,contactLine,thanksLine} from '../lib/contactPreference.ts';
import * as B from '../lib/brokerage.ts';

test('amounts read the way people type them',()=>{
  const cases={'$2.5 million':2500000,'2.5m':2500000,'2.5M':2500000,'2.5 Million.':2500000,'$ 3 mil':3000000,'850k':850000,'850 K':850000,'850 thousand':850000,'.5m':500000,'1.25mm':1250000,'$1,950,000':1950000,'1950000':1950000,'0':0,'':0,'  ':0};
  for(const [t,n] of Object.entries(cases))assert.equal(parseAmount(t),n,t);
  for(const t of ['2,5','12,34','abc','2.5 billion','2.5 millions of','--5','5-','1e6','$$5','2..5m'])assert.equal(parseAmount(t),null,t);
  assert.ok(needsEcho('2.5m')&&!needsEcho('2,500,000'));assert.equal(dollars(2500000),'$2,500,000');
});
test('a call needs a phone number and a time from the list; email needs neither',()=>{
  assert.equal(contactProblem({contactBy:'Email'},''),'');
  assert.equal(contactProblem({},''),'','older forms without a choice still work');
  assert.equal(contactProblem({contactBy:'Call',bestTime:'Weekday evenings'},''),'Add a phone number so we can call you.');
  assert.equal(contactProblem({contactBy:'Call',bestTime:'Weekday evenings'},'555-0142'),'Add a phone number so we can call you.');
  assert.equal(contactProblem({contactBy:'Call',bestTime:'Weekday evenings'},'(201) 555-0142'),'');
  assert.equal(contactProblem({contactBy:'Call',bestTime:'3am'},'2015550142'),'Choose a time to call.');
  assert.equal(contactProblem({contactBy:'Text'},''),'Choose call or email.');
  assert.equal(contactLine({contactBy:'Call',bestTime:'Weekday evenings'},'(201) 555-0142'),'Prefers a call, weekday evenings at (201) 555-0142.');
  assert.equal(contactLine({contactBy:'Email'},''),'Prefers email.');
  assert.equal(thanksLine({contactBy:'Call',bestTime:'Saturday mornings'}),'An advisor will call you on a Saturday morning to talk through your numbers.');
  assert.equal(thanksLine({contactBy:'Call',bestTime:'Weekday mornings'}),'An advisor will call you on weekday mornings to talk through your numbers, usually within one business day.');
  assert.equal(thanksLine({contactBy:'Email'}),'An advisor will email you within one business day to talk through your numbers.');
  for(const s of [contactLine({contactBy:'Call',bestTime:'Weekday mornings'},'1'),thanksLine({})])assert.ok(!s.includes('--'));
});
test('the lead keeps the preference; a time only for a call',()=>{
  const base={name:'Rell Vantor',email:'rell@vantor.test',phone:'',businessName:'',region:'Central Jersey',timing:'Within a year',message:'',source:'valuation',consent:true};
  assert.throws(()=>B.submitLead(B.emptyBrokerDb(),{...base,contactBy:'Call',bestTime:'Weekday mornings'}),/Add a phone number/);
  let db=B.submitLead(B.emptyBrokerDb(),{...base,contactBy:'Call',bestTime:'Weekday mornings',phone:'201 555 0142'});
  assert.equal(db.leads[0].contactBy,'Call');assert.equal(db.leads[0].bestTime,'Weekday mornings');
  db=B.submitLead(db,{...base,email:'b@vantor.test',contactBy:'Email',bestTime:'Weekday mornings'});
  assert.equal(db.leads[0].contactBy,'Email');assert.equal(db.leads[0].bestTime,'');
  db=B.submitLead(db,{...base,email:'c@vantor.test'});assert.equal(db.leads[0].contactBy,undefined);
});
