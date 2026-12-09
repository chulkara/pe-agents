// The buyer's plan (Dec 8): steps marked done from real records, exactly one next step.
import test from 'node:test';import assert from 'node:assert/strict';
import {buyerPlan,planProgress} from '../lib/buyerPlan.ts';
const base={profile:false,financing:[],alertsSaved:false,access:[],offers:[]};
const st=p=>p.map(s=>s.status[0]).join('');

test('a new visitor: the profile is next, everything else later',()=>{const p=buyerPlan(base);assert.equal(st(p),'nllllll');assert.equal(planProgress(p),'0 of 7 done');});
test('steps can be done out of order; the first one not done is next',()=>{
  const p=buyerPlan({...base,profile:true,access:[{status:'Pending'}]});assert.equal(st(p),'dnldlll');
  assert.equal(p.filter(s=>s.status==='next').length,1);
});
test('financing counts once submitted; a draft or a withdrawn proof does not',()=>{
  for(const [f,want] of [[['Draft'],'n'],[['Withdrawn'],'n'],[['Changes needed'],'n'],[['Submitted'],'d'],[['Verified'],'d']])assert.equal(buyerPlan({...base,profile:true,financing:f})[1].status[0],want,f[0]);
});
test('a withdrawn request or declined offer does not count; an accepted offer completes the plan',()=>{
  assert.equal(buyerPlan({...base,access:[{status:'Withdrawn'}]})[3].status,'later');
  assert.equal(buyerPlan({...base,offers:[{status:'Declined'}]})[5].status,'later');
  const all=buyerPlan({profile:true,financing:['Verified'],alertsSaved:true,access:[{status:'Approved'}],offers:[{status:'Accepted'}]});
  assert.equal(st(all),'ddddddd');assert.equal(planProgress(all),'7 of 7 done');
});
test('plain words',()=>{for(const s of buyerPlan(base))assert.ok(!(s.title+s.why).includes('--'));});
